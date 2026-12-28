const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

let cachedLocalSecret = null;

function getJwtSecret() {
    if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) {
        return process.env.JWT_SECRET.trim();
    }

    if (process.env.VERCEL) {
        throw new Error('JWT_SECRET environment variable is not set');
    }

    if (cachedLocalSecret) {
        return cachedLocalSecret;
    }

    const secretPath = path.join(__dirname, '..', 'data', '.jwt_secret');
    try {
        if (fs.existsSync(secretPath)) {
            const existing = fs.readFileSync(secretPath, 'utf8').trim();
            if (existing) {
                cachedLocalSecret = existing;
                return cachedLocalSecret;
            }
        }
        fs.mkdirSync(path.dirname(secretPath), { recursive: true });
        cachedLocalSecret = crypto.randomBytes(32).toString('hex');
        fs.writeFileSync(secretPath, cachedLocalSecret, { mode: 0o600 });
        console.log('Generated local JWT secret in server/data/.jwt_secret');
        return cachedLocalSecret;
    } catch (err) {
        cachedLocalSecret = crypto.randomBytes(32).toString('hex');
        return cachedLocalSecret;
    }
}

module.exports = { getJwtSecret };
