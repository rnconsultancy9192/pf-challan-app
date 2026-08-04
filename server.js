const express = require('express');
const xlsx = require('xlsx');
const cors = require('cors');
const mongoose = require('mongoose');
const Company = require('./models/Company');
const Employee = require('./models/Employee');
const WageRecord = require('./models/WageRecord');
const User = require('./models/User');

const app = express();
app.use(cors());
app.use(express.json());

// 💾 Local MongoDB Database connection engine setup
mongoose.connect('mongodb+srv://rnconsultancy9192_db_user:HituK%400031@pfapp.vdvukt1.mongodb.net/pf_challan_db?retryWrites=true&w=majority')
.then(async () => {
    console.log('💾 MongoDB connected with Premium New-Gen RBAC & Dynamic Full Name Engine...');
    
    // [AUTO-SEEDING] Master Admin Credentials Auto-Seeding (Strictly checks for clean active profiles)
    const adminExists = await User.findOne({ username: 'HiteshK' });
    if (!adminExists) {
        // Redundant aur purane baseline templates ko clean karne ke liye loop check
        await User.deleteMany({ username: { $in: ['admin', 'Hitesh_Kolhe'] } }); 

        const defaultAdmin = new User({
            fullName: 'Hitesh Kolhe', // Assinged default full name safely [cite: 1846]
            username: 'HiteshK',
            password: 'HituK@0031',
            role: 'admin'
        });
        await defaultAdmin.save();
        console.log('👑 Master Admin Account Configured Successfully! ID: HiteshK, Name: Hitesh Kolhe');
    } else {
        // Galti se kabhi 'Hitesh_Kolhe' redundant collection dikhe to safety delete trigger layer
        await User.deleteOne({ username: 'Hitesh_Kolhe' });
    }
})
.catch(err => console.error('❌ MongoDB Connection Error:', err));

// [ROBUST EXCEL DATE PARSER] Converts serial numbers (e.g. 43210) into absolute valid JS Dates 
function parseExcelDate(excelDateInput) {
    if (!excelDateInput) return null;
    if (!isNaN(excelDateInput)) {
        const parsedNum = parseFloat(excelDateInput);
        return new Date((parsedNum - 25569) * 86400 * 1000);
    }
    const cleanStr = String(excelDateInput).trim();
    const dateObj = new Date(cleanStr);
    if (!isNaN(dateObj.getTime())) return dateObj;
    const matchParts = cleanStr.match(/^(\d{1,4})[\/\-.](\d{1,2})[\/\-.](\d{1,4})$/);
    if (matchParts) {
        let p1 = parseInt(matchParts[1]), p2 = parseInt(matchParts[2]), p3 = parseInt(matchParts[3]);
        if (p1 > 31) return new Date(p1, p2 - 1, p3);
        return new Date(p3, p2 - 1, p1);
    }
    return null;
}

// Dynamic Age Calculation helper function based on Challan Month/Year target [cite: 1476]
function calculateAgeForPeriod(dobDate, challanMonthYear) {
    if (!dobDate) return 0;
    const birthDate = new Date(dobDate);
    const [year, month] = challanMonthYear.split('-');
    const targetDate = new Date(parseInt(year), parseInt(month) - 1, 1);
    
    let age = targetDate.getFullYear() - birthDate.getFullYear();
    const monthDiff = targetDate.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && targetDate.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
}

// =======================================================================
// 🔐 AUTHENTICATION MANAGEMENT PRIVILEGES ENDPOINTS
// =======================================================================

// 1. User Login Route Verification Engine (Returns user fullName to frontend) [cite: 1843]
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username: username.trim() });
        
        if (!user || user.password !== password) {
            return res.status(401).json({ error: 'Invalid username or password credentials!' });
        }
        res.json({ 
            message: '✅ Login successful!', 
            username: user.username,
            fullName: user.fullName, // Passing real user full identity to UI [cite: 1843]
            role: user.role 
        });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// 2. Generate/Register New Login Profile with explicit Full Name matching [cite: 1844]
