const express = require('express');
const cors = require('cors');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const { initSocketHub } = require('./utils/socketHub');
const { initDatabase, getDbConfig } = require('./utils/sqliteDb');
const User = require('./models/User');

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve static uploads (use /tmp on Vercel serverless read-only filesystem)
const uploadDir = process.env.VERCEL
    ? path.join(os.tmpdir(), 'uploads')
    : path.join(__dirname, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));

// Cached SQLite initialization (local file, /tmp on Vercel, or Turso if TURSO_DATABASE_URL is set)
let initDbPromise = null;
let adminSeedAttempted = false;

async function connectDB() {
    if (!initDbPromise) {
        initDbPromise = (async () => {
            await initDatabase();
            const cfg = getDbConfig();
            console.log(`SQLite Database ready (${cfg.mode})`);

            if (!adminSeedAttempted) {
                adminSeedAttempted = true;
                try {
                    const adminExists = await User.findOne({ email: 'admin@mockai.com' });
                    if (!adminExists) {
                        const hashedPassword = await bcrypt.hash('admin123', 10);
                        await User.create({
                            name: 'System Admin',
                            email: 'admin@mockai.com',
                            password: hashedPassword,
                            role: 'admin',
                            isEmailVerified: true
                        });
                        console.log('Default admin created: admin@mockai.com / admin123');
                    }
                } catch (err) {
                    console.log('Error creating default admin:', err.message);
                }
            }
        })().catch((err) => {
            initDbPromise = null;
            console.error('SQLite Initialization Error:', err.message);
            throw err;
        });
    }
    return initDbPromise;
}

if (require.main === module) {
    connectDB().catch(() => {});
}

// Health check
app.get('/api/health', async (req, res) => {
    try {
        await connectDB();
        const cfg = getDbConfig();
        res.status(200).json({
            status: 'ok',
            database: cfg.mode
        });
    } catch (err) {
        res.status(500).json({
            status: 'error',
            message: 'Database connection failed',
            error: err.message
        });
    }
});

// Ensure SQLite schema is initialized before handling API routes
app.use('/api', async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        return res.status(500).json({
            message: 'Database connection failed',
            error: err.message
        });
    }
});

// Test Route
app.get('/', (req, res) => {
    res.send('Server is running (SQLite)');
});

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/resume', require('./routes/resumeRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/interview', require('./routes/interviewRoutes'));
app.use('/api/gd', require('./routes/gdRoutes'));

const PORT = process.env.PORT || 5000;

if (require.main === module) {
    const server = http.createServer(app);
    initSocketHub(server);
    server.listen(PORT, () => console.log(`Server & RTDS Socket.IO running on port ${PORT}`));
}

module.exports = app;
