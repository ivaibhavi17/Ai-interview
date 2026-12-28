const bcrypt = require('bcryptjs');
require('dotenv').config();
const { initDatabase } = require('./utils/sqliteDb');
const User = require('./models/User');

async function seedAdmin() {
    try {
        await initDatabase();

        const adminExists = await User.findOne({ email: 'admin@mockai.com' });
        if (adminExists) {
            console.log('Admin account already exists!');
            process.exit(0);
        }

        const hashedPassword = await bcrypt.hash('admin123', 10);
        await User.create({
            name: 'System Admin',
            email: 'admin@mockai.com',
            password: hashedPassword,
            role: 'admin',
            isEmailVerified: true
        });

        console.log('Default Admin Created Successfully: admin@mockai.com / admin123');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding admin:', error);
        process.exit(1);
    }
}

seedAdmin();
