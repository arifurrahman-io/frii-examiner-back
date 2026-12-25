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
const RespAssign = mongoose.model('ResponsibilityAssignment');

const excludedNames = [
  'MOHAMMAD KABIR HOSSAIN',
  'KHONDAKER SHAH MD. MONIRUL HASAN',
  'Md.Ilias Shah Patwary',
  'Fakir Saiful Islam',
  'MUHAMMAD TANBIR RABBI'
];

async function checkRemainingUnassigned() {
  await mongoose.connect(process.env.MONGO_URI);
  
  // Let's get the list of assigned teacher IDs from scratch_test_optimal_fill.js
  // Let's print out all teachers teaching in 6-9 who are NOT assigned anywhere and NOT excluded
}

