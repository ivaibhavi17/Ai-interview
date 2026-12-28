const { createCollectionModel, toIsoString } = require('../utils/sqliteDb');

const GDSession = createCollectionModel({
    name: 'GDSession',
    table: 'gd_sessions',
    columns: [
        { sql: 'created_at', extract: (d) => toIsoString(d.createdAt) }
    ],
    applyDefaults: (d) => ({
        ...d,
        topic: d.topic || '',
        category: d.category || 'Tech & AI',
        companyDrive: d.companyDrive || 'General Campus Drive',
        collegeRollNo: d.collegeRollNo || 'N/A',
        department: d.department || 'Computer Science',
        contextBackground: d.contextBackground || '',
        totalDurationSeconds: Number(d.totalDurationSeconds) || 600,
        slotPerParticipantSeconds: Number(d.slotPerParticipantSeconds) || 120,
        mode: d.mode || 'solo_ai',
        status: d.status || 'completed',
        participants: Array.isArray(d.participants) ? d.participants : [],
        discussionTurns: Array.isArray(d.discussionTurns) ? d.discussionTurns : [],
        createdAt: toIsoString(d.createdAt)
    })
});

module.exports = GDSession;
