const BASE_URL = 'http://10.208.132.91:3000';

//Baseline URL for testing is: http://10.0.2.2:3000, kaya please lang. Real IP: DEPENDS, tumingin sa ipconfig

export const api = {
    login: async (email, password) => {
        const res = await fetch(`${BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json'},
            body: JSON.stringify({email, password}),
        });
        return res.json();
    },

    getPeople: async (token) => {
        const res = await fetch(`${BASE_URL}/api/people`, {
            headers: { Authorization: `Bearer ${token}`},
        });
        return res.json();
    },

    getPerson: async (id, token) => {
        const res = await fetch(`${BASE_URL}/api/people/${id}`, {
            headers: { Authorization: `Bearer ${token}`},
        });
        return res.json();
    },

    addPerson: async (personData, token) => {
        const res = await fetch (`${BASE_URL}/api/people`, {
            method: 'POST',
            headers:{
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
        const res = await fetch (`${BASE_URL}/api/orientations`, {
            headers: { Authorization: `Bearer ${token}`}
        });
        return res.json();
    },

    sendOrientationLink: async (personId, orienationId, token) => {
        const res = await fetch (`${BASE_URL}/api/orientation/send-link`, {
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
        const res = await fetch (`${BASE_URL}/api/batches`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.json();
    },

    createBatch: async (batchData, token) => {
        const res = await fetch (`${BASE_URL}/api/batches`, {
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
        const res = await fetch (`${BASE_URL}/api/batches/${batchId}/attendees`, {
            headers: { Authorization: `Bearer ${token}`},
        });
        return res.json();
    },

    getSubmissions: async (token) => {
        const res = await fetch (`${BASE_URL}/api/submissions`, {
            headers: { Authorization: `Bearer ${token}`},
        });
        return res.json();
    },

    approveSubmission: async ( submissions, reviewedBy, token ) => {
        const res = await fetch (`${BASE_URL}/api/submissions/approve/${submissionId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({reviewedBy}),
        });
        return res.json();
    },

    rejectSubmission: async (submissionId, reviewedBy, reason, token) => {
        const res = await fetch (`${BASE_URL}/api/submissions/reject/${submissionId}`, {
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
        const res = await fetch (`${BASE_URL}/api/entry-logs`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.json();
    },

    logEntry: async (logData, token) => {
        const res = await fetch (`${BASE_URL}/api/entry-logs`, {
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
        const res = await fetch (`${BASE_URL}/api/announcements`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        return res.json();
    },
    
    createAnnouncement: async (announcementData, token) => {
        const res= await fetch (`${BASE_URL}/api/announcements`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(announcementData),
        });
        return res.json();
    },
};