// ============================================================
// src/data/api.js
// All data access goes through this file.
// Every function maps 1-to-1 with what the screens already call.
//
// NOTE: The `token` parameter is kept on every function for
// forward-compatibility (when Supabase Auth is added the token
// will be used to set the auth context). For now it is unused.
// ============================================================

import { supabase } from './supabase';

// ── Helpers ──────────────────────────────────────────────────

/**
 * Throws a normalised Error from a Supabase error object.
 */
const raise = (supabaseError) => {
  throw new Error(supabaseError?.message || 'Unknown Supabase error');
};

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
      id:        data.id,          // UUID – used as guard_id / reviewed_by / etc.
      person_id: data.person_id,   // INTEGER – used to filter visitor/employee data
      name:      data.name,
      email:     data.email,
      role:      data.role,
    },
  };
};

/**
 * Guest sign-in: no password required.
 * Looks up the person by email in the `people` table.
 * If not found, creates a new `people` row with type 'visitor'.
 * Does NOT create an app_users row — guests have no password account.
 */
const guestLogin = async ({ name, email, idNumber }) => {
  const normalizedEmail = email.trim().toLowerCase();

  // 1 ── Try to find existing person by email
  const { data: existing, error: findError } = await supabase
    .from('people')
    .select('*')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (findError) raise(findError);

  let person = existing;

  if (!person) {
    // 2 ── Create new people row for first-time guest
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

  // Return a guest session — no app_users.id, role is always 'visitor'
  return {
    token: `guest_${person.id}_${Date.now()}`,
    user: {
      id:        null,           // No app_users row for guests
      person_id: person.id,     // INTEGER from people table
      name:      person.name,
      email:     person.email,
      role:      'visitor',
      isGuest:   true,
    },
  };
};

/**
 * Register a new employee or contractor.
 * Creates a row in `people` AND a row in `app_users`.
 */
const register = async ({ name, email, password, type, department, company, id_number }) => {
  // 1 ── Insert into people
  const { data: person, error: personError } = await supabase
    .from('people')
    .insert({
      name,
      email:      email.trim().toLowerCase(),
      id_number:  id_number  || null,
      type,                        // 'employee' or 'contractor'
      department: department || null,
      company:    company    || null,
    })
    .select()
    .single();

  if (personError) raise(personError);

  // 2 ── Insert into app_users
  const { data: appUser, error: userError } = await supabase
    .from('app_users')
    .insert({
      name,
      email:     email.trim().toLowerCase(),
      password,
      role:      'visitor',   // admin/guard seeded manually; employees/contractors share this
      person_id: person.id,
    })
    .select()
    .single();

  if (userError) {
    // Best-effort rollback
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

const createOrientationSubmission = async (submissionData, token) => {
  const {
    personId, orientationId,
    videoWatched, videoProgress,
    quizScore, quizTotal,
    status,
  } = submissionData;

  // Guard: personId MUST be an integer (people.id). Never pass a UUID here.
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
      person_id:      personIdInt,
      orientation_id: parseInt(orientationId),
      video_watched:  videoWatched  ?? false,
      video_progress: videoProgress ?? 0,
      quiz_score:     quizScore     ?? null,
      quiz_total:     quizTotal     ?? null,
      status:         status        ?? 'pending',
      submitted_at:   new Date().toISOString(),
    })
    .select('*, people(name, email, type), orientations(name)')
    .single();

  if (error) raise(error);
  return data;
};

const completeOrientationSubmission = async (submissionId, data, token) => {
  const updates = {
    video_watched:  data.videoWatched  ?? undefined,
    video_progress: data.videoProgress ?? undefined,
    quiz_score:     data.quizScore     ?? undefined,
    quiz_total:     data.quizTotal     ?? undefined,
    status:         'pending',
    submitted_at:   new Date().toISOString(),
  };

  // Remove undefined keys so Supabase does not nullify them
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

const approveSubmission = async (submissionId, reviewedBy, token) => {
  const reviewedAt = new Date().toISOString();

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

  const qrData = JSON.stringify({
    personId:      sub.person_id,
    orientationId: sub.orientation_id,
    approvedAt:    reviewedAt,
    submissionId:  sub.id,
  });

  const validUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

  const { data: qr, error: qrError } = await supabase
    .from('qr_codes')
    .insert({
      person_id:      sub.person_id,
      orientation_id: sub.orientation_id,
      qr_data:        qrData,
      generated_by:   reviewedBy || null,
      valid_until:    validUntil,
    })
    .select()
    .single();

  if (qrError) raise(qrError);

  return { message: 'Approved and QR sent', qrRecord: qr };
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
    .select('*, people(name, type), batches(name)')
    .order('timestamp', { ascending: false });
  if (error) raise(error);
  return data;
};

const logEntry = async (logData, token) => {
  const { personId, batchId, guardId, result, notes } = logData;

  const { data, error } = await supabase
    .from('entry_logs')
    .insert({
      person_id: parseInt(personId),
      batch_id:  batchId ? parseInt(batchId) : null,
      guard_id:  guardId || null,
      result,
      notes:     notes || null,
    })
    .select('*, people(name, type), batches(name)')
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

// ── QR Codes ─────────────────────────────────────────────────

const getQRCodes = async (personId, token) => {
  const { data, error } = await supabase
    .from('submissions')
    .select('*, orientations(name)')
    .eq('person_id', parseInt(personId))
    .eq('status', 'approved');
  if (error) raise(error);
  return data ?? [];
};

// ── Export ───────────────────────────────────────────────────

export const api = {
  // Auth
  login,
  guestLogin,
  register,
  // People
  getPeople,
  getPerson,
  addPerson,
  updatePerson,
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
  // QR Codes
  getQRCodes,
};