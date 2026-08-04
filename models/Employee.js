const mongoose = require('mongoose');

const EmployeeSchema = new mongoose.Schema({
    companyId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Company', 
        required: true 
    },
    uan: { 
        type: String, 
        required: true 
    },
    empName: { 
        type: String, 
        required: true 
    },
    dob: { 
        type: Date, 
        required: true 
    }, // Date of Birth
    doj: { 
        type: Date, 
        required: true 
    }, // [NEW] Date of Joining added securely
    createdAt: { 
        type: Date, 
        default: Date.now 
    }
});

EmployeeSchema.index({ companyId: 1, uan: 1 }, { unique: true });

module.exports = mongoose.model('Employee', EmployeeSchema);