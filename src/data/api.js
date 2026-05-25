// ============================================================
// src/data/api.js
// All data access goes through this file.
//
// CHANGES FROM PREVIOUS VERSION:
//   - createOrientationSubmission  → accepts companions + photoUrl
//   - completeOrientationSubmission → accepts companions + photoUrl
//   - approveSubmission             → copies companions + photoUrl
//                                     from submission into qr_codes row
//   - logEntry                      → accepts companions + photoUrl
// ============================================================

import { supabase } from './supabase';

// ── Helpers ──────────────────────────────────────────────────

const raise = (supabaseError) => {
  throw new Error(supabaseError?.message || 'Unknown Supabase error');
};

const generateUUID = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

// ── Constants ─────────────────────────────────────────────────

export const PEOPLE_PAGE_SIZE = 20;

// ── Auth ─────────────────────────────────────────────────────

const login = async (email, password) => {
  const { data, error } = await supabase
    .from('app_users')
    .select('*')
    .eq('email', email.trim().toLowerCase())
    .eq('password', password)
    .single();

  if (error || !data) {
    return { error: 'Invalid email or password' };
  }

  return {
    token: `local_${data.id}`,
    user: {
      id:        data.id,
      person_id: data.person_id,
      name:      data.name,
      email:     data.email,
      role:      data.role,
    },
  };
};

const guestLogin = async ({ name, email, idNumber }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const { data: existing, error: findError } = await supabase
    .from('people')
    .select('*')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (findError) raise(findError);

  let person = existing;

  if (!person) {
    const { data: created, error: createError } = await supabase
      .from('people')
      .insert({
        name:      name.trim(),
        email:     normalizedEmail,
        id_number: idNumber?.trim() || null,
        type:      'visitor',
      })
      .select()
      .single();

    if (createError) raise(createError);
    person = created;
  }

  return {
    token: `guest_${person.id}_${Date.now()}`,
    user: {
      id:        null,
      person_id: person.id,
      name:      person.name,
      email:     person.email,
      role:      'visitor',
      isGuest:   true,
    },
  };
};

const register = async ({ name, email, password, type, department, company, id_number }) => {
  const { data: person, error: personError } = await supabase
    .from('people')
    .insert({
      name,
      email:      email.trim().toLowerCase(),
      id_number:  id_number  || null,
      type,
      department: department || null,
      company:    company    || null,
    })
    .select()
    .single();

  if (personError) raise(personError);

  const { data: appUser, error: userError } = await supabase
    .from('app_users')
    .insert({
      name,
      email:     email.trim().toLowerCase(),
      password,
      role:      'visitor',
      person_id: person.id,
    })
    .select()
    .single();

  if (userError) {
    await supabase.from('people').delete().eq('id', person.id);
    raise(userError);
  }

  return { person, appUser };
};

// ── People ───────────────────────────────────────────────────

const getPeople = async (token) => {
  const { data, error } = await supabase
    .from('people')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) raise(error);
  return data;
};

const getPeoplePaginated = async ({ query = '', page = 0, pageSize = PEOPLE_PAGE_SIZE, token } = {}) => {
  const from = page * pageSize;
  const to   = from + pageSize - 1;

  let builder = supabase
    .from('people')
    .select('*', { count: 'exact' })
    .order('name', { ascending: true })
    .range(from, to);

  const trimmed = query.trim();
  if (trimmed) {
    builder = builder.or(
      `name.ilike.%${trimmed}%,email.ilike.%${trimmed}%,id_number.ilike.%${trimmed}%,company.ilike.%${trimmed}%`
    );
  }

  const { data, error, count } = await builder;
  if (error) raise(error);

  return {
    data:    data ?? [],
    hasMore: (from + (data?.length ?? 0)) < (count ?? 0),
    total:   count ?? 0,
  };
};

const getPerson = async (id, token) => {
  const { data, error } = await supabase
    .from('people')
    .select('*')
    .eq('id', parseInt(id))
    .single();
  if (error) raise(error);
  return data;
};

const addPerson = async (personData, token) => {
  const { data, error } = await supabase
    .from('people')
    .insert(personData)
    .select()
    .single();
  if (error) raise(error);
  return data;
};

const updatePerson = async (id, personData, token) => {
  const { data, error } = await supabase
    .from('people')
    .update(personData)
    .eq('id', parseInt(id))
    .select()
    .single();
  if (error) raise(error);
  return data;
};

