const mongoose = require('mongoose');
require('dotenv').config();
const User = require('./models/User');

const seedAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB Connected');

        // IMPORTANT: Change this to your registered email address!
        const emailToPromote = 'test@example.com'; 

        const user = await User.findOne({ email: emailToPromote });
        if (user) {
            user.role = 'admin';
            await user.save();
            console.log(`Successfully promoted ${emailToPromote} to admin!`);
        } else {
            console.log(`User with email ${emailToPromote} not found. Please register first.`);
        }

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

seedAdmin();
