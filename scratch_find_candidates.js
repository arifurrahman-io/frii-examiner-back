const dns = require('dns');
dns.setServers(['1.1.1.1', '8.8.8.8']);
const mongoose = require('mongoose');
require('dotenv').config({ path: 'e:/Projects/frii-teacher-mgmt/server/.env' });

require('./models/BranchModel');
require('./models/ClassModel');
require('./models/SubjectModel');
require('./models/TeacherModel');
require('./models/RoutineModel');
require('./models/ResponsibilityTypeModel');
require('./models/ResponsibilityAssignmentModel');

const Teacher = mongoose.model('Teacher');
const Routine = mongoose.model('Routine');

async function findCandidates() {
  await mongoose.connect(process.env.MONGO_URI);

  const routines = await Routine.find().populate('years.assignments.className years.assignments.subject').populate('teacher').lean();
  
  // Teachers who teach English in any class
  console.log('--- Teachers who teach English / English-I / English-II ---');
  routines.forEach(r => {
    const yr = (r.years || []).find(y => y.year === 2026);
    if (!yr) return;
    const eng = yr.assignments.filter(a => a.subject?.name?.includes('English'));
    if (eng.length > 0) {
      const cls = Array.from(new Set(eng.map(a => a.className?.name + ':' + a.subject?.name))).join(', ');
      // console.log(`${r.teacher?.name} [${r.teacher?.campus}]: ${cls}`);
    }
  });

  process.exit(0);
}
findCandidates();

