const mongoose = require('mongoose');

const WageRecordSchema = new mongoose.Schema({
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    monthYear: { type: String, required: true }, // Format: "2026-07"
    uan: { type: String, required: true },
    empName: { type: String, required: true },
    grossWages: { type: Number, default: 0 },
    epfWages: { type: Number, default: 0 },
    epsWages: { type: Number, default: 0 },
    edliWages: { type: Number, default: 0 },
    eeShare: { type: Number, default: 0 },
    erEpsShare: { type: Number, default: 0 },
    erEpfDiff: { type: Number, default: 0 },
    ncpDays: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now }
});

// एक महीने में एक एम्प्लोई का एक ही रिकॉर्ड हो, इसलिए कंपाउंड इंडेक्स
WageRecordSchema.index({ employeeId: 1, monthYear: 1 }, { unique: true });

module.exports = mongoose.model('WageRecord', WageRecordSchema);