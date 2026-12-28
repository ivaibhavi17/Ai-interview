const dns = require('dns');
// Ensure MongoDB Atlas SRV queries resolve reliably on Windows before loading database modules
if (process.platform === 'win32') {
    try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
    } catch (e) {
        console.log('DNS setServers notice:', e.message);
    }
}

const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const fs = require('fs');
const os = require('os');
const path = require('path');
require('dotenv').config();
const { initSocketHub } = require('./utils/socketHub');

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

const bcrypt = require('bcryptjs');
const User = require('./models/User');

// Cached MongoDB Connection (safe for both local runs and Vercel serverless cold starts)
let cachedDbPromise = null;
let adminSeedAttempted = false;

async function connectDB() {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }
    if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI environment variable is not set');
    }
    if (!cachedDbPromise) {
        cachedDbPromise = mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 5000
        }).then(async (conn) => {
            console.log('MongoDB Connected');

            // Auto-seed default admin once per instance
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
                            role: 'admin'
                        });
                        console.log('Default admin created: admin@mockai.com / admin123');
                    }
                } catch (err) {
                    console.log('Error creating default admin:', err);
                }
            }
            return conn;
        }).catch((err) => {
            cachedDbPromise = null;
            console.error('MongoDB Connection Error:', err.message);
            throw err;
        });
    }
    return cachedDbPromise;
}

// Kick off connection on startup locally (non-blocking)
if (require.main === module) {
    connectDB().catch(() => {});
}

// Ensure DB is connected before handling API routes (prevents buffering timeouts on Vercel)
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
    res.send('Server is running');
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