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

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
    .then(async () => {
        console.log('MongoDB Connected');
        
        // Auto-seed default admin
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
    })
    .catch((err) => console.log(err));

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