import { config } from './config';
import { mockApi } from './mockApi';

const BASE_URL = 'http://10.190.108.91:3000';

const productionApi = {
  login: async (email, password) => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return res.json();
  },

  getPeople: async (token) => {
    const res = await fetch(`${BASE_URL}/api/people`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  getPerson: async (id, token) => {
    const res = await fetch(`${BASE_URL}/api/people/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  addPerson: async (personData, token) => {
    const res = await fetch(`${BASE_URL}/api/people`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(personData),
    });
    return res.json();
  },

  updatePerson: async (id, personData, token) => {
    const res = await fetch(`${BASE_URL}/api/people/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(personData),
    });
    return res.json();
  },

  getOrientation: async (token) => {
    const res = await fetch(`${BASE_URL}/api/orientations`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  sendOrientationLink: async (personId, orientationId, token) => {
    const res = await fetch(`${BASE_URL}/api/orientations/send-link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ personId, orientationId }),
    });
    return res.json();
  },

  getBatches: async (token) => {
    const res = await fetch(`${BASE_URL}/api/batches`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  createBatch: async (batchData, token) => {
    const res = await fetch(`${BASE_URL}/api/batches`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(batchData),
    });
    return res.json();
  },

  getBatchAttendees: async (batchId, token) => {
    const res = await fetch(`${BASE_URL}/api/batches/${batchId}/attendees`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  getSubmissions: async (token) => {
    const res = await fetch(`${BASE_URL}/api/submissions`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  completeOrientationSubmission: async (submissionId, data, token) => {
    const res = await fetch(`${BASE_URL}/api/submissions/${submissionId}/complete`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  createOrientationSubmission: async (submissionData, token) => {
    const res = await fetch(`${BASE_URL}/api/submissions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(submissionData),
    });
    return res.json();
  },

  approveSubmission: async (submissionId, reviewedBy, token) => {
    const res = await fetch(`${BASE_URL}/api/submissions/approve/${submissionId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reviewedBy }),
    });
    return res.json();
  },

  rejectSubmission: async (submissionId, reviewedBy, reason, token) => {
    const res = await fetch(`${BASE_URL}/api/submissions/reject/${submissionId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reviewedBy, reason }),
    });
    return res.json();
  },

  getEntryLogs: async (token) => {
    const res = await fetch(`${BASE_URL}/api/entry-logs`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  logEntry: async (logData, token) => {
    const res = await fetch(`${BASE_URL}/api/entry-logs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(logData),
    });
    return res.json();
  },

  getAnnouncements: async (token) => {
    const res = await fetch(`${BASE_URL}/api/announcements`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  createAnnouncement: async (announcementData, token) => {
    const res = await fetch(`${BASE_URL}/api/announcements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(announcementData),
    });
    return res.json();
  },

  getQRCodes: async (personId, token) => {
    const res = await fetch(`${BASE_URL}/api/qr-codes/person/${personId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },
};

export const api = config.DEMO_MODE ? mockApi : productionApi;

export { config };