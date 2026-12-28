const { createCollectionModel, toIsoString } = require('../utils/sqliteDb');

const QuestionBank = createCollectionModel({
    name: 'QuestionBank',
    table: 'question_bank',
    columns: [
        { sql: 'created_at', extract: (d) => toIsoString(d.createdAt) }
    ],
    applyDefaults: (d) => ({
        ...d,
        category: d.category || 'General',
        roleTitle: d.roleTitle || 'General Role',
        questionText: d.questionText || '',
        difficulty: d.difficulty || 'Medium',
        createdAt: toIsoString(d.createdAt)
    })
});

module.exports = QuestionBank;
