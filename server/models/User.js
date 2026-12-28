const { createCollectionModel, toIsoString } = require('../utils/sqliteDb');

const User = createCollectionModel({
    name: 'User',
    table: 'users',
    columns: [
        { sql: 'email', extract: (d) => (d.email ? String(d.email).trim().toLowerCase() : null) },
        { sql: 'role', extract: (d) => d.role || 'user' },
        { sql: 'is_guest', extract: (d) => (d.isGuest ? 1 : 0) },
        { sql: 'created_at', extract: (d) => toIsoString(d.createdAt) }
    ],
    applyDefaults: (d) => ({
        ...d,
        name: String(d.name || '').trim(),
        email: d.email ? String(d.email).trim().toLowerCase() : '',
        password: d.password || '',
        role: d.role || 'user',
        isGuest: Boolean(d.isGuest),
        isEmailVerified: d.isEmailVerified !== false,
        profileDetails: {
            phone: d.profileDetails?.phone || '',
            location: d.profileDetails?.location || '',
            currentRole: d.profileDetails?.currentRole || '',
            experience: d.profileDetails?.experience || '',
            education: d.profileDetails?.education || '',
            skills: d.profileDetails?.skills || '',
            linkedin: d.profileDetails?.linkedin || '',
            github: d.profileDetails?.github || '',
            summary: d.profileDetails?.summary || ''
        },
        createdAt: toIsoString(d.createdAt)
    })
});

module.exports = User;
