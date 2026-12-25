const dns = require('dns');
dns.setServers(['1.1.1.1', '8.8.8.8']);
const mongoose = require('mongoose');
const fs = require('fs');
const { Document, Packer, Paragraph, Table, TableRow, TableCell, WidthType, AlignmentType, TextRun } = require('docx');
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

const classPriorityOrder = ['NINE', 'EIGHT', 'SEVEN', 'SIX'];

const classBengaliNames = {
  'NINE': 'নবম শ্রেণি (Class IX)',
  'EIGHT': 'অষ্টম শ্রেণি (Class VIII)',
  'SEVEN': 'সপ্তম শ্রেণি (Class VII)',
  'SIX': 'ষষ্ঠ শ্রেণি (Class VI)'
};

const singleExaminerSubjects = new Set(['Accounting', 'B.Ent', 'Finance & Banking', 'Agriculture', 'H.Science', 'ICT']);

const targetSubjectMap = {
  'NINE': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT', 'Physics', 'Chemistry', 'H.Math', 'Biology', 'Accounting', 'B.Ent', 'Finance & Banking', 'Agriculture', 'H.Science'],
  'EIGHT': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT'],
  'SEVEN': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT'],
  'SIX': ['Bangla-I', 'Bangla-II', 'English-I', 'English-II', 'Mathematics', 'R.Edn', 'BGS', 'Science', 'ICT']
};

async function generateAll() {
  await mongoose.connect(process.env.MONGO_URI);

  const banBranches = ['Ban-Day', 'Ban-Morn'];
  const mdPurBranches = ['MdPur-Day', 'MdPur-Morn'];
  const maliBranches = ['Mali-A-Day', 'Mali-B-Day', 'Mali-C-Morn'];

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

  const excludedTeachers = await Teacher.find({
    name: { $in: excludedNames.map(n => new RegExp('^' + n.replace('.', '\\.') + '$', 'i')) }
  }).lean();
  const strictlyExcludedIds = new Set(excludedTeachers.map(t => t._id.toString()));

  const allTeachers = await Teacher.find({ isActive: true }).populate('campus').lean();
  const tMap = new Map();
  allTeachers.forEach(t => tMap.set(t._id.toString(), t));

  const routines = await Routine.find().populate('years.assignments.className years.assignments.subject').lean();
  const routineMap = new Map();
  routines.forEach(r => {
    const yr = (r.years || []).find(y => y.year === 2026);
    if (!yr) return;
    routineMap.set(r.teacher.toString(), yr.assignments);
  });

  const teacherExactPairs = new Map();
  for (const [tId, assigns] of routineMap.entries()) {
    const exact = new Set();
    assigns.forEach(a => {
      if (!a.className || !a.subject) return;
      exact.add(`${a.className.name}|${a.subject.name}`);
      if (a.subject.name === 'Bangla') {
        exact.add(`${a.className.name}|Bangla-I`);
        exact.add(`${a.className.name}|Bangla-II`);
      }
    });
    if (exact.size > 0) teacherExactPairs.set(tId, exact);
  }

  // Helper MCMF
  const runMCMF = (nodes, graph) => {
    while (true) {
      const dist = new Map();
      const prevEdge = new Map();
      nodes.forEach(n => dist.set(n, Infinity));
      dist.set('SRC', 0);
      const inQueue = new Set(['SRC']);
      const queue = ['SRC'];
      while (queue.length > 0) {
        const u = queue.shift(); inQueue.delete(u);
        for (const edge of graph.get(u)) {
          if (edge.cap - edge.flow > 0 && dist.get(u) + edge.cost < dist.get(edge.v)) {
            dist.set(edge.v, dist.get(u) + edge.cost);
            prevEdge.set(edge.v, edge);
            if (!inQueue.has(edge.v)) { queue.push(edge.v); inQueue.add(edge.v); }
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
  };

  // 1. Primary Ban-MdPur
  const banMdPurItems = [];
  classPriorityOrder.forEach((cName, cIdx) => {
    targetSubjectMap[cName].forEach(sName => {
      const cap = singleExaminerSubjects.has(sName) ? 1 : 2;
      banMdPurItems.push({ className: cName, subjectName: sName, classRank: cIdx, requiredSlots: cap });
    });
  });

  const banMdPurEligibleIds = allTeachers
    .filter(t => [...banBranches, ...mdPurBranches].includes(t.campus?.name))
    .filter(t => !eTestTeacherIds.has(t._id.toString()) && !strictlyExcludedIds.has(t._id.toString()))
    .map(t => t._id.toString());

  const nodesBM = ['SRC', 'SNK'];
  banMdPurEligibleIds.forEach(id => nodesBM.push(`T_${id}`));
  banMdPurItems.forEach((_, idx) => {
    nodesBM.push(`ITEM_${idx}_BAN`, `ITEM_${idx}_MDPUR`, `ITEM_${idx}_FB_BAN`, `ITEM_${idx}_FB_MDPUR`, `ITEM_${idx}`);
  });
  const graphBM = new Map();
  nodesBM.forEach(n => graphBM.set(n, []));
  const addEdgeBM = (u, v, cap, cost) => {
    const e1 = { u, v, cap, flow: 0, cost, rev: null };
    const e2 = { u: v, v: u, cap: 0, flow: 0, cost: -cost, rev: null };
    e1.rev = e2; e2.rev = e1;
    graphBM.get(u).push(e1); graphBM.get(v).push(e2);
  };
  banMdPurEligibleIds.forEach(id => addEdgeBM('SRC', `T_${id}`, 1, 0));
  banMdPurItems.forEach((item, idx) => {
    addEdgeBM(`ITEM_${idx}_BAN`, `ITEM_${idx}`, 1, 0);
    addEdgeBM(`ITEM_${idx}_MDPUR`, `ITEM_${idx}`, 1, 0);
    addEdgeBM(`ITEM_${idx}_FB_BAN`, `ITEM_${idx}`, 1, 0);
    addEdgeBM(`ITEM_${idx}_FB_MDPUR`, `ITEM_${idx}`, 1, 0);
    addEdgeBM(`ITEM_${idx}`, 'SNK', item.requiredSlots, 0);
  });
  banMdPurEligibleIds.forEach(id => {
    const t = tMap.get(id);
    const isBan = banBranches.includes(t.campus?.name);
    const isMdPur = mdPurBranches.includes(t.campus?.name);
    const exact = teacherExactPairs.get(id) || new Set();
    banMdPurItems.forEach((item, idx) => {
      const key = `${item.className}|${item.subjectName}`;
      if (exact.has(key)) {
        const baseCost = item.classRank * 1000;
        if (isBan) {
          addEdgeBM(`T_${id}`, `ITEM_${idx}_BAN`, 1, baseCost);
          addEdgeBM(`T_${id}`, `ITEM_${idx}_FB_BAN`, 1, baseCost + 500);
        } else if (isMdPur) {
          addEdgeBM(`T_${id}`, `ITEM_${idx}_MDPUR`, 1, baseCost);
          addEdgeBM(`T_${id}`, `ITEM_${idx}_FB_MDPUR`, 1, baseCost + 500);
        }
      }
    });
  });
  runMCMF(nodesBM, graphBM);

  const banMdPurResults = banMdPurItems.map((item, idx) => {
    const assignedTeachers = [];
    const checkNodes = [`ITEM_${idx}_BAN`, `ITEM_${idx}_MDPUR`, `ITEM_${idx}_FB_BAN`, `ITEM_${idx}_FB_MDPUR`];
    checkNodes.forEach(nodeName => {
      for (const edge of graphBM.get(nodeName)) {
        if (edge.rev && edge.rev.flow > 0 && edge.v.startsWith('T_')) {
          const t = tMap.get(edge.v.replace('T_', ''));
          if (!assignedTeachers.some(at => at.teacher._id.toString() === t._id.toString())) {
            assignedTeachers.push({ teacher: t, source: 'Primary' });
          }
        }
      }
    });
    return {
      className: item.className,
      subjectName: item.subjectName,
      requiredSlots: item.requiredSlots,
      assignedTeachers
    };
  });

  const assignedBMSet = new Set();
  banMdPurResults.forEach(r => r.assignedTeachers.forEach(at => assignedBMSet.add(at.teacher._id.toString())));

  // 2. Primary Malibagh
  const maliItems = [];
  classPriorityOrder.forEach((cName, cIdx) => {
    targetSubjectMap[cName].forEach(sName => {
      const cap = singleExaminerSubjects.has(sName) ? 1 : 2;
      maliItems.push({ className: cName, subjectName: sName, classRank: cIdx, requiredSlots: cap });
    });
  });

  const maliEligibleIds = allTeachers
    .filter(t => maliBranches.includes(t.campus?.name))
    .filter(t => !eTestTeacherIds.has(t._id.toString()) && !strictlyExcludedIds.has(t._id.toString()))
    .map(t => t._id.toString());

  const nodesMali = ['SRC', 'SNK'];
  maliEligibleIds.forEach(id => nodesMali.push(`T_${id}`));
  maliItems.forEach((_, idx) => {
    nodesMali.push(`ITEM_${idx}`);
    maliBranches.forEach(b => nodesMali.push(`ITEM_${idx}_${b}`));
    nodesMali.push(`ITEM_${idx}_FB`);
  });
  const graphMali = new Map();
  nodesMali.forEach(n => graphMali.set(n, []));
  const addEdgeMali = (u, v, cap, cost) => {
    const e1 = { u, v, cap, flow: 0, cost, rev: null };
    const e2 = { u: v, v: u, cap: 0, flow: 0, cost: -cost, rev: null };
    e1.rev = e2; e2.rev = e1;
    graphMali.get(u).push(e1); graphMali.get(v).push(e2);
  };
  maliEligibleIds.forEach(id => addEdgeMali('SRC', `T_${id}`, 1, 0));
  maliItems.forEach((item, idx) => {
    maliBranches.forEach(b => addEdgeMali(`ITEM_${idx}_${b}`, `ITEM_${idx}`, 1, 0));
    addEdgeMali(`ITEM_${idx}_FB`, `ITEM_${idx}`, 1, 0);
    addEdgeMali(`ITEM_${idx}`, 'SNK', item.requiredSlots, 0);
  });
  maliEligibleIds.forEach(id => {
    const t = tMap.get(id);
    const bName = t.campus?.name;
    const exact = teacherExactPairs.get(id) || new Set();
    maliItems.forEach((item, idx) => {
      const key = `${item.className}|${item.subjectName}`;
      if (exact.has(key)) {
        const baseCost = item.classRank * 1000;
        addEdgeMali(`T_${id}`, `ITEM_${idx}_${bName}`, 1, baseCost);
        addEdgeMali(`T_${id}`, `ITEM_${idx}_FB`, 1, baseCost + 500);
      }
    });
  });
  runMCMF(nodesMali, graphMali);

  const maliResults = maliItems.map((item, idx) => {
    const assignedTeachers = [];
    const checkNodes = [...maliBranches.map(b => `ITEM_${idx}_${b}`), `ITEM_${idx}_FB`];
    checkNodes.forEach(nodeName => {
      for (const edge of graphMali.get(nodeName)) {
        if (edge.rev && edge.rev.flow > 0 && edge.v.startsWith('T_')) {
          const t = tMap.get(edge.v.replace('T_', ''));
          if (!assignedTeachers.some(at => at.teacher._id.toString() === t._id.toString())) {
            assignedTeachers.push({ teacher: t, source: 'Primary' });
          }
        }
      }
    });
    return {
      className: item.className,
      subjectName: item.subjectName,
      requiredSlots: item.requiredSlots,
      assignedTeachers
    };
  });

  const assignedMaliSet = new Set();
  maliResults.forEach(r => r.assignedTeachers.forEach(at => assignedMaliSet.add(at.teacher._id.toString())));

  const allAssignedIds = new Set([...assignedBMSet, ...assignedMaliSet]);

  // 3. Optimal Filling of Blanks
  const blankSlots = [];
  maliResults.forEach((r, rIdx) => {
    const missing = r.requiredSlots - r.assignedTeachers.length;
    for (let k = 0; k < missing; k++) {
      blankSlots.push({ list: 'Mali', rIdx, className: r.className, subjectName: r.subjectName, classRank: classPriorityOrder.indexOf(r.className) });
    }
  });
  banMdPurResults.forEach((r, rIdx) => {
    const missing = r.requiredSlots - r.assignedTeachers.length;
    for (let k = 0; k < missing; k++) {
      blankSlots.push({ list: 'BanMdPur', rIdx, className: r.className, subjectName: r.subjectName, classRank: classPriorityOrder.indexOf(r.className) });
    }
  });

  const candidateTeachers = allTeachers.filter(t => 
    !allAssignedIds.has(t._id.toString()) && !strictlyExcludedIds.has(t._id.toString())
  );

  const nodesFill = ['SRC', 'SNK'];
  candidateTeachers.forEach(t => nodesFill.push(`TC_${t._id}`));
  blankSlots.forEach((_, sIdx) => nodesFill.push(`SLOT_${sIdx}`));

  const graphFill = new Map();
  nodesFill.forEach(n => graphFill.set(n, []));
  const addEdgeFill = (u, v, cap, cost) => {
    const e1 = { u, v, cap, flow: 0, cost, rev: null };
    const e2 = { u: v, v: u, cap: 0, flow: 0, cost: -cost, rev: null };
    e1.rev = e2; e2.rev = e1;
    graphFill.get(u).push(e1); graphFill.get(v).push(e2);
  };
  candidateTeachers.forEach(t => addEdgeFill('SRC', `TC_${t._id}`, 1, 0));
  blankSlots.forEach((_, sIdx) => addEdgeFill(`SLOT_${sIdx}`, 'SNK', 1, 0));

  candidateTeachers.forEach(t => {
    const tId = t._id.toString();
    const isETest = eTestTeacherIds.has(tId);
    const isBanMdPur = [...banBranches, ...mdPurBranches].includes(t.campus?.name);
    const exact = teacherExactPairs.get(tId) || new Set();

    blankSlots.forEach((slot, sIdx) => {
      const key = `${slot.className}|${slot.subjectName}`;
      if (exact.has(key)) {
        let baseCost = 0;
        if (!isETest) {
          if (slot.list === 'Mali' && isBanMdPur) baseCost = 100;
          else baseCost = 200;
        } else {
          baseCost = 500;
        }
        const totalCost = baseCost + slot.classRank * 10;
        addEdgeFill(`TC_${t._id}`, `SLOT_${sIdx}`, 1, totalCost);
      }
    });
  });

  runMCMF(nodesFill, graphFill);

  blankSlots.forEach((slot, sIdx) => {
    for (const edge of graphFill.get(`SLOT_${sIdx}`)) {
      if (edge.rev && edge.rev.flow > 0 && edge.v.startsWith('TC_')) {
        const tId = edge.v.replace('TC_', '');
        const t = tMap.get(tId);
        const isET = eTestTeacherIds.has(tId);
        const sourceLabel = isET ? 'E-Test' : 'Unassigned';
        if (slot.list === 'Mali') {
          maliResults[slot.rIdx].assignedTeachers.push({ teacher: t, source: sourceLabel });
        } else {
          banMdPurResults[slot.rIdx].assignedTeachers.push({ teacher: t, source: sourceLabel });
        }
      }
    }
  });

  // Track all final assigned teachers
  const finalAssignedTeacherIds = new Set();
  banMdPurResults.forEach(r => r.assignedTeachers.forEach(at => finalAssignedTeacherIds.add(at.teacher._id.toString())));
  maliResults.forEach(r => r.assignedTeachers.forEach(at => finalAssignedTeacherIds.add(at.teacher._id.toString())));

  // Function to build Docx table
  const buildDocxTable = (results, title, subtitle) => {
    const classGroups = {};
    results.forEach(r => {
      if (!classGroups[r.className]) classGroups[r.className] = [];
      classGroups[r.className].push(r);
    });

    const children = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: title, bold: true, size: 30, color: "1A365D" })
        ]
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({ text: subtitle, italics: true, size: 20, color: "4A5568" })
        ]
      }),
      new Paragraph({ text: "" })
    ];

    for (const cName of classPriorityOrder) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: classBengaliNames[cName], bold: true, size: 24, color: "2B6CB0" })
          ]
        })
      );

      const rows = [
        new TableRow({
          tableHeader: true,
          children: [
            new TableCell({ width: { size: 8, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "ক্র.নং", bold: true })] })] }),
            new TableCell({ width: { size: 28, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "বিষয় (Subject)", bold: true })] })] }),
            new TableCell({ width: { size: 32, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "এক্সামিনার - ১", bold: true })] })] }),
            new TableCell({ width: { size: 32, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "এক্সামিনার - ২", bold: true })] })] })
          ]
        })
      ];

      classGroups[cName].forEach((row, idx) => {
        let ex1 = "[ খালি / Blank ]";
        let ex2 = "[ খালি / Blank ]";

        if (row.assignedTeachers[0]) {
          const t = row.assignedTeachers[0].teacher;
          const isET = eTestTeacherIds.has(t._id.toString());
          const tMarker = isET ? ' (T)' : '';
          ex1 = `${t.name}${tMarker} [${t.campus?.name}]`;
        }

        if (row.requiredSlots === 1) {
          ex2 = "N/A (১ জন প্রযোজ্য)";
        } else if (row.assignedTeachers[1]) {
          const t = row.assignedTeachers[1].teacher;
          const isET = eTestTeacherIds.has(t._id.toString());
          const tMarker = isET ? ' (T)' : '';
          ex2 = `${t.name}${tMarker} [${t.campus?.name}]`;
        }

        rows.push(
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph({ text: (idx + 1).toString() })] }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: row.subjectName, bold: true })] })] }),
              new TableCell({ children: [new Paragraph({ text: ex1 })] }),
              new TableCell({ children: [new Paragraph({ text: ex2 })] })
            ]
          })
        );
      });

      children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }), new Paragraph({ text: "" }));
    }

    return new Document({ sections: [{ properties: {}, children }] });
  };

  const safeWrite = (filePath, buffer) => {
    try {
      fs.writeFileSync(filePath, buffer);
      console.log(`Updated: ${filePath}`);
    } catch (err) {
      if (err.code === 'EBUSY') {
        const altPath = filePath.replace('.docx', '_Updated.docx');
        fs.writeFileSync(altPath, buffer);
        console.log(`File is open in Word, created alternate: ${altPath}`);
      } else {
        throw err;
      }
    }
  };

  // Write Ban-MdPur Docx
  const docBM = buildDocxTable(
    banMdPurResults,
    "বনশ্রী ও মোহাম্মদপুর ক্যাম্পাস — সমন্বিত এক্সামিনার তালিকা (২০২৬)",
    "সংশোধিত তালিকা | ৬টি বিষয়ে ১ জন এক্সামিনার প্রযোজ্য | (T) = E-Test দায়িত্বপ্রাপ্ত শিক্ষক"
  );
  const bufBM = await Packer.toBuffer(docBM);
  safeWrite('server/Banasree_Mohammadpur_Examiner_List_2026_Strict.docx', bufBM);

  // Write Mali Docx
  const docMali = buildDocxTable(
    maliResults,
    "মালিবাগ ক্যাম্পাস (Malibagh Branches) — সমন্বিত এক্সামিনার তালিকা (২০২৬)",
    "সংশোধিত তালিকা | ৬টি বিষয়ে ১ জন এক্সামিনার প্রযোজ্য | (T) = E-Test দায়িত্বপ্রাপ্ত শিক্ষক"
  );
  const bufMali = await Packer.toBuffer(docMali);
  safeWrite('server/Malibagh_Examiner_List_2026_Strict.docx', bufMali);

  // Write Unassigned Docx
  const targetClasses = ['SIX', 'SEVEN', 'EIGHT', 'NINE'];
  const teachers6to9 = allTeachers.filter(t => {
    const assigns = routineMap.get(t._id.toString()) || [];
    return assigns.some(a => a.className && targetClasses.includes(a.className.name));
  });

  const unassignedList = teachers6to9.filter(t => !finalAssignedTeacherIds.has(t._id.toString()));

  const branchOrder = ['Ban-Day', 'Ban-Morn', 'MdPur-Day', 'MdPur-Morn', 'Mali-A-Day', 'Mali-B-Day', 'Mali-C-Morn'];
  const branchGroups = {};
  branchOrder.forEach(b => branchGroups[b] = []);
  unassignedList.forEach(t => {
    const b = t.campus?.name;
    if (branchGroups[b]) branchGroups[b].push(t);
  });

  const childrenUn = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: "ষষ্ঠ থেকে নবম শ্রেণিতে পাঠদানকারী শিক্ষকবৃন্দের তালিকা (২০২৬)", bold: true, size: 30, color: "1A365D" })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: `(৬ষ্ঠ-৯ম এক্সামিনার তালিকায় দায়িত্ব না পাওয়া এবং সংরক্ষিত শিক্ষকবৃন্দের তালিকা — মোট: ${unassignedList.length} জন)`, italics: true, size: 20, color: "4A5568" })
      ]
    }),
    new Paragraph({ text: "" })
  ];

  for (const bName of branchOrder) {
    const list = branchGroups[bName] || [];
    if (list.length === 0) continue;

    childrenUn.push(
      new Paragraph({
        children: [
          new TextRun({ text: `ক্যাম্পাস / শাখা : ${bName} (মোট: ${list.length} জন)`, bold: true, size: 22, color: "2B6CB0" })
        ]
      })
    );

    const rows = [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({ width: { size: 6, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "ক্র.নং", bold: true })] })] }),
          new TableCell({ width: { size: 16, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "টিচার আইডি", bold: true })] })] }),
          new TableCell({ width: { size: 26, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "শিক্ষকের নাম (Name)", bold: true })] })] }),
          new TableCell({ width: { size: 18, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "ক্লাসসমূহ", bold: true })] })] }),
          new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "পাঠদানের বিষয়সমূহ", bold: true })] })] }),
          new TableCell({ width: { size: 14, type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: "স্ট্যাটাস / মন্তব্য", bold: true })] })] })
        ]
      })
    ];

    list.forEach((t, i) => {
      const assigns = routineMap.get(t._id.toString()) || [];
      const targetAssigns = assigns.filter(a => a.className && targetClasses.includes(a.className.name));
      const classes = Array.from(new Set(targetAssigns.map(a => a.className.name))).sort().join(', ');
      const subjects = Array.from(new Set(targetAssigns.map(a => a.subject?.name).filter(Boolean))).join(', ');
      
      const isExcluded = strictlyExcludedIds.has(t._id.toString());
      const isET = eTestTeacherIds.has(t._id.toString());
      const statusText = isExcluded ? "Excluded (কর্তৃপক্ষ)" : (isET ? "E-Test" : "Unassigned");

      rows.push(
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph({ text: (i + 1).toString() })] }),
            new TableCell({ children: [new Paragraph({ text: t.teacherId || '-' })] }),
            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: t.name, bold: true })] })] }),
            new TableCell({ children: [new Paragraph({ text: classes })] }),
            new TableCell({ children: [new Paragraph({ text: subjects })] }),
            new TableCell({
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: statusText,
                      bold: isET || isExcluded,
                      color: isExcluded ? "E53E3E" : (isET ? "C53030" : "718096")
                    })
                  ]
                })
              ]
            })
          ]
        })
      );
    });

    childrenUn.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }), new Paragraph({ text: "" }));
  }

  const docUn = new Document({ sections: [{ properties: {}, children: childrenUn }] });
  const bufUn = await Packer.toBuffer(docUn);
  safeWrite('server/Unassigned_Teachers_VI_to_IX_2026.docx', bufUn);

  process.exit(0);
}

generateAll().catch(e => { console.error(e); process.exit(1); });

