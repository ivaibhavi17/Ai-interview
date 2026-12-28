const { createCollectionModel, toIsoString } = require('../utils/sqliteDb');

const SystemConfig = createCollectionModel({
    name: 'SystemConfig',
    table: 'system_configs',
    columns: [
        { sql: 'updated_at', extract: (d) => toIsoString(d.updatedAt) }
    ],
    applyDefaults: (d) => ({
        ...d,
        announcementText: d.announcementText !== undefined
            ? d.announcementText
            : 'Welcome to Mock Interview AI! Practice your interviews with real-time AI feedback.',
        isAnnouncementActive: d.isAnnouncementActive !== undefined ? Boolean(d.isAnnouncementActive) : true,
        maxQuestionsDefault: d.maxQuestionsDefault !== undefined ? Number(d.maxQuestionsDefault) : 5,
        aiEvaluationMode: d.aiEvaluationMode || 'Balanced',
        updatedAt: toIsoString(d.updatedAt)
    })
});

module.exports = SystemConfig;
