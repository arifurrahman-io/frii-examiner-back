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

const classPriorityOrder = ['NINE', 'EIGHT', 'SEVEN', 'SIX'];

const targetSubjectMap = {
  'NINE': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT', 'Physics', 'Chemistry', 'H.Math', 'Biology', 'Accounting', 'B.Ent', 'Finance & Banking', 'Agriculture', 'H.Science'],
  'EIGHT': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT'],
  'SEVEN': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT'],
  'SIX': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT']
};

async function solve() {
  await mongoose.connect(process.env.MONGO_URI);

  const banBranches = ['Ban-Day', 'Ban-Morn'];
  const mdPurBranches = ['MdPur-Day', 'MdPur-Morn'];
  const allBranches = [...banBranches, ...mdPurBranches];

  const eTestAssigns = await RespAssign.find({
    year: 2026,
    status: { $ne: 'Cancelled' }
  }).populate('responsibilityType teacher').lean();

  const eTestTeacherIds = new Set(
    eTestAssigns
      .filter(a => a.responsibilityType?.name === 'E-Test')
      .map(a => a.teacher?._id?.toString())
      .filter(Boolean)
  );

  const teachers = await Teacher.find({ isActive: true }).populate('campus').lean();
  const eligibleTeachers = teachers.filter(t => 
    allBranches.includes(t.campus?.name) && !eTestTeacherIds.has(t._id.toString())
  );

  const tMap = new Map();
  eligibleTeachers.forEach(t => tMap.set(t._id.toString(), t));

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

  // Extract all flow into ITEM_${idx}
  const results = requestedItems.map((item, idx) => {
    const assignedTeachers = [];
    const checkNodes = [`ITEM_${idx}_BAN`, `ITEM_${idx}_MDPUR`, `ITEM_${idx}_FB_BAN`, `ITEM_${idx}_FB_MDPUR`];
    checkNodes.forEach(nodeName => {
      for (const edge of graph.get(nodeName)) {
        if (edge.rev && edge.rev.flow > 0 && edge.v.startsWith('T_')) {
          const t = tMap.get(edge.v.replace('T_', ''));
          assignedTeachers.push({
            teacher: t,
            via: nodeName
          });
        }
      }
    });

    return {
      className: item.className,
      subjectName: item.subjectName,
      assignedTeachers
    };
  });

  // Group by class
  const classGroups = {};
  results.forEach(r => {
    if (!classGroups[r.className]) classGroups[r.className] = [];
    classGroups[r.className].push(r);
  });

  for (const cName of classPriorityOrder) {
    console.log(`\n================== ${cName} ==================`);
    classGroups[cName].forEach((row, i) => {
      const ex1 = row.assignedTeachers[0] ? `${row.assignedTeachers[0].teacher.name} [${row.assignedTeachers[0].teacher.campus.name}]` : '[ খালি / Blank ]';
      const ex2 = row.assignedTeachers[1] ? `${row.assignedTeachers[1].teacher.name} [${row.assignedTeachers[1].teacher.campus.name}]` : '[ খালি / Blank ]';
      console.log(`${(i+1).toString().padStart(2)}. ${row.subjectName.padEnd(20)} | Examiner 1: ${ex1.padEnd(42)} | Examiner 2: ${ex2}`);
    });
  }

  // Check unassigned teachers who teach in VI-IX
  const assignedTIdSet = new Set();
  results.forEach(r => {
    r.assignedTeachers.forEach(at => assignedTIdSet.add(at.teacher._id.toString()));
  });

  console.log(`\nTotal unique teachers assigned: ${assignedTIdSet.size}`);

  const targetClasses = ['SIX', 'SEVEN', 'EIGHT', 'NINE'];
  const eligibleTeachers6to9 = eligibleTeachers.filter(t => {
    const assigns = routineMap.get(t._id.toString()) || [];
    return assigns.some(a => a.className && targetClasses.includes(a.className.name));
  });

  const unassigned6to9 = eligibleTeachers6to9.filter(t => !assignedTIdSet.has(t._id.toString()));
  console.log(`Eligible teachers who teach in VI-IX: ${eligibleTeachers6to9.length}`);
  console.log(`Unassigned teachers who teach in VI-IX: ${unassigned6to9.length}`);

  const unassignedByCampus = {};
  unassigned6to9.forEach(t => {
    unassignedByCampus[t.campus.name] = (unassignedByCampus[t.campus.name] || 0) + 1;
  });
  console.log('Unassigned breakdown by campus:', unassignedByCampus);

  process.exit(0);
}

solve().catch(e => { console.error(e); process.exit(1); });