app.post('/api/auth/create-user', async (req, res) => {
    try {
        const { fullName, username, password, role } = req.body;
        if (!fullName || !username || !password) {
            return res.status(400).json({ error: 'Full Name, Username and Password are required fields!' });
        }

        const existingUser = await User.findOne({ username: username.trim() });
        if (existingUser) return res.status(400).json({ error: 'This username is already taken!' });

        const newUser = new User({
            fullName: fullName.trim(),
            username: username.trim(),
            password: password,
            role: role || 'user'
        });
        await newUser.save();
        res.status(201).json({ message: '✅ New User Account Created Successfully!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// 3. Fetch All Registered Users Directory sorted by Full Name context
app.get('/api/auth/users', async (req, res) => {
    try {
        const users = await User.find({}, { fullName: 1, username: 1, password: 1, role: 1, createdAt: 1 }).sort({ fullName: 1 });
        res.json(users);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// 4. Update Existing User Profiles (Allows complete modifications by MD/Admin)
app.put('/api/auth/users/:id', async (req, res) => {
    try {
        const { fullName, username, password, role } = req.body;
        const targetUser = await User.findById(req.params.id);
        
        if (!targetUser) return res.status(404).json({ error: 'User profile not found!' });
        
        if (fullName) targetUser.fullName = fullName.trim();
        targetUser.username = username.trim();
        targetUser.password = password;
        if (role) targetUser.role = role;
        
        await targetUser.save();
        res.json({ message: '✅ User account updated successfully!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// 5. Delete User Login Profile
app.delete('/api/auth/users/:id', async (req, res) => {
    try {
        await User.findByIdAndDelete(req.params.id);
        res.json({ message: '🗑️ User account removed successfully!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});


// =======================================================================
// 🏢 CORPORATE ENTERPRISE PRIVILEGES ENDPOINTS
// =======================================================================

app.post('/api/companies', async (req, res) => {
    try {
        const { companyName, establishmentCode, address } = req.body;
        const newCompany = new Company({ companyName, establishmentCode, address });
        await newCompany.save();
        res.status(201).json({ message: '✅ Company created successfully!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Fetches Companies list sorted Alphabetically A to Z 
app.get('/api/companies', async (req, res) => {
    try { 
        const companies = await Company.find().sort({ companyName: 1 });
        res.json(companies); 
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/companies/:id', async (req, res) => {
    try {
        const { companyName, establishmentCode, address } = req.body;
        await Company.findByIdAndUpdate(req.params.id, { companyName, establishmentCode, address });
        res.json({ message: '✅ Company updated successfully!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/companies/:id', async (req, res) => {
    try {
        await Company.findByIdAndDelete(req.params.id);
        await Employee.deleteMany({ companyId: req.params.id });
        await WageRecord.deleteMany({ companyId: req.params.id });
        res.json({ message: '🗑️ Company and records wiped successfully!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});


// =======================================================================
// 👥 EMPLOYEE DIRECTORY privilege ENDPOINTS
// =======================================================================

app.post('/api/employees', async (req, res) => {
    try {
        const { companyId, uan, empName, dob, doj } = req.body;
        if (!dob || !doj) return res.status(400).json({ error: 'Date of Birth and Date of Joining are mandatory!' });
        if (String(uan).trim().length !== 12) return res.status(400).json({ error: 'UAN must be 12 digits.' });
        
        const existing = await Employee.findOne({ companyId, uan: uan.trim() });
        if (existing) return res.status(400).json({ error: 'UAN already registered.' });
        
        const newEmp = new Employee({ 
            companyId, 
            uan: uan.trim(), 
            empName: empName.trim().toUpperCase(),
            dob: new Date(dob),
            doj: new Date(doj)
        });
        await newEmp.save();
        res.status(201).json({ message: '✅ Employee onboarded successfully with DOB & DOJ!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Bulk Upload Master Employee via excel with automated parseExcelDate parser 
app.post('/api/employees/bulk-upload', express.raw({ type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', limit: '10mb' }), async (req, res) => {
    try {
        const { companyId } = req.query;
        const workbook = xlsx.read(req.body, { type: 'buffer' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const employeeData = xlsx.utils.sheet_to_json(worksheet);

        let addedCount = 0;
        let skippedCount = 0;

        for (const emp of employeeData) {
            const uan = emp.UAN ? String(emp.UAN).trim() : '';
            const name = emp.EmpName ? String(emp.EmpName).trim().toUpperCase() : '';
            
            const parsedDob = parseExcelDate(emp.DOB);
            const parsedDoj = parseExcelDate(emp.DOJ);

            if (!uan || !name || !parsedDob || !parsedDoj || uan.length !== 12) { skippedCount++; continue; }

            const existing = await Employee.findOne({ companyId, uan });
            if (!existing) {
                const newEmp = new Employee({ companyId, uan, empName: name, dob: parsedDob, doj: parsedDoj });
                await newEmp.save();
                addedCount++;
            } else { skippedCount++; }
        }
        res.json({ message: `✅ Bulk Onboarding Complete! Added: ${addedCount}, Skipped/Duplicates: ${skippedCount}` });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.put('/api/employees/:id', async (req, res) => {
    try {
        const { uan, empName, dob, doj } = req.body;
        await Employee.findByIdAndUpdate(req.params.id, { 
            uan: uan.trim(), 
            empName: empName.trim().toUpperCase(),
            dob: dob ? new Date(dob) : undefined,
            doj: doj ? new Date(doj) : undefined
        });
        res.json({ message: '✅ Employee records updated successfully!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/employees/:id', async (req, res) => {
    try {
        await Employee.findByIdAndDelete(req.params.id);
        await WageRecord.deleteMany({ employeeId: req.params.id });
        res.json({ message: '🗑️ Employee deleted successfully!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});


// =======================================================================
// 💰 SALARY LEDGER & STATUTORY ECR GENERATION ENGINE
// =======================================================================

// Sorted Grid Ledger layout map list 
app.get('/api/wages', async (req, res) => {
    try {
        const { companyId, monthYear } = req.query;
        if (!companyId || !monthYear) return res.status(400).json({ error: 'Missing parameters' });

        const savedRecords = await WageRecord.find({ companyId, monthYear });
        const allEmployees = await Employee.find({ companyId }).sort({ empName: 1 });

        const mergedList = allEmployees.map(emp => {
            const matchedRecord = savedRecords.find(r => r.employeeId.toString() === emp._id.toString());
            const dynamicAge = calculateAgeForPeriod(emp.dob, monthYear);
            return {
                employeeId: emp._id,
                uan: emp.uan,
                empName: emp.empName,
                dob: emp.dob ? emp.dob.toISOString().split('T')[0] : '',
                doj: emp.doj ? emp.doj.toISOString().split('T')[0] : '',
                calculatedAge: dynamicAge,
                grossWages: matchedRecord ? matchedRecord.grossWages : 0,
                epfWages: matchedRecord ? matchedRecord.epfWages : 0,
                ncpDays: matchedRecord ? matchedRecord.ncpDays : 0
            };
        });
        res.json(mergedList);
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Save manual wages with strict 58+ age check and statutory capping rules [cite: 1476]
app.post('/api/wages/save-manual', async (req, res) => {
    try {
        const { companyId, monthYear, wagesData } = req.body;
        for (const item of wagesData) {
            const { employeeId, uan, empName, grossWages, epfWages, ncpDays } = item;
            
            const empMaster = await Employee.findById(employeeId);
            const age = calculateAgeForPeriod(empMaster ? empMaster.dob : null, monthYear);
            
            const eeShare = Math.round(epfWages * 0.12);
            
            let epsWages = 0;
            let erEpsShare = 0;
            let edliWages = epfWages > 15000 ? 15000 : epfWages; // Capped EDLI wages 

            if (age >= 58) {
                epsWages = 0;
                erEpsShare = 0; // 58+ Pension contribution is 0 
            } else {
                epsWages = epfWages > 15000 ? 15000 : epfWages; // Capped EPS wages 
                erEpsShare = Math.round(epsWages * 0.0833);
            }

            const erEpfDiff = eeShare - erEpsShare;

            await WageRecord.findOneAndUpdate(
                { companyId, monthYear, employeeId },
                { uan, empName, grossWages, epfWages, epsWages, edliWages, eeShare, erEpsShare, erEpfDiff, ncpDays, age },
                { upsert: true, new: true }
            );
        }
        res.json({ message: '💾 Month-wise wages stored securely with capping & 58+ validation!' });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// Processes Monthly Salaries Upload Excel Sheet to instantly output #~# formatted ECR text file
app.post('/api/generate-ecr', express.raw({ type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', limit: '10mb' }), async (req, res) => {
    try {
        const { companyId, monthYear } = req.query;
        const workbook = xlsx.read(req.body, { type: 'buffer' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const employeeData = xlsx.utils.sheet_to_json(worksheet);

        let ecrLines = [];
        for (const emp of employeeData) {
            const uan = emp.UAN ? String(emp.UAN).trim() : '';
            const name = emp.EmpName ? String(emp.EmpName).trim().toUpperCase() : '';
            const grossWages = Math.round(Number(emp.GrossWages) || 0);
            const epfWages = Math.round(Number(emp.PFWages) || 0);
            const ncpDays = Math.round(Number(emp.NCPDays) || 0);

            if (!uan || !name) continue;

            const dbEmp = await Employee.findOne({ companyId, uan });
            if (!dbEmp) continue;

            const age = calculateAgeForPeriod(dbEmp.dob, monthYear);
            const eeShare = Math.round(epfWages * 0.12);
            
            let epsWages = 0;
            let erEpsShare = 0;
            let edliWages = epfWages > 15000 ? 15000 : epfWages;

            if (age >= 58) {
                epsWages = 0;
                erEpsShare = 0;
            } else {
                epsWages = epfWages > 15000 ? 15000 : epfWages;
                erEpsShare = Math.round(epsWages * 0.0833);
            }

            const erEpfDiff = eeShare - erEpsShare;

            await WageRecord.findOneAndUpdate(
                { companyId, monthYear, employeeId: dbEmp._id },
                { uan, empName: name, grossWages, epfWages, epsWages, edliWages, eeShare, erEpsShare, erEpfDiff, ncpDays, age },
                { upsert: true }
            );
            // Outputs strictly using the #~# ECR format matrix
            ecrLines.push(`${uan}#~#${name}#~#${grossWages}#~#${epfWages}#~#${epsWages}#~#${edliWages}#~#${eeShare}#~#${erEpsShare}#~#${erEpfDiff}#~#${ncpDays}#~#0`);
        }
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Content-Disposition', 'attachment; filename=ECR_CHALLAN.txt');
        res.send(ecrLines.join('\n'));
    } catch (error) { res.status(500).json({ error: error.message }); }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));