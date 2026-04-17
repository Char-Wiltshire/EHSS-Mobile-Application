import {
    mockUsers,
    mockPeople,
    mockOrientations,
    mockSubmissions,
    mockBatches,
    mockBatchAttendees,
    mockEntryLogs,
    mockAnnouncements,
    mockQRCodes,
    getNextId,
} from './mockData';

const delay = (ms=300) => new Promise(resolve => setTimeout(resolve, ms));

const generateMockToken = (user) => {
    return `mock_token_${user.id}_${Date.now()}`;
};

export const mockApi = {
    login: async (email, password) => {
        await delay();

        const user = mockUsers.find(
            u => u.email.toLowerCase() === email.toLowerCase() && u.password === password
        );

        if (!user) {
            return { error: 'Invalid email or password' };
        }

        const token = generateMockToken(user);

        return {
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
        };
    },

    getPeople: async (token) => {
        await delay();
        return [...mockPeople];
    },

    getPerson: async (id, token) => {
        await delay();
        const person = mockPeople.find(p => p.id === parseId(id));
        return person || {error: 'Person not found'};
    },

    addPerson: async (personData, token) => {
        await delay();
        const newPerson = {
            id: getNextId(mockPeople),
            ...personData,
            created_at: new Date().toISOString(),
        };
        
        mockPeople.push(newPerson);
        return newPerson;
    },

    updatePerson: async (id, personData, token) => {
        await delay();
        const index = mockPeople.findIndex(p => p.id === parseInt(id));
        if (index === -1) return { error: 'Person not found' };

        mockPeople[index] = { ...mockPeople[index], ...personData};
        return mockPeople[index];
    },

    getOrientation: async (token) => {
        await delay();
        return [...mockOrientations];
    },

    sendOrientationLink: async (personId, orientationId, token) => {
        await delay();

        const newSubmission = {
            id: getNextId(mockSubmissions),
            personId: personId,
            orientationId: orientationId,
            video_watched: false,
            video_progress: 0,
            status: 'pending',
            submitted_at: null,
            reviewed_at: null,
            reviewed_by: null,
            created_at: new Date().toISOString(),
        };

        mockSubmissions.push(newSubmission);

        return { message: 'Orientation link sent successfully' };
    },

    getBatches: async (token) => {
        await delay();
        return [...mockBatches];
    },

    createBatch: async (batchData, token) => {
        await delay();
        
        const newBatch = {
            id: getNextId(mockBatches),
            ...batchData,
            created_at: new Date().toISOString(),
        };

        const orientation = mockOrientations.find(o => o.id === batchData.orientationId);
        newBatch.orientations = { name: orientation?.name };

        mockBatches.push(newBatch);

        if (batchData.attendeeIds && batchData.attendeeIds.length > 0) {
            batchData.attendeeIds.forEach(personId => {
                const person = mockPeople.find(p => p.id === personId);
                mockBatchAttendees.push({
                    id: getNextId(mockBatchAttendees),
                    batch_id: newBatch.id,
                    person_id: personId,
                    people: person,
                });
            });
        }

        return newBatch;
    },

     getBatchAttendees: async (batchId, token) => {
        await delay();
        return mockBatchAttendees.filter(ba => ba.batch_id === parseInt(batchId));
    },

    getSubmissions: async (token) => {
        await delay();
        return [...mockSubmissions];
    },

    completeOrientationSubmission: async (submissionId, data, token) => {
        await delay();
        const index = mockSubmissions.findIndex(s => s.id === parseInt(submissionId));

        if (index === -1) return {error: 'Submission not found'};

        mockSubmissions[index] = {
            ...mockSubmissions[index],
            video_watched: data.videoWatched ?? mockSubmissions[index].video_watched,
            video_progress: data.videoProgress ?? mockSubmissions[index].video_progress,
            quiz_score: data.quizScore ?? mockSubmissions[index].quiz_score,
            quiz_total: data.quizTotal ?? mockSubmissions[index].quiz_total,
            status: 'pending',
            submitted_at: new Date().toISOString(),
        };

        return mockSubmissions[index];
    },

    createOrientationSubmission: async (submissionData, token) => {
        await delay();

        const person = mockPeople.find(p => p.id === submissionData.personId);
        const orientation = mockOrientations.find(o => o.id === submissionData.orientationId);

        const newSubmission = {
            id: getNextId(mockSubmissions),
            person_id: submissionData.personId,
            orientation_id: submissionData.orientationId,
            video_watched: submissionData.videoWatched || false,
            video_progress: submissionData.videoProgress || 0,
            quiz_score: submissionData.quizScore || null,
            quiz_total: submissionData.quizTotal || null,
            status: submissionData.status || 'pending',
            submitted_at: new Date().toISOString(),
            reviewed_at: null,
            reviewed_by: null,
            created_at: new Date().toISOString(),
            people: {
                name: person?.name,
                email: person?.email,
                type: person?.type,
            },
            orientations: {
                name: orientation?.name,
            },
        };

        mockSubmissions.push(newSubmission);
        return newSubmission;
    },

    approveSubmission: async (submissionId,reviewedBy, token) => {
        await delay();
        const index = mockSubmissions.findIndex(s => s.id === parseInt(submissionId));

        if (index === -1) return {error: 'Submission not found'};

        mockSubmissions[index] = {
            ...mockSubmissions[index],
            status: 'approved',
            reviewed_at: new Date().toISOString(),
            reviewed_by: reviewedBy,
        };

        const submission = mockSubmissions[index];
        const newQRCode = {
            id: getNextId(mockQRCodes),
            batch_id: null,
            person_id: submission.person_id,
            orientation_id: submission.orientation_id,
            qr_data: JSON.stringify({
                personId: submission.person_id,
                orientationId: submission.orientation_id,
                approvedAt: new Date().toISOString(),
                submissionId: submission.id,
            }),
            
            generated_by: reviewedBy,
            created_at: new Date().toISOString(),
            valid_until: new Date(Date.now() + 365 * 24 * 60 * 1000).toISOString(),
        };

        mockQRCodes.push(newQRCode);

        return {message: 'Approved and QR sent', qrRecord: newQRCode};
    },

    rejectSubmission: async (submissionId, reviewedBy, reason, token) => {
        await delay();
        const index = mockSubmissions.findIndex(s => s.id === parseInt(submissionId));

        if (index === -1) return {error: 'Submission not found'};

        mockSubmissions[index] = {
            ...mockSubmissions[index],
            status: 'rejected',
            reviewed_at: new Date().toISOString(),
            reviewed_by: reviewedBy,
        };

        return {message: 'Submission rejected'};
    },

    getEntryLogs: async (token) => {
        await delay();
        return [...mockEntryLogs];
    },

    logEntry: async (logData, token) => {
        await delay();

        const person = mockPeople.find(p => p.id === logData.personId);
        const batch = mockBatches.find(b => b.id === logData.batchId);

        const newLog = {
            id: getNextId(mockEntryLogs),
            person_id: logData.personId,
            batch_id: logData.batchId,
            guard_id: logData.guardId,
            result: logData.result,
            notes: logData.notes,
            timestamp: new Date().toISOString(),
            people: {
                name: person?.name,
                type: person?.type,
            },

            batches: batch ? {name: batch.name} : null,
        };

        mockEntryLogs.push(newLog);
        return newLog;
    },

    getAnnouncements: async (token) => {
        await delay();
        return [...mockAnnouncements];
    },

    createAnnouncement: async (announcementData, token) => {
        await delay();
        const newAnnouncement = {
            id: getNextId(mockAnnouncements),
            title: announcementData.title,
            body: announcementData.body,
            created_by: announcementData.createdBy,
            created_at: new Date().toISOString(),
        };

        mockAnnouncements.push(newAnnouncement);
        return newAnnouncement;
    },

    getQRCodes: async (personId, token) => {
        await delay();

        const approvedSubmissions = mockSubmissions.filter(
            s => s.person_id === parseInt(personId) && s.status === 'approved'
        );

        const qrCodes = approvedSubmissions.map(sub => {
            let qr = mockQRCodes.find(
                q => q.person_id === sub.person_id && q.orientation_id === sub.orientation_id
            );

            if (!qr) {
                qr = {
                    id: getNextId(mockQRCodes),
                    batch_id: null,
                    person_id: sub.person_id,
                    orientation_id: sub.orientation_id,
                    qr_data: JSON.stringify({
                        personId: sub.person_id,
                        orientationId: sub.orientation_id,
                        approvedAt: sub.reviewed_at,
                        submissionId: sub.id,
                    }),

                    generated_by: sub.reviewed_by,
                    created_at: sub.reviewed_at,
                    valid_until: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
                };

                mockQRCodes.push(qr);
            }

            return {
                ...qr,
                submission: sub,
            };
        });

        return qrCodes;
    },
};