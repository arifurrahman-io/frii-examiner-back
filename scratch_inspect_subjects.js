const dns = require('dns');
dns.setServers(['1.1.1.1', '8.8.8.8']);
const mongoose = require('mongoose');
require('dotenv').config({ path: 'e:/Projects/frii-teacher-mgmt/server/.env' });

require('./models/BranchModel');
require('./models/ClassModel');
require('./models/SubjectModel');
require('./models/TeacherModel');
require('./models/RoutineModel');

const Teacher = mongoose.model('Teacher');
const Routine = mongoose.model('Routine');
const ClassModel = mongoose.model('Class');
const Subject = mongoose.model('Subject');
const Branch = mongoose.model('Branch');

async function inspectTeachersForSubjects() {
  await mongoose.connect(process.env.MONGO_URI);
  const branches = await Branch.find({ name: /^Mali-/ }).lean();
  const maliBranchIds = branches.map(b => b._id.toString());
  const teachers = await Teacher.find({ campus: { $in: maliBranchIds }, isActive: true }).lean();
  const tMap = new Map();
  teachers.forEach(t => tMap.set(t._id.toString(), t));

  const routines = await Routine.find({ teacher: { $in: Array.from(tMap.keys()) } })
    .populate('years.assignments.className years.assignments.subject')
    .lean();

  const subjectsToCheck = ['Finance & Banking', 'Agriculture', 'H.Science', 'B.Ent', 'Physics', 'Chemistry', 'Biology', 'Accounting', 'ICT', 'Bangla-II', 'English-II', 'English', 'Bangla'];

  console.log('--- Teacher distribution in Mali branches for subjects (Year 2026) ---');
  for (const sName of subjectsToCheck) {
    const matchedTeachers = [];
    routines.forEach(r => {
      const yrData = (r.years || []).find(y => y.year === 2026);
      if (!yrData) return;
      const t = tMap.get(r.teacher.toString());
      const hasSubject = yrData.assignments.some(a => a.subject?.name === sName);
      if (hasSubject) {
        const classes = yrData.assignments.filter(a => a.subject?.name === sName).map(a => a.className?.name);
        matchedTeachers.push(`${t.name} (${classes.join(', ')})`);
      }
    });
    console.log(`Subject: [${sName}] -> Total teachers teaching it: ${matchedTeachers.length}`);
    matchedTeachers.forEach(m => console.log(`   - ${m}`));
  }

  process.exit(0);
}

inspectTeachersForSubjects().catch(e => { console.error(e); process.exit(1); });
