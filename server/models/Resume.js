const { createCollectionModel, toIsoString } = require('../utils/sqliteDb');

const Resume = createCollectionModel({
    name: 'Resume',
    table: 'resumes',
    refs: { userId: 'User' },
    columns: [
        { sql: 'user_id', extract: (d) => (d.userId ? String(d.userId) : null) },
        { sql: 'uploaded_at', extract: (d) => toIsoString(d.uploadedAt) }
    ],
    applyDefaults: (d) => ({
        ...d,
        userId: d.userId ? String(d.userId) : '',
        resumeText: d.resumeText || '',
        fileName: d.fileName || '',
        candidateDetails: {
            fullName: d.candidateDetails?.fullName || '',
            email: d.candidateDetails?.email || '',
            phone: d.candidateDetails?.phone || '',
            location: d.candidateDetails?.location || '',
            currentRole: d.candidateDetails?.currentRole || '',
            experience: d.candidateDetails?.experience || '',
            education: d.candidateDetails?.education || '',
            skills: d.candidateDetails?.skills || '',
            linkedin: d.candidateDetails?.linkedin || '',
            github: d.candidateDetails?.github || '',
            summary: d.candidateDetails?.summary || '',
            suggestedRole: d.candidateDetails?.suggestedRole || ''
        },
        uploadedAt: toIsoString(d.uploadedAt)
    })
});

module.exports = Resume;