const deletePerson = async (id, token) => {
  const { error } = await supabase
    .from('people')
    .delete()
    .eq('id', parseInt(id));
  if (error) raise(error);
  return { message: 'Person deleted successfully' };
};

// ── Orientations ─────────────────────────────────────────────

const getOrientation = async (token) => {
  const { data, error } = await supabase
    .from('orientations')
    .select('*')
    .order('id');
  if (error) raise(error);
  return data;
};

const sendOrientationLink = async (personId, orientationId, token) => {
  const { error } = await supabase
    .from('submissions')
    .insert({
      person_id:      parseInt(personId),
      orientation_id: parseInt(orientationId),
      video_watched:  false,
      video_progress: 0,
      status:         'pending',
      submitted_at:   new Date().toISOString(),
    });
  if (error) raise(error);
  return { message: 'Orientation link sent successfully' };
};

// ── Batches ──────────────────────────────────────────────────

const getBatches = async (token) => {
  const { data, error } = await supabase
    .from('batches')
    .select('*, orientations(name)')
    .order('created_at', { ascending: false });
  if (error) raise(error);
  return data;
};

const createBatch = async (batchData, token) => {
  const { attendeeIds, orientationId, name, date, authorizedBy } = batchData;

  const { data: batch, error: batchError } = await supabase
    .from('batches')
    .insert({
      orientation_id: parseInt(orientationId),
      name,
      date,
      authorized_by: authorizedBy || null,
    })
    .select('*, orientations(name)')
    .single();

  if (batchError) raise(batchError);

  if (attendeeIds && attendeeIds.length > 0) {
    const rows = attendeeIds.map((personId) => ({
      batch_id:  batch.id,
      person_id: parseInt(personId),
    }));
    const { error: attendeeError } = await supabase
      .from('batch_attendees')
      .insert(rows);
    if (attendeeError) raise(attendeeError);
  }

  return batch;
};

const getBatchAttendees = async (batchId, token) => {
  const { data, error } = await supabase
    .from('batch_attendees')
    .select('*, people(*)')
    .eq('batch_id', parseInt(batchId));
  if (error) raise(error);
  return data;
};

// ── Submissions ──────────────────────────────────────────────

const getSubmissions = async (token) => {
  const { data, error } = await supabase
    .from('submissions')
    .select('*, people(name, email, type), orientations(name)')
    .order('created_at', { ascending: false });
  if (error) raise(error);
  return data;
};

/**
 * Create a new submission.
 *
 * @param {object} submissionData
 * @param {number}   submissionData.personId
 * @param {number}   submissionData.orientationId
 * @param {boolean}  submissionData.videoWatched
 * @param {number}   submissionData.videoProgress
 * @param {number}   [submissionData.quizScore]
 * @param {number}   [submissionData.quizTotal]
 * @param {string}   [submissionData.status]
 * @param {string[]} [submissionData.companions]      ← NEW
 * @param {string}   [submissionData.photoUrl]        ← NEW
 */
const createOrientationSubmission = async (submissionData, token) => {
  const {
    personId, orientationId,
    videoWatched, videoProgress,
    quizScore, quizTotal,
    status,
    companions,   // string[] — names of all people in the photo
    photoUrl,     // string  — public URL in Supabase Storage
  } = submissionData;

  const personIdInt = parseInt(personId);
  if (isNaN(personIdInt)) {
    throw new Error(
      `createOrientationSubmission: personId must be an integer (got: ${personId}). ` +
      'Use user.person_id, not user.id.'
    );
  }

  const { data, error } = await supabase
    .from('submissions')
    .insert({
      person_id:           personIdInt,
      orientation_id:      parseInt(orientationId),
      video_watched:       videoWatched  ?? false,
      video_progress:      videoProgress ?? 0,
      quiz_score:          quizScore     ?? null,
      quiz_total:          quizTotal     ?? null,
      status:              status        ?? 'pending',
      submitted_at:        new Date().toISOString(),
      companions:          companions    ?? [],          // ← NEW
      companion_photo_url: photoUrl      ?? null,        // ← NEW
    })
    .select('*, people(name, email, type), orientations(name)')
    .single();

  if (error) raise(error);
  return data;
};

/**
 * Update an existing submission (resume + complete).
 *
 * @param {number} submissionId
 * @param {object} data
 * @param {boolean}  [data.videoWatched]
 * @param {number}   [data.videoProgress]
 * @param {number}   [data.quizScore]
 * @param {number}   [data.quizTotal]
 * @param {string[]} [data.companions]    ← NEW
 * @param {string}   [data.photoUrl]      ← NEW
 */
const completeOrientationSubmission = async (submissionId, data, token) => {
  const updates = {
    video_watched:       data.videoWatched  ?? undefined,
    video_progress:      data.videoProgress ?? undefined,
    quiz_score:          data.quizScore     ?? undefined,
    quiz_total:          data.quizTotal     ?? undefined,
    status:              'pending',
    submitted_at:        new Date().toISOString(),
    companions:          data.companions    ?? undefined,  // ← NEW
    companion_photo_url: data.photoUrl      ?? undefined,  // ← NEW
  };

  // Remove undefined keys so Supabase does not nullify existing values
  Object.keys(updates).forEach((k) => updates[k] === undefined && delete updates[k]);

  const { data: updated, error } = await supabase
    .from('submissions')
    .update(updates)
    .eq('id', parseInt(submissionId))
    .select()
    .single();

  if (error) raise(error);
  return updated;
};

/**
 * Approve a submission.
 * Copies companions + companion_photo_url from the submission
 * into the generated qr_codes row so the guard can see them at scan time.
 */
const approveSubmission = async (submissionId, reviewedBy, token) => {
  const reviewedAt = new Date().toISOString();

  // 1 ── Mark submission as approved
  const { data: sub, error: subError } = await supabase
    .from('submissions')
    .update({
      status:      'approved',
      reviewed_at: reviewedAt,
      reviewed_by: reviewedBy || null,
    })
    .eq('id', parseInt(submissionId))
    .select()
    .single();

  if (subError) raise(subError);

  // 2 ── Generate QR token
  const qrToken    = generateUUID();
  const validUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

  // 3 ── Insert qr_codes row — carry companions + photo from submission
  const { data: qr, error: qrError } = await supabase
    .from('qr_codes')
    .insert({
      person_id:           sub.person_id,
      orientation_id:      sub.orientation_id,
      qr_data:             qrToken,
      token:               qrToken,
      generated_by:        reviewedBy || null,
      valid_until:         validUntil,
      companions:          sub.companions          ?? [],   // ← NEW
      companion_photo_url: sub.companion_photo_url ?? null, // ← NEW
    })
    .select()
    .single();

  if (qrError) raise(qrError);

  return { message: 'Approved and QR generated', qrRecord: qr };
};

const rejectSubmission = async (submissionId, reviewedBy, reason, token) => {
  const { error } = await supabase
    .from('submissions')
    .update({
      status:      'rejected',
      reviewed_at: new Date().toISOString(),
      reviewed_by: reviewedBy || null,
    })
    .eq('id', parseInt(submissionId));
  if (error) raise(error);
  return { message: 'Submission rejected' };
};

// ── Entry Logs ───────────────────────────────────────────────

const getEntryLogs = async (token) => {
  const { data, error } = await supabase
    .from('entry_logs')
    .select('*, people(name, email, id_number, type, company), batches(name)')
    .order('timestamp', { ascending: false });
  if (error) raise(error);
  return data;
};

/**
 * Log a gate entry.
 *
 * @param {object} logData
 * @param {number}   logData.personId
 * @param {number}   [logData.batchId]
 * @param {string}   [logData.guardId]
 * @param {string}   logData.result          'authorized' | 'denied'
 * @param {string}   [logData.notes]
 * @param {string[]} [logData.companions]    ← NEW — copied from qr_codes
 * @param {string}   [logData.photoUrl]      ← NEW — copied from qr_codes
 */
const logEntry = async (logData, token) => {
  const { personId, batchId, guardId, result, notes, companions, photoUrl } = logData;

  const { data, error } = await supabase
    .from('entry_logs')
    .insert({
      person_id:           parseInt(personId),
      batch_id:            batchId ? parseInt(batchId) : null,
      guard_id:            guardId || null,
      result,
      notes:               notes   || null,
      companions:          companions ?? [],   // ← NEW
      companion_photo_url: photoUrl   ?? null, // ← NEW
    })
    .select('*, people(name, email, id_number, type, company), batches(name)')
    .single();

  if (error) raise(error);
  return data;
};

// ── Announcements ─────────────────────────────────────────────

const getAnnouncements = async (token) => {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) raise(error);
  return data;
};

const createAnnouncement = async (announcementData, token) => {
  const { title, body, createdBy } = announcementData;
  const { data, error } = await supabase
    .from('announcements')
    .insert({ title, body, created_by: createdBy || null })
    .select()
    .single();
  if (error) raise(error);
  return data;
};

const deleteAnnouncement = async (announcementId, token) => {
  const { error } = await supabase
    .from('announcements')
    .delete()
    .eq('id', parseInt(announcementId));
  if (error) raise(error);
  return { message: 'Announcement deleted' };
};

// ── QR Codes ─────────────────────────────────────────────────

/**
 * Returns all active (non-expired) QR code records for a person.
 * Now also selects companions + companion_photo_url so the guard
 * modal can display them without a second round-trip.
 */
const getQRCodes = async (personId, token) => {
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from('qr_codes')
    .select('*, orientations(name)')
    .eq('person_id', parseInt(personId))
    .gt('valid_until', now)
    .order('created_at', { ascending: false });

  if (error) raise(error);
  return data ?? [];
};

/**
 * Validate a QR token scanned by the guard.
 * Selects companions + companion_photo_url from qr_codes so
 * ScanScreen can display them in the result modal.
 */
const validateQRToken = async (tokenValue) => {
  const { data, error } = await supabase
    .from('qr_codes')
    .select(
      '*, people(id, name, email, id_number, type, company), orientations(name)'
    )
    .eq('token', tokenValue)
    .maybeSingle();

  if (error) raise(error);

  if (!data) return { valid: false, reason: 'not_found', qrRecord: null };

  const now    = new Date();
  const expiry = new Date(data.valid_until);

  if (expiry < now) {
    return { valid: false, reason: 'expired', qrRecord: data };
  }

  return { valid: true, reason: null, qrRecord: data };
};

// ── Visit Requests ────────────────────────────────────────────

const createVisitRequest = async (requestData, token) => {
  const { personId, visitDate, purpose } = requestData;

  const personIdInt = parseInt(personId);
  if (isNaN(personIdInt)) {
    throw new Error(
      `createVisitRequest: personId must be an integer (got: ${personId}).`
    );
  }

  const { data, error } = await supabase
    .from('visit_requests')
    .insert({
      person_id:  personIdInt,
      visit_date: visitDate,
      purpose:    purpose?.trim() || null,
      status:     'pending',
    })
    .select('*, people(name, email, type, company)')
    .single();

  if (error) raise(error);
  return data;
};

const getMyVisitRequests = async (personId, token) => {
  const { data, error } = await supabase
    .from('visit_requests')
    .select('*, people(name, email, type)')
    .eq('person_id', parseInt(personId))
    .order('visit_date', { ascending: true });

  if (error) raise(error);
  return data ?? [];
};

const getVisitRequests = async ({ status, token } = {}) => {
  let builder = supabase
    .from('visit_requests')
    .select('*, people(name, email, id_number, type, company)')
    .order('visit_date', { ascending: true });

  if (status) {
    builder = builder.eq('status', status);
  }

  const { data, error } = await builder;
  if (error) raise(error);
  return data ?? [];
};

const updateVisitRequestStatus = async (requestId, newStatus, notes, token) => {
  const { data, error } = await supabase
    .from('visit_requests')
    .update({
      status: newStatus,
      notes:  notes?.trim() || null,
    })
    .eq('id', parseInt(requestId))
    .select('*, people(name, email, type)')
    .single();

  if (error) raise(error);
  return data;
};

const deleteVisitRequest = async (requestId, token) => {
  const { error } = await supabase
    .from('visit_requests')
    .delete()
    .eq('id', parseInt(requestId));
  if (error) raise(error);
  return { message: 'Visit request deleted' };
};

// ── Export ───────────────────────────────────────────────────

export const api = {
  // Auth
  login,
  guestLogin,
  register,
  // People
  getPeople,
  getPeoplePaginated,
  getPerson,
  addPerson,
  updatePerson,
  deletePerson,
  // Orientations
  getOrientation,
  sendOrientationLink,
  // Batches
  getBatches,
  createBatch,
  getBatchAttendees,
  // Submissions
  getSubmissions,
  createOrientationSubmission,
  completeOrientationSubmission,
  approveSubmission,
  rejectSubmission,
  // Entry Logs
  getEntryLogs,
  logEntry,
  // Announcements
  getAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
  // QR Codes
  getQRCodes,
  validateQRToken,
  // Visit Requests
  createVisitRequest,
  getMyVisitRequests,
  getVisitRequests,
  updateVisitRequestStatus,
  deleteVisitRequest,
};