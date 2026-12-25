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

const classPriorityOrder = ['NINE', 'EIGHT', 'SEVEN', 'SIX', 'FIVE', 'FOUR'];

const targetSubjectMap = {
  'NINE': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT', 'Physics', 'Chemistry', 'H.Math', 'Biology', 'Accounting', 'B.Ent', 'Finance & Banking', 'Agriculture', 'H.Science'],
  'EIGHT': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT'],
  'SEVEN': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT'],
  'SIX': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT'],
  'FIVE': ['Bangla', 'English', 'Mathematics', 'R.Edn', 'BGS', 'Science'],
  'FOUR': ['Bangla', 'English', 'Mathematics', 'R.Edn', 'BGS', 'Science']
};

async function checkBanMdPurStrictAudit() {
  await mongoose.connect(process.env.MONGO_URI);

  const banBranches = ['Ban-Day', 'Ban-Morn'];
  const mdPurBranches = ['MdPur-Day', 'MdPur-Morn'];
  const allBranches = [...banBranches, ...mdPurBranches];

  const teachers = await Teacher.find({ isActive: true }).populate('campus').lean();
  const selectedTeachers = teachers.filter(t => allBranches.includes(t.campus?.name));
  const tMap = new Map();
  selectedTeachers.forEach(t => tMap.set(t._id.toString(), t));

  const routines = await Routine.find({ teacher: { $in: Array.from(tMap.keys()) } })
    .populate('years.assignments.className years.assignments.subject')
    .lean();

  const routineMap = new Map();
  routines.forEach(r => {
    const yrData = (r.years || []).find(y => y.year === 2026);
    if (!yrData) return;
    routineMap.set(r.teacher.toString(), yrData.assignments);
  });

  const teacherExactPairs = new Map();
  for (const [tId, assigns] of routineMap.entries()) {
    const exact = new Set();
    assigns.forEach(a => {
      if (!a.className || !a.subject) return;
      exact.add(`${a.className.name}|${a.subject.name}`);
    });
    if (exact.size > 0) teacherExactPairs.set(tId, exact);
  }

  const requestedItems = [];
  classPriorityOrder.forEach((cName, cIdx) => {
    targetSubjectMap[cName].forEach(sName => {
      requestedItems.push({ className: cName, subjectName: sName, classRank: cIdx });
    });
  });

  // Re-run the balanced matching
  const nodes = ['SRC', 'SNK'];
  const tIds = Array.from(teacherExactPairs.keys());
  tIds.forEach(id => nodes.push(`T_${id}`));
  requestedItems.forEach((_, idx) => {
    nodes.push(`ITEM_${idx}_BAN`);
    nodes.push(`ITEM_${idx}_MDPUR`);
    nodes.push(`ITEM_${idx}_FB_BAN`);
    nodes.push(`ITEM_${idx}_FB_MDPUR`);
    nodes.push(`ITEM_${idx}`);
  });

  const graph = new Map();
  nodes.forEach(n => graph.set(n, []));

  const addMCMFEdge = (u, v, cap, cost) => {
    const e1 = { u, v, cap, flow: 0, cost, rev: null };
    const e2 = { u: v, v: u, cap: 0, flow: 0, cost: -cost, rev: null };
    e1.rev = e2;
    e2.rev = e1;
    graph.get(u).push(e1);
    graph.get(v).push(e2);
  };

  tIds.forEach(id => addMCMFEdge('SRC', `T_${id}`, 1, 0));
  requestedItems.forEach((_, idx) => {
    addMCMFEdge(`ITEM_${idx}_BAN`, `ITEM_${idx}`, 1, 0);
    addMCMFEdge(`ITEM_${idx}_MDPUR`, `ITEM_${idx}`, 1, 0);
    addMCMFEdge(`ITEM_${idx}_FB_BAN`, `ITEM_${idx}`, 1, 0);
    addMCMFEdge(`ITEM_${idx}_FB_MDPUR`, `ITEM_${idx}`, 1, 0);
    addMCMFEdge(`ITEM_${idx}`, 'SNK', 2, 0);
  });

  tIds.forEach(id => {
    const t = tMap.get(id);
    const isBan = banBranches.includes(t.campus?.name);
    const isMdPur = mdPurBranches.includes(t.campus?.name);
    const exact = teacherExactPairs.get(id);

    requestedItems.forEach((item, idx) => {
      const key = `${item.className}|${item.subjectName}`;
      if (exact.has(key)) {
        const baseCost = item.classRank * 1000;
        if (isBan) {
          addMCMFEdge(`T_${id}`, `ITEM_${idx}_BAN`, 1, baseCost);
          addMCMFEdge(`T_${id}`, `ITEM_${idx}_FB_BAN`, 1, baseCost + 500);
        } else if (isMdPur) {
          addMCMFEdge(`T_${id}`, `ITEM_${idx}_MDPUR`, 1, baseCost);
          addMCMFEdge(`T_${id}`, `ITEM_${idx}_FB_MDPUR`, 1, baseCost + 500);
        }
      }
    });
  });

  while (true) {
    const dist = new Map();
    const prevEdge = new Map();
    nodes.forEach(n => dist.set(n, Infinity));
    dist.set('SRC', 0);

    const inQueue = new Set();
    const queue = ['SRC'];
    inQueue.add('SRC');

    while (queue.length > 0) {
      const u = queue.shift();
      inQueue.delete(u);

      for (const edge of graph.get(u)) {
        if (edge.cap - edge.flow > 0 && dist.get(u) + edge.cost < dist.get(edge.v)) {
          dist.set(edge.v, dist.get(u) + edge.cost);
          prevEdge.set(edge.v, edge);
          if (!inQueue.has(edge.v)) {
            queue.push(edge.v);
            inQueue.add(edge.v);
          }
        }
      }
    }

    if (dist.get('SNK') === Infinity) break;

    let push = Infinity;
    let curr = 'SNK';
    while (curr !== 'SRC') {
      const edge = prevEdge.get(curr);
      push = Math.min(push, edge.cap - edge.flow);
      curr = edge.u;
    }

    curr = 'SNK';
    while (curr !== 'SRC') {
      const edge = prevEdge.get(curr);
      edge.flow += push;
      edge.rev.flow -= push;
      curr = edge.u;
    }
  }

  const assignedTIds = new Set();
  requestedItems.forEach((_, idx) => {
    const checkNodes = [`ITEM_${idx}_BAN`, `ITEM_${idx}_MDPUR`, `ITEM_${idx}_FB_BAN`, `ITEM_${idx}_FB_MDPUR`];
    checkNodes.forEach(nodeName => {
      for (const edge of graph.get(nodeName)) {
        if (edge.rev && edge.rev.flow > 0 && edge.v.startsWith('T_')) {
          assignedTIds.add(edge.v.replace('T_', ''));
        }
      }
    });
  });

  console.log(`Ban+MdPur total assigned: ${assignedTIds.size}`);

  // Now let's see which teachers in Ban+MdPur teach in VI, VII, VIII, IX
  const targetClasses = ['SIX', 'SEVEN', 'EIGHT', 'NINE'];
  const teachers6to9 = selectedTeachers.filter(t => {
    const assigns = routineMap.get(t._id.toString()) || [];
    return assigns.some(a => a.className && targetClasses.includes(a.className.name));
  });

  console.log(`Ban+MdPur teachers who teach in VI-IX: ${teachers6to9.length}`);

  const unassigned6to9 = teachers6to9.filter(t => !assignedTIds.has(t._id.toString()));
  console.log(`Ban+MdPur UNASSIGNED teachers who teach in VI-IX: ${unassigned6to9.length}`);

  const breakdown = {};
  unassigned6to9.forEach(t => {
    breakdown[t.campus.name] = (breakdown[t.campus.name] || 0) + 1;
  });
  console.log('Breakdown by branch:', breakdown);

  console.log('\nDetailed list of unassigned in Ban+MdPur:');
  unassigned6to9.forEach(t => {
    const assigns = routineMap.get(t._id.toString()) || [];
    const targetAssigns = assigns.filter(a => a.className && targetClasses.includes(a.className.name));
    const classes = Array.from(new Set(targetAssigns.map(a => a.className.name))).sort().join(', ');
    const subjects = Array.from(new Set(targetAssigns.map(a => a.subject?.name).filter(Boolean))).join(', ');
    console.log(` - [${t.campus.name}] ${t.name} (${t.teacherId}) | Classes: ${classes} | Subjects: ${subjects}`);
  });

  process.exit(0);
}

checkBanMdPurStrictAudit().catch(e => { console.error(e); process.exit(1); });
