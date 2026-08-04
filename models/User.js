const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    // [NEW] Added fullName string field to store real operator identities
    fullName: {
        type: String,
        required: true,
        trim: true
    },
    username: { 
        type: String, 
        required: true, 
        unique: true,
        trim: true 
    },
    password: { 
        type: String, 
        required: true 
    },
    role: { 
        type: String, 
        enum: ['admin', 'user', 'md'], 
        default: 'user' 
    },
    createdAt: { 
        type: Date, 
        default: Date.now 
    }
});

module.exports = mongoose.model('User', UserSchema);