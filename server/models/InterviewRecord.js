const { createCollectionModel, toIsoString } = require('../utils/sqliteDb');

const InterviewRecord = createCollectionModel({
    name: 'InterviewRecord',
    table: 'interview_records',
    refs: { userId: 'User' },
    columns: [
        { sql: 'user_id', extract: (d) => (d.userId ? String(d.userId) : null) },
        { sql: 'overall_score', extract: (d) => Number(d.overallScore) || 0 },
        { sql: 'created_at', extract: (d) => toIsoString(d.createdAt) }
    ],
    applyDefaults: (d) => ({
        ...d,
        userId: d.userId ? String(d.userId) : '',
        overallScore: Number(d.overallScore) || 0,
        fullVideoUrl: d.fullVideoUrl || '',
        proctoring: {
            tabSwitches: Number(d.proctoring?.tabSwitches) || 0,
            faceMissingAlerts: Number(d.proctoring?.faceMissingAlerts) || 0,
            phoneDetections: Number(d.proctoring?.phoneDetections) || 0,
            multiPersonAlerts: Number(d.proctoring?.multiPersonAlerts) || 0,
            eyeContactScore: d.proctoring?.eyeContactScore !== undefined ? Number(d.proctoring.eyeContactScore) : 100,
            integrityScore: d.proctoring?.integrityScore !== undefined ? Number(d.proctoring.integrityScore) : 100,
            warnings: Array.isArray(d.proctoring?.warnings) ? d.proctoring.warnings : []
        },
        questions: Array.isArray(d.questions) ? d.questions : [],
        createdAt: toIsoString(d.createdAt)
    })
});

module.exports = InterviewRecord;
