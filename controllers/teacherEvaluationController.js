const Teacher = require("../models/TeacherModel");
const TeacherEvaluation = require("../models/TeacherEvaluationModel");
const TeacherEvaluationSettings = require("../models/TeacherEvaluationSettingsModel");
const ResponsibilityAssignment = require("../models/ResponsibilityAssignmentModel");
const { getUserCampusIds, SCHOOL_WIDE_ROLES } = require("../utils/incrementAccess");

const VALID_EVALUATION_TERMS = ["Half-Yearly", "Annual"];

const normalizeEvaluationTerm = (rawTerm) => {
  if (rawTerm === "Half-Yearly") return "Half-Yearly";
  return "Annual";
};

const QUESTION_DUTY_BY_TERM = {
  "Half-Yearly": ["Q-HY", "Q-Pre-Test"],
  Annual: ["Q-Annual", "Q-Test"],
  ALL: ["Q-HY", "Q-Pre-Test", "Q-Annual", "Q-Test"],
};

const EXAMINER_DUTY_BY_TERM = {
  "Half-Yearly": ["E-HY", "E-Pre-Test"],
  Annual: ["E-Annual", "E-Test"],
  ALL: ["E-HY", "E-Pre-Test", "E-Annual", "E-Test"],
};

const SCRUTINIZER_DUTY_BY_TERM = {
  "Half-Yearly": ["S-HY", "S-Pre-Test"],
  Annual: ["S-Annual", "S-Test"],
  ALL: ["S-HY", "S-Pre-Test", "S-Annual", "S-Test"],
};

const RATING_SCALE = [
  { value: 5, label: "Excellent" },
  { value: 4, label: "Very Good / Self-Motivated" },
  { value: 3, label: "Good / Satisfactory" },
  { value: 2, label: "Fair / OK / Average" },
  { value: 1, label: "Below Average / Not Satisfactory" },
];

const YES_NO_SCALE = [
  { value: 1, label: "হ্যাঁ" },
  { value: 0, label: "না" },
];

const EXAM_RELATED_SUBSECTIONS = [
  {
    key: "question_prep",
    titleBn: "১। প্রশ্নপত্র প্রণয়ন",
    dynamicDutyFilter: "question",
    hasScriptCount: false,
    scriptCountLabelBn: "খাতার সংখ্যাঃ",
    hasRemarks: true,
    remarksLabelBn: "এ ছাড়াও বিশেষ কোনো মন্তব্যঃ",
    ratingScale: YES_NO_SCALE,
    criteria: [
      { key: "qp_timely_submit", titleBn: "সময়মতো জমাদান", inputType: "scale" },
      { key: "qp_quality", titleBn: "মানসম্মত প্রশ্নপত্র", inputType: "scale" },
      {
        key: "qp_syllabus_follow",
        titleBn: "সিলেবাস ও মানবণ্টন অনুসরণ",
        inputType: "scale",
      },
    ],
  },
  {
    key: "script_inspection",
    titleBn: "২। পরীক্ষণ-নিরীক্ষণ",
    dynamicDutyFilter: "examiner",
    hasScriptCount: true,
    scriptCountLabelBn: "খাতার সংখ্যাঃ",
    hasRemarks: false,
    remarksLabelBn: "এ ছাড়াও বিশেষ কোনো মন্তব্যঃ",
    ratingScale: YES_NO_SCALE,
    criteria: [
      {
        key: "si_timely_eval",
        titleBn: "সময়মতো খাতা মূল্যায়ন ও জমাদান",
        inputType: "scale",
      },
      {
        key: "si_accurate_marks",
        titleBn: "সঠিক নম্বর প্রদান ও গণনা",
        inputType: "scale",
      },
      {
        key: "si_proper_marking",
        titleBn: "খাতায় যথাযথ মন্তব্য ও চিহ্ন প্রদান",
        inputType: "scale",
      },
      {
        key: "si_instruction_follow",
        titleBn: "নির্দেশনা ও মার্কিং স্কিম অনুসরণ",
        inputType: "scale",
      },
    ],
  },
  {
    key: "script_reinspection",
    titleBn: "৩। পুনঃনিরীক্ষণ",
    dynamicDutyFilter: "examiner",
    hasScriptCount: false,
    scriptCountLabelBn: "খাতার সংখ্যাঃ",
    hasRemarks: true,
    remarksLabelBn: "এ ছাড়াও বিশেষ কোনো মন্তব্যঃ",
    ratingScale: YES_NO_SCALE,
    criteria: [
      {
        key: "sr_completed_properly",
        titleBn: "পুনঃনিরীক্ষণ যথাযথভাবে সম্পন্ন",
        inputType: "scale",
      },
      {
        key: "sr_error_corrected",
        titleBn: "নম্বর গণনার ভুল সংশোধন",
        inputType: "scale",
      },
      {
        key: "sr_timely_report",
        titleBn: "সময়মতো পুনঃনিরীক্ষণ প্রতিবেদন জমাদান",
        inputType: "scale",
      },
      {
        key: "sr_accuracy_transparency",
        titleBn: "সঠিকতা ও স্বচ্ছতা বজায় রাখা",
        inputType: "scale",
      },
    ],
  },
];

const EVALUATION_CATEGORIES = [
  {
    key: "subject_teacher",
    titleBn: "১. বিষয় শিক্ষক হিসেবে মূল্যায়ন",
    isEnabled: false,
    optional: false,
    criteria: [
      {
        key: "classroom_performance",
        titleBn: "Classroom Performance (শ্রেণিকক্ষ টিচিং ও ক্লাসরুম ম্যানেজমেন্ট)",
      },
      {
        key: "lesson_plan",
        titleBn: "Lesson Plan (পাঠ্যসূচি পরিকল্পনা, প্রস্তুতিকরণ এবং এর কার্যকর ব্যবস্থাপনা)",
      },
      {
        key: "cw_hw_ct_diary",
        titleBn: "CW, HW, CT & Diary Marks (শ্রেণিকাজের মূল্যায়ন ও নম্বর উত্তোলন)",
      },
      {
        key: "practical_extra_makeup",
        titleBn: "Practical, Extra Class & Makeup Class (প্রয়োজনীয় উদ্যোগ গ্রহণ)",
      },
      {
        key: "subject_wise_result",
        titleBn: "Students' Subject-wise Result (পরীক্ষালব্ধ ও অগ্রগতি বিষয়ক ফলাফল)",
      },
    ],
  },
  {
    key: "exam_related",
    titleBn: "২. পরীক্ষা সংক্রান্ত",
    isEnabled: true,
    optional: false,
    criteria: [
      {
        key: "exam_question_prep",
        titleBn: "১। প্রশ্নপত্র প্রণয়ন ও সময়মতো জমাদান",
        dynamicDutyFilter: "question",
      },
      {
        key: "exam_inspection",
        titleBn: "২। নিরীক্ষণ",
        dynamicDutyFilter: "examiner",
      },
      {
        key: "exam_reinspection",
        titleBn: "৩। পুনঃনিরীক্ষণ",
        dynamicDutyFilter: "examiner",
      },
    ],
    subSections: EXAM_RELATED_SUBSECTIONS,
  },
  {
    key: "behavioral",
    titleBn: "৩. সার্বিক আচরণগত মূল্যায়ন",
    isEnabled: false,
    optional: false,
    criteria: [
      {
        key: "school_dedication",
        titleBn: "স্কুলের প্রতি ডেডিকেশন (ম্যানেজমেন্টে সৃজনশীলতা ও উদ্যোগ)",
      },
      {
        key: "patience",
        titleBn: "ধৈর্যশীল মনোভাব (নিজস্ব ব্যবস্থাপনায় ভূমিকা)",
      },
      {
        key: "colleague_behavior",
        titleBn: "সহকর্মী ও সহযোগিতাকর্মীদের সাথে আচরণ",
      },
      {
        key: "student_guardian_relation",
        titleBn: "শিক্ষার্থী ও অভিভাবকদের সাথে সম্পর্ক ও আচরণ",
      },
      {
        key: "discipline",
        titleBn: "নিয়মশৃঙ্খলা / শৃঙ্খলা (উপস্থিতি ও ছুটি, নির্দেশনা ও বিধিবিধান অনুসরণ)",
      },
    ],
  },
  {
    key: "other_duties",
    titleBn: "৪. অন্যান্য দায়িত্ব",
    isEnabled: false,
    optional: false,
    criteria: [
      {
        key: "question_setting",
        titleBn: "প্রশ্নপত্র প্রণয়ন",
      },
      {
        key: "examiner_invigilator",
        titleBn: "পরীক্ষক / নিরীক্ষক",
      },
      {
        key: "regular_assigned_duties",
        titleBn: "নির্ধারিত অন্যান্য নিয়মিত দায়িত্ব পালন",
      },
      {
        key: "club_extra_duties",
        titleBn: "ক্লাব কার্যক্রমসহ অতিরিক্ত দায়িত্ব পালন",
      },
      {
        key: "seerat_cultural",
        titleBn: "সীরাত/সাংস্কৃতিক কার্যক্রম",
      },
    ],
  },
  {
    key: "class_teacher",
    titleBn: "৫. শ্রেণি শিক্ষক হিসেবে মূল্যায়ন (প্রযোজ্য ক্ষেত্রে)",
    isEnabled: false,
    optional: true,
    criteria: [
      {
        key: "diary_checking",
        titleBn: "ডায়েরির তথ্য পূরণ, নিয়মিত চেকিং",
      },
      {
        key: "student_file_update",
        titleBn: "শিক্ষার্থী ফাইল নিয়মিত হালনাগাদকরণ",
      },
      {
        key: "online_absent_fine",
        titleBn: "অনলাইন অনুপস্থিতি মেসেজ, জরিমানা আপডেট করণ",
      },
      {
        key: "guardian_communication",
        titleBn: "অভিভাবকদের সাথে যোগাযোগ (ফোনকল ও ইনফরমাল মিটিং)",
      },
      {
        key: "attendance_register",
        titleBn: "হাজিরা খাতার মাস ভিত্তিক নিয়মিত কাজ সম্পাদন (নাম তোলা, বেতন পোস্টিং, অনুপস্থিতির হিসাব)",
      },
    ],
  },
];

const getExamDutySummaryForTeachers = async (teacherIds, year, term) => {
  const validTerm = normalizeEvaluationTerm(term);
  const qTypes = QUESTION_DUTY_BY_TERM[validTerm] || QUESTION_DUTY_BY_TERM.ALL;
  const eTypes = EXAMINER_DUTY_BY_TERM[validTerm] || EXAMINER_DUTY_BY_TERM.ALL;
  const sTypes = SCRUTINIZER_DUTY_BY_TERM[validTerm] || SCRUTINIZER_DUTY_BY_TERM.ALL;
  const allRelevantTypes = [...new Set([...qTypes, ...eTypes, ...sTypes])];

  const summaryMap = new Map();
  teacherIds.forEach((id) => {
    summaryMap.set(String(id), {
      hasQuestionDuty: false,
      hasExaminerDuty: false,
      hasScrutinizerDuty: false,
      questionDuties: [],
      examinerDuties: [],
      scrutinizerDuties: [],
      totalExamDuties: 0,
    });
  });

  if (!teacherIds.length) return summaryMap;

  const assignments = await ResponsibilityAssignment.find({
    teacher: { $in: teacherIds },
    year: Number(year),
    status: { $ne: "Cancelled" },
  })
    .populate("responsibilityType", "name code")
    .populate("targetClass", "name")
    .populate("targetSubject", "name")
    .lean();

  assignments.forEach((a) => {
    const typeName = a.responsibilityType?.name;
    if (!typeName || !allRelevantTypes.includes(typeName)) return;

    const entry = summaryMap.get(String(a.teacher));
    if (!entry) return;

    const dutyItem = {
      assignmentId: String(a._id),
      type: typeName,
      className: a.targetClass?.name || "",
      subjectName: a.targetSubject?.name || "",
      status: a.status || "Assigned",
      label: [
        typeName,
        a.targetClass?.name ? `Class ${a.targetClass.name}` : "",
        a.targetSubject?.name || "",
      ]
        .filter(Boolean)
        .join(" • "),
    };

    if (qTypes.includes(typeName)) {
      entry.hasQuestionDuty = true;
      entry.questionDuties.push(dutyItem);
      entry.totalExamDuties += 1;
    } else if (eTypes.includes(typeName)) {
      entry.hasExaminerDuty = true;
      entry.examinerDuties.push(dutyItem);
      entry.totalExamDuties += 1;
    } else if (sTypes.includes(typeName)) {
      entry.hasScrutinizerDuty = true;
      entry.scrutinizerDuties.push(dutyItem);
      entry.totalExamDuties += 1;
    }
  });

  return summaryMap;
};

const isCriterionApplicableToTeacher = (crit, examDutySummary) => {
  const filter = crit?.dynamicDutyFilter || "none";
  if (filter === "none") return true;
  if (!examDutySummary) return false;
  if (filter === "question") return Boolean(examDutySummary.hasQuestionDuty);
  if (filter === "examiner") return Boolean(examDutySummary.hasExaminerDuty);
  if (filter === "scrutinizer") return Boolean(examDutySummary.hasScrutinizerDuty);
  return true;
};

const expandSubSectionsByDuty = (subSections, examDutySummary) => {
  if (!Array.isArray(subSections) || subSections.length === 0) return [];
  const instances = [];
  for (const sub of subSections) {
    const filter = sub?.dynamicDutyFilter || "none";
    if (filter === "none") {
      instances.push({
        sub,
        assignmentId: "",
        dutyLabel: "",
        duty: null,
        instanceKey: sub.key,
      });
      continue;
    }
    if (!examDutySummary) continue;
    const duties =
      filter === "question"
        ? examDutySummary.questionDuties || []
        : filter === "examiner"
        ? examDutySummary.examinerDuties || []
        : filter === "scrutinizer"
        ? examDutySummary.scrutinizerDuties || []
        : [];
    for (const d of duties) {
      const aid = String(d.assignmentId || "");
      instances.push({
        sub,
        assignmentId: aid,
        dutyLabel: d.label || "",
        duty: d,
        instanceKey: aid ? `${sub.key}__${aid}` : sub.key,
      });
    }
  }
  return instances;
};

const canAccessCampus = (user, campusId) => {
  if (!user) return false;
  if (SCHOOL_WIDE_ROLES.includes(user.role)) return true;
  const allowedIds = getUserCampusIds(user);
  return allowedIds.includes(String(campusId));
};

const getEvaluationConfig = async () => {
  let settings = await TeacherEvaluationSettings.findOne({
    configKey: "default",
  }).lean();

  if (!settings) {
    settings = await TeacherEvaluationSettings.create({
      configKey: "default",
      ratingScale: RATING_SCALE,
      categories: EVALUATION_CATEGORIES,
    });
    settings = settings.toObject();
  } else if (Array.isArray(settings.categories)) {
    let changed = false;
    let nextCategories = settings.categories.map((c) => {
      if (c.key === "other_duties" && c.titleBn === "৩. পরীক্ষা ও অন্যান্য দায়িত্ব") {
        changed = true;
        return { ...c, titleBn: "৩. অন্যান্য দায়িত্ব" };
      }
      return c;
    });
    if (!nextCategories.some((c) => c.key === "exam_related")) {
      const examCat = EVALUATION_CATEGORIES.find((c) => c.key === "exam_related");
      if (examCat) {
        nextCategories = [
          nextCategories[0],
          examCat,
          ...nextCategories.slice(1),
        ].filter(Boolean);
        changed = true;
      }
    } else {
      const defaultExamCat = EVALUATION_CATEGORIES.find(
        (c) => c.key === "exam_related"
      );
      nextCategories = nextCategories.map((c) => {
        if (c.key !== "exam_related") return c;
        const critKeys = (c.criteria || []).map((cr) => cr.key);
        const isOldDefault =
          critKeys.includes("exam_invigilation") ||
          critKeys.includes("exam_script_eval") ||
          (c.criteria || []).every((cr) => !cr.dynamicDutyFilter || cr.dynamicDutyFilter === "none");
        if (isOldDefault && defaultExamCat) {
          changed = true;
          return {
            ...c,
            titleBn: c.titleBn || defaultExamCat.titleBn,
            criteria: defaultExamCat.criteria,
          };
        }
        return c;
      });
    }

    // Ensure "exam_related" is placed at index 1 (2nd button) if currently placed last after class_teacher
    const examIdx = nextCategories.findIndex((c) => c.key === "exam_related");
    if (examIdx > 1) {
      const examCatItem = nextCategories[examIdx];
      const withoutExam = nextCategories.filter((c) => c.key !== "exam_related");
      const reordered = [
        withoutExam[0],
        examCatItem,
        ...withoutExam.slice(1),
      ].filter(Boolean);

      const defaultNumberedTitles = {
        subject_teacher: {
          old: ["১. বিষয় শিক্ষক হিসেবে মূল্যায়ন"],
          next: "১. বিষয় শিক্ষক হিসেবে মূল্যায়ন",
        },
        exam_related: {
          old: ["৫. পরীক্ষা সংক্রান্ত", "পরীক্ষা সংক্রান্ত"],
          next: "২. পরীক্ষা সংক্রান্ত",
        },
        behavioral: {
          old: ["২. সার্বিক আচরণগত মূল্যায়ন"],
          next: "৩. সার্বিক আচরণগত মূল্যায়ন",
        },
        other_duties: {
          old: ["৩. অন্যান্য দায়িত্ব"],
          next: "৪. অন্যান্য দায়িত্ব",
        },
        class_teacher: {
          old: ["৪. শ্রেণি শিক্ষক হিসেবে মূল্যায়ন (প্রযোজ্য ক্ষেত্রে)"],
          next: "৫. শ্রেণি শিক্ষক হিসেবে মূল্যায়ন (প্রযোজ্য ক্ষেত্রে)",
        },
      };

      nextCategories = reordered.map((cat) => {
        const rule = defaultNumberedTitles[cat.key];
        if (rule && rule.old.includes(cat.titleBn)) {
          return { ...cat, titleBn: rule.next };
        }
        return cat;
      });
      changed = true;
    }

    // Initialize isEnabled for existing categories if missing (only exam_related ON by default)
    const defaultDisabledKeys = new Set([
      "subject_teacher",
      "behavioral",
      "other_duties",
      "class_teacher",
    ]);
    const needsEnabledInit = nextCategories.some(
      (c) => typeof c.isEnabled !== "boolean"
    );
    if (needsEnabledInit) {
      nextCategories = nextCategories.map((c) => {
        if (typeof c.isEnabled === "boolean") return c;
        return {
          ...c,
          isEnabled: defaultDisabledKeys.has(c.key) ? false : true,
        };
      });
      changed = true;
    }

    // Initialize subSections for exam_related if not yet configured
    nextCategories = nextCategories.map((c) => {
      if (
        c.key === "exam_related" &&
        (!Array.isArray(c.subSections) || c.subSections.length === 0)
      ) {
        changed = true;
        return { ...c, subSections: EXAM_RELATED_SUBSECTIONS };
      }
      return c;
    });

    if (changed) {
      await TeacherEvaluationSettings.updateOne(
        { configKey: "default" },
        { $set: { categories: nextCategories } }
      );
      settings.categories = nextCategories;
    }
  }

  return {
    activeYear: Number(settings.activeYear) || new Date().getFullYear(),
    activeTerm: normalizeEvaluationTerm(settings.activeTerm),
    ratingScale:
      Array.isArray(settings.ratingScale) && settings.ratingScale.length > 0
        ? settings.ratingScale
        : RATING_SCALE,
    categories:
      Array.isArray(settings.categories) && settings.categories.length > 0
        ? settings.categories
        : EVALUATION_CATEGORIES,
  };
};

// @desc    Get evaluation criteria & rating scale metadata
// @route   GET /api/teacher-evaluations/meta
exports.getMeta = async (req, res) => {
  try {
    const config = await getEvaluationConfig();
    res.json({
      success: true,
      activeYear: config.activeYear,
      activeTerm: config.activeTerm,
      ratingScale: config.ratingScale,
      categories: config.categories,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const sanitizeScaleArray = (arr) => {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s) => ({
      value: Number(s.value),
      label: String(s.label || "").trim(),
    }))
    .filter((s) => Number.isFinite(s.value) && s.value >= 0 && s.label);
};

const resolveRatingScale = (globalScale, category, criterion, subSection = null) => {
  if (criterion && Array.isArray(criterion.ratingScale) && criterion.ratingScale.length > 0) {
    return criterion.ratingScale;
  }
  if (subSection && Array.isArray(subSection.ratingScale) && subSection.ratingScale.length > 0) {
    return subSection.ratingScale;
  }
  if (category && Array.isArray(category.ratingScale) && category.ratingScale.length > 0) {
    return category.ratingScale;
  }
  return globalScale;
};

// @desc    Update evaluation criteria & rating scale (Super Admin only)
// @route   PUT /api/teacher-evaluations/settings
exports.updateMetaSettings = async (req, res) => {
  try {
    const { activeYear, activeTerm, ratingScale, categories } = req.body;

    if (!Array.isArray(ratingScale) || ratingScale.length === 0) {
      return res.status(400).json({
        success: false,
        message: "অন্তত একটি মূল্যায়ন মানদণ্ড (Rating Scale) থাকতে হবে",
      });
    }

    if (!Array.isArray(categories) || categories.length === 0) {
      return res.status(400).json({
        success: false,
        message: "অন্তত একটি মূল্যায়ন বিভাগ (Category) থাকতে হবে",
      });
    }

    const sanitizedScale = sanitizeScaleArray(ratingScale);

    const sanitizedCategories = categories
      .map((cat, cIdx) => {
        const catScale = sanitizeScaleArray(cat.ratingScale);
        const validCatModes = ["scale", "text", "mixed"];
        const catEvalMode = validCatModes.includes(cat.evaluationMode)
          ? cat.evaluationMode
          : "mixed";
        const catObj = {
          key: String(cat.key || `cat_${cIdx + 1}`).trim(),
          titleBn: String(cat.titleBn || "").trim(),
          isEnabled: cat.isEnabled !== false,
          optional: Boolean(cat.optional),
          evaluationMode: catEvalMode,
          criteria: Array.isArray(cat.criteria)
            ? cat.criteria
                .map((crit, kIdx) => {
                  const critScale = sanitizeScaleArray(crit.ratingScale);
                  const validDutyFilters = ["none", "question", "examiner", "scrutinizer"];
                  const dutyFilter = validDutyFilters.includes(crit.dynamicDutyFilter)
                    ? crit.dynamicDutyFilter
                    : "none";
                  const validInputTypes = ["scale", "text", "scale_with_text"];
                  const resolvedInputType =
                    catEvalMode === "scale"
                      ? "scale"
                      : catEvalMode === "text"
                      ? "text"
                      : validInputTypes.includes(crit.inputType)
                      ? crit.inputType
                      : "scale";
                  const critObj = {
                    key: String(crit.key || `crit_${cIdx + 1}_${kIdx + 1}`).trim(),
                    titleBn: String(crit.titleBn || "").trim(),
                    inputType: resolvedInputType,
                    commentLabelBn: String(crit.commentLabelBn || "").trim(),
                    dynamicDutyFilter: dutyFilter,
                  };
                  if (critObj.inputType !== "text" && critScale.length > 0) {
                    critObj.ratingScale = critScale;
                  }
                  return critObj;
                })
                .filter((crit) => crit.key && crit.titleBn)
            : [],
        };
        if (Array.isArray(cat.subSections) && cat.subSections.length > 0) {
          const validDutyFilters = ["none", "question", "examiner", "scrutinizer"];
          const validInputTypes = ["scale", "text", "scale_with_text"];
          catObj.subSections = cat.subSections
            .map((sub, sIdx) => {
              const subScale = sanitizeScaleArray(sub.ratingScale);
              const subObj = {
                key: String(sub.key || `sub_${cIdx + 1}_${sIdx + 1}`).trim(),
                titleBn: String(sub.titleBn || "").trim(),
                dynamicDutyFilter: validDutyFilters.includes(sub.dynamicDutyFilter)
                  ? sub.dynamicDutyFilter
                  : "none",
                hasScriptCount: Boolean(sub.hasScriptCount),
                scriptCountLabelBn:
                  String(sub.scriptCountLabelBn || "খাতার সংখ্যাঃ").trim() ||
                  "খাতার সংখ্যাঃ",
                hasRemarks: Boolean(sub.hasRemarks),
                remarksLabelBn:
                  String(
                    sub.remarksLabelBn || "এ ছাড়াও বিশেষ কোনো মন্তব্যঃ"
                  ).trim() || "এ ছাড়াও বিশেষ কোনো মন্তব্যঃ",
                criteria: Array.isArray(sub.criteria)
                  ? sub.criteria
                      .map((crit, kIdx) => {
                        const critScale = sanitizeScaleArray(crit.ratingScale);
                        const critObj = {
                          key: String(
                            crit.key || `scrit_${sIdx + 1}_${kIdx + 1}`
                          ).trim(),
                          titleBn: String(crit.titleBn || "").trim(),
                          inputType: validInputTypes.includes(crit.inputType)
                            ? crit.inputType
                            : "scale",
                          commentLabelBn: String(
                            crit.commentLabelBn || ""
                          ).trim(),
                        };
                        if (critObj.inputType !== "text" && critScale.length > 0) {
                          critObj.ratingScale = critScale;
                        }
                        return critObj;
                      })
                      .filter((crit) => crit.key && crit.titleBn)
                  : [],
              };
              if (subScale.length > 0) subObj.ratingScale = subScale;
              return subObj;
            })
            .filter((sub) => sub.key && sub.titleBn);
        }
        if (catScale.length > 0) catObj.ratingScale = catScale;
        return catObj;
      })
      .filter(
        (cat) =>
          cat.key &&
          cat.titleBn &&
          (cat.criteria.length > 0 ||
            (Array.isArray(cat.subSections) && cat.subSections.length > 0))
      );

    if (sanitizedScale.length === 0 || sanitizedCategories.length === 0) {
      return res.status(400).json({
        success: false,
        message: "সঠিক মানদণ্ড ও মূল্যায়ন বিষয় প্রদান করুন",
      });
    }

    const updatePayload = {
      configKey: "default",
      ratingScale: sanitizedScale,
      categories: sanitizedCategories,
      updatedBy: req.user._id,
    };

    if (activeYear !== undefined && activeYear !== null && activeYear !== "") {
      const parsedYear = Number(activeYear);
      if (Number.isInteger(parsedYear) && parsedYear >= 2020 && parsedYear <= 2100) {
        updatePayload.activeYear = parsedYear;
      }
    }

    if (activeTerm !== undefined && VALID_EVALUATION_TERMS.includes(activeTerm)) {
      updatePayload.activeTerm = activeTerm;
    }

    const updated = await TeacherEvaluationSettings.findOneAndUpdate(
      { configKey: "default" },
      updatePayload,
      { new: true, upsert: true, runValidators: true }
    );

    res.json({
      success: true,
      message: "মূল্যায়ন বিষয় ও মানদণ্ড সফলভাবে আপডেট করা হয়েছে",
      activeYear: Number(updated.activeYear) || new Date().getFullYear(),
      activeTerm: normalizeEvaluationTerm(updated.activeTerm),
      ratingScale: updated.ratingScale,
      categories: updated.categories,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    List teachers for shift-wise evaluation
// @route   GET /api/teacher-evaluations/teachers
exports.listTeachersForEvaluation = async (req, res) => {
  try {
    const config = await getEvaluationConfig();
    const isAdmin = req.user.role === "admin";
    const year = isAdmin
      ? Number(req.query.year) || config.activeYear
      : config.activeYear;
    const term = isAdmin && req.query.term
      ? normalizeEvaluationTerm(req.query.term)
      : config.activeTerm;
    const { campusId, search } = req.query;

    const filter = { isActive: true };

    if (SCHOOL_WIDE_ROLES.includes(req.user.role)) {
      if (campusId && campusId !== "all") {
        filter.campus = campusId;
      }
    } else {
      const allowedCampusIds = getUserCampusIds(req.user);
      if (allowedCampusIds.length === 0) {
        return res.json({ success: true, data: [] });
      }
      if (campusId && campusId !== "all" && allowedCampusIds.includes(campusId)) {
        filter.campus = campusId;
      } else {
        filter.campus = { $in: allowedCampusIds };
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [{ name: regex }, { teacherId: regex }, { designation: regex }];
    }

    const teachers = await Teacher.find(filter)
      .populate("campus", "name location")
      .select("name teacherId designation campus joiningDate")
      .sort({ name: 1 })
      .lean();

    const teacherIds = teachers.map((t) => t._id);
    const [evaluations, examDutyMap] = await Promise.all([
      TeacherEvaluation.find({
        teacher: { $in: teacherIds },
        year,
        term,
      })
        .populate("evaluator", "name role")
        .lean(),
      getExamDutySummaryForTeachers(teacherIds, year, term),
    ]);

    const evalMap = new Map();
    evaluations.forEach((ev) => {
      evalMap.set(String(ev.teacher), ev);
    });

    const data = teachers.map((t) => {
      const ev = evalMap.get(String(t._id)) || null;
      const examDutySummary = examDutyMap.get(String(t._id)) || {
        hasQuestionDuty: false,
        hasExaminerDuty: false,
        hasScrutinizerDuty: false,
        questionDuties: [],
        examinerDuties: [],
        scrutinizerDuties: [],
        totalExamDuties: 0,
      };
      return {
        ...t,
        evaluation: ev,
        examDutySummary,
      };
    });

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single teacher evaluation
// @route   GET /api/teacher-evaluations/:teacherId
exports.getTeacherEvaluation = async (req, res) => {
  try {
    const { teacherId } = req.params;
    const config = await getEvaluationConfig();
    const isAdmin = req.user.role === "admin";
    const year = isAdmin
      ? Number(req.query.year) || config.activeYear
      : config.activeYear;
    const term = isAdmin && req.query.term
      ? normalizeEvaluationTerm(req.query.term)
      : config.activeTerm;

    const teacher = await Teacher.findById(teacherId).populate("campus", "name location").lean();
    if (!teacher) {
      return res.status(404).json({ success: false, message: "শিক্ষক পাওয়া যায়নি" });
    }

    if (!canAccessCampus(req.user, teacher.campus?._id || teacher.campus)) {
      return res.status(403).json({
        success: false,
        message: "আপনি শুধুমাত্র আপনার নিজস্ব শিফটের শিক্ষকদের মূল্যায়ন দেখতে পারবেন",
      });
    }

    const [evaluation, examDutyMap] = await Promise.all([
      TeacherEvaluation.findOne({
        teacher: teacherId,
        year,
        term,
      })
        .populate("evaluator", "name role")
        .lean(),
      getExamDutySummaryForTeachers([teacherId], year, term),
    ]);

    const examDutySummary = examDutyMap.get(String(teacherId)) || {
      hasQuestionDuty: false,
      hasExaminerDuty: false,
      hasScrutinizerDuty: false,
      questionDuties: [],
      examinerDuties: [],
      scrutinizerDuties: [],
      totalExamDuties: 0,
    };

    res.json({ success: true, teacher, evaluation, examDutySummary });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Helper to compute category-level and overall summaries from stored ratings
const computeEvaluationSummaries = (
  ratings,
  existingCategoryEvaluations = [],
  config,
  updatedCategoryMeta = null
) => {
  const prevCatMap = new Map(
    (existingCategoryEvaluations || []).map((ce) => [ce.categoryKey, ce])
  );

  const categoryEvaluations = [];
  let grandTotal = 0;
  let grandMax = 0;

  for (const cat of config.categories) {
    const catRatings = ratings.filter((r) => r.categoryKey === cat.key);
    if (catRatings.length === 0) continue;

    const critMap = new Map();
    const subMap = new Map();
    if (Array.isArray(cat.subSections) && cat.subSections.length > 0) {
      cat.subSections.forEach((sub) => {
        subMap.set(sub.key, sub);
        (sub.criteria || []).forEach((cr) => {
          critMap.set(cr.key, { ...cr, _sub: sub });
        });
      });
    } else {
      (cat.criteria || []).forEach((cr) => critMap.set(cr.key, cr));
    }

    const catTotal = catRatings.reduce(
      (sum, r) => (r.inputType === "text" ? sum : sum + Number(r.rating || 0)),
      0
    );
    const catMax = catRatings.reduce((sum, r) => {
      if (r.inputType === "text") return sum;
      const crit = critMap.get(r.criterionKey);
      const sub = crit?._sub || subMap.get(r.subSectionKey) || null;
      const scale = resolveRatingScale(config.ratingScale, cat, crit, sub);
      const maxVal =
        scale.length > 0 ? Math.max(...scale.map((s) => Number(s.value) || 0), 1) : 5;
      return sum + maxVal;
    }, 0);
    const catPct = catMax > 0 ? Math.round((catTotal / catMax) * 10000) / 100 : 0;

    grandTotal += catTotal;
    grandMax += catMax;

    const prevMeta = prevCatMap.get(cat.key);
    const isUpdatedCat = updatedCategoryMeta && updatedCategoryMeta.categoryKey === cat.key;

    categoryEvaluations.push({
      categoryKey: cat.key,
      totalScore: catTotal,
      maxScore: catMax,
      percentage: catPct,
      remarks: isUpdatedCat
        ? updatedCategoryMeta.remarks
        : prevMeta?.remarks || "",
      evaluator: isUpdatedCat
        ? updatedCategoryMeta.evaluator
        : prevMeta?.evaluator || undefined,
      evaluatorRole: isUpdatedCat
        ? updatedCategoryMeta.evaluatorRole
        : prevMeta?.evaluatorRole || undefined,
      evaluatedAt: isUpdatedCat
        ? new Date()
        : prevMeta?.evaluatedAt || new Date(),
    });
  }

  const percentage =
    grandMax > 0 ? Math.round((grandTotal / grandMax) * 10000) / 100 : 0;

  const combinedRemarks = categoryEvaluations
    .map((ce) => ce.remarks)
    .filter(Boolean)
    .join(" | ");

  return {
    categoryEvaluations,
    totalScore: grandTotal,
    maxScore: grandMax,
    percentage,
    combinedRemarks,
  };
};

// @desc    Create or update teacher evaluation (supports single-category or full save)
// @route   POST /api/teacher-evaluations
exports.upsertTeacherEvaluation = async (req, res) => {
  try {
    const {
      teacherId,
      year,
      term,
      categoryKey,
      notApplicable,
      isClassTeacher,
      ratings,
      remarks,
    } = req.body;

    if (!teacherId) {
      return res.status(400).json({
        success: false,
        message: "শিক্ষক নির্বাচন করা আবশ্যক",
      });
    }

    const teacher = await Teacher.findById(teacherId).lean();
    if (!teacher) {
      return res.status(404).json({ success: false, message: "শিক্ষক পাওয়া যায়নি" });
    }

    if (!canAccessCampus(req.user, teacher.campus)) {
      return res.status(403).json({
        success: false,
        message: "আপনি শুধুমাত্র আপনার নিজস্ব শিফটের শিক্ষকদের মূল্যায়ন করতে পারবেন",
      });
    }

    const config = await getEvaluationConfig();
    const isAdmin = req.user.role === "admin";
    const effectiveYear = isAdmin
      ? Number(year) || config.activeYear
      : config.activeYear;
    const validTerm = isAdmin && term
      ? normalizeEvaluationTerm(term)
      : config.activeTerm;
    const scaleMap = new Map(config.ratingScale.map((s) => [s.value, s.label]));

    const existingDoc = await TeacherEvaluation.findOne({
      teacher: teacherId,
      year: effectiveYear,
      term: validTerm,
    }).lean();

    // --- Single Category Independent Evaluation Mode ---
    if (categoryKey) {
      const targetCategory = config.categories.find((c) => c.key === categoryKey);
      if (!targetCategory) {
        return res.status(400).json({
          success: false,
          message: "নির্বাচিত মূল্যায়ন বিভাগটি পাওয়া যায়নি",
        });
      }

      if (targetCategory.isEnabled === false) {
        return res.status(403).json({
          success: false,
          message: `"${targetCategory.titleBn}" মূল্যায়ন বিভাগটি বর্তমানে বন্ধ রয়েছে`,
        });
      }

      // Remove old ratings of this category while preserving other categories
      const otherRatings = (existingDoc?.ratings || []).filter(
        (r) => r.categoryKey !== categoryKey
      );

      // Handle removing optional category ("প্রযোজ্য নয়")
      if (targetCategory.optional && Boolean(notApplicable)) {
        if (otherRatings.length === 0) {
          if (existingDoc) {
            await TeacherEvaluation.deleteOne({ _id: existingDoc._id });
          }
          return res.json({
            success: true,
            message: `${targetCategory.titleBn} প্রযোজ্য নয় হিসেবে আপডেট করা হয়েছে`,
            data: null,
          });
        }

        const summary = computeEvaluationSummaries(
          otherRatings,
          (existingDoc?.categoryEvaluations || []).filter(
            (ce) => ce.categoryKey !== categoryKey
          ),
          config
        );

        const nextIsClassTeacher =
          categoryKey === "class_teacher"
            ? false
            : Boolean(existingDoc?.isClassTeacher);

        const evaluation = await TeacherEvaluation.findOneAndUpdate(
          { teacher: teacherId, year: effectiveYear, term: validTerm },
          {
            teacher: teacherId,
            campus: teacher.campus,
            year: effectiveYear,
            term: validTerm,
            isClassTeacher: nextIsClassTeacher,
            ratings: otherRatings,
            categoryEvaluations: summary.categoryEvaluations,
            totalScore: summary.totalScore,
            maxScore: summary.maxScore,
            percentage: summary.percentage,
            remarks: summary.combinedRemarks,
            evaluator: req.user._id,
            evaluatorRole: req.user.role,
            evaluatedAt: new Date(),
          },
          { new: true, upsert: true, runValidators: true }
        ).populate("evaluator", "name role");

        return res.json({
          success: true,
          message: `${targetCategory.titleBn} সফলভাবে আপডেট করা হয়েছে`,
          data: evaluation,
        });
      }

      // Validate criteria for ONLY this selected category (filtered by teacher's active exam duties in this year & term)
      const examDutyMap = await getExamDutySummaryForTeachers(
        [teacherId],
        effectiveYear,
        validTerm
      );
      const teacherExamDuties = examDutyMap.get(String(teacherId));

      const hasSubSecs =
        Array.isArray(targetCategory.subSections) &&
        targetCategory.subSections.length > 0;
      const applicableSubInstances = hasSubSecs
        ? expandSubSectionsByDuty(targetCategory.subSections, teacherExamDuties)
        : [];
      const applicableCriteria = hasSubSecs
        ? applicableSubInstances.flatMap((inst) =>
            (inst.sub.criteria || []).map((cr) => ({
              ...cr,
              _sub: inst.sub,
              _assignmentId: inst.assignmentId,
              _dutyLabel: inst.dutyLabel,
              _instanceKey: inst.instanceKey,
            }))
          )
        : (targetCategory.criteria || []).filter((cr) =>
            isCriterionApplicableToTeacher(cr, teacherExamDuties)
          );

      if (applicableCriteria.length === 0) {
        return res.status(400).json({
          success: false,
          message:
            "নির্বাচিত বছর ও টার্মে এই শিক্ষকের জন্য উক্ত বিভাগে কোনো প্রযোজ্য পরীক্ষা সংক্রান্ত দায়িত্ব নেই",
        });
      }

      const expectedEntryKey = (subKey, assignmentId, critKey) =>
        hasSubSecs
          ? `${subKey || ""}__${assignmentId || ""}__${critKey}`
          : critKey;

      const critMap = new Map(
        applicableCriteria.map((cr) => [
          expectedEntryKey(cr._sub?.key, cr._assignmentId, cr.key),
          cr,
        ])
      );
      const expectedKeys = new Set(critMap.keys());
      const newCategoryRatings = [];
      const seenKeys = new Set();

      if (Array.isArray(ratings)) {
        for (const item of ratings) {
          let entryKey = expectedEntryKey(
            item.subSectionKey || "",
            item.assignmentId || "",
            item.criterionKey
          );
          if (!expectedKeys.has(entryKey) && hasSubSecs && !item.assignmentId) {
            // Legacy fallback when assignmentId wasn't provided
            const matched = applicableCriteria.find(
              (cr) =>
                cr.key === item.criterionKey &&
                (!item.subSectionKey || cr._sub?.key === item.subSectionKey)
            );
            if (matched) {
              entryKey = expectedEntryKey(
                matched._sub?.key,
                matched._assignmentId,
                matched.key
              );
            }
          }
          if (!expectedKeys.has(entryKey) || seenKeys.has(entryKey)) {
            continue;
          }
          const crit = critMap.get(entryKey);
          const subObj = crit?._sub || null;
          const assignmentId = crit?._assignmentId || "";
          const dutyLabel = crit?._dutyLabel || "";
          const effectiveType = hasSubSecs
            ? crit?.inputType || "scale"
            : targetCategory.evaluationMode === "scale"
            ? "scale"
            : targetCategory.evaluationMode === "text"
            ? "text"
            : crit?.inputType || "scale";

          if (effectiveType === "text") {
            const txt = String(item.textValue || "").trim();
            if (!txt) continue;
            seenKeys.add(entryKey);
            newCategoryRatings.push({
              criterionKey: item.criterionKey,
              categoryKey: targetCategory.key,
              subSectionKey: subObj?.key || "",
              assignmentId,
              dutyLabel,
              inputType: "text",
              rating: null,
              ratingLabel: "",
              textValue: txt,
            });
            continue;
          }

          const effectiveScale = resolveRatingScale(
            config.ratingScale,
            targetCategory,
            crit,
            subObj
          );
          const critScaleMap = new Map(
            effectiveScale.map((s) => [Number(s.value), s.label])
          );
          const rawVal = item.rating;
          if (rawVal === null || rawVal === undefined || rawVal === "") continue;
          const val = Number(rawVal);
          if (!Number.isFinite(val) || !critScaleMap.has(val)) continue;

          if (effectiveType === "scale_with_text") {
            const txt = String(item.textValue || "").trim();
            if (!txt) continue;
            seenKeys.add(entryKey);
            newCategoryRatings.push({
              criterionKey: item.criterionKey,
              categoryKey: targetCategory.key,
              subSectionKey: subObj?.key || "",
              assignmentId,
              dutyLabel,
              inputType: "scale_with_text",
              rating: val,
              ratingLabel: critScaleMap.get(val),
              textValue: txt,
            });
            continue;
          }

          seenKeys.add(entryKey);
          newCategoryRatings.push({
            criterionKey: item.criterionKey,
            categoryKey: targetCategory.key,
            subSectionKey: subObj?.key || "",
            assignmentId,
            dutyLabel,
            inputType: "scale",
            rating: val,
            ratingLabel: critScaleMap.get(val),
            textValue: "",
          });
        }
      }

      // Merge subSectionResponses (script counts & remarks) per duty instance for this category
      const otherSubResponses = (existingDoc?.subSectionResponses || []).filter(
        (sr) => sr.categoryKey !== categoryKey
      );
      const rawSubResponses = Array.isArray(req.body.subSectionResponses)
        ? req.body.subSectionResponses
        : [];
      const newSubResponses = hasSubSecs
        ? applicableSubInstances.map((inst) => {
            const incoming =
              rawSubResponses.find(
                (r) =>
                  r.subSectionKey === inst.sub.key &&
                  String(r.assignmentId || "") === inst.assignmentId
              ) ||
              (!inst.assignmentId
                ? rawSubResponses.find((r) => r.subSectionKey === inst.sub.key)
                : null) ||
              {};
            const scRaw = incoming.scriptCount;
            const scriptCount =
              inst.sub.hasScriptCount &&
              scRaw !== null &&
              scRaw !== undefined &&
              scRaw !== "" &&
              Number.isFinite(Number(scRaw))
                ? Math.max(0, Number(scRaw))
                : null;
            return {
              categoryKey: targetCategory.key,
              subSectionKey: inst.sub.key,
              assignmentId: inst.assignmentId,
              dutyLabel: inst.dutyLabel,
              scriptCount,
              remarks:
                typeof incoming.remarks === "string"
                  ? incoming.remarks.trim()
                  : "",
            };
          })
        : [];
      const mergedSubResponses = [...otherSubResponses, ...newSubResponses];

      const hasAnySubInput = newSubResponses.some(
        (sr) => sr.scriptCount !== null || Boolean(sr.remarks)
      );
      const cleanRemarksInput =
        typeof remarks === "string" ? remarks.trim() : "";

      if (
        newCategoryRatings.length === 0 &&
        !hasAnySubInput &&
        !cleanRemarksInput
      ) {
        return res.status(400).json({
          success: false,
          message: `সংরক্ষণের জন্য "${targetCategory.titleBn}" বিভাগে অন্তত একটি মানদণ্ড, খাতার সংখ্যা বা মন্তব্য প্রদান করুন`,
        });
      }

      const isPartial = newCategoryRatings.length < expectedKeys.size;
      const mergedRatings = [...otherRatings, ...newCategoryRatings];
      const subRemarksJoined = newSubResponses
        .map((sr) => sr.remarks)
        .filter(Boolean)
        .join(" | ");
      const cleanRemarks = cleanRemarksInput || subRemarksJoined;

      const summary = computeEvaluationSummaries(
        mergedRatings,
        existingDoc?.categoryEvaluations || [],
        config,
        {
          categoryKey: targetCategory.key,
          remarks: cleanRemarks,
          evaluator: req.user._id,
          evaluatorRole: req.user.role,
        }
      );

      const nextIsClassTeacher =
        categoryKey === "class_teacher" || targetCategory.optional
          ? true
          : Boolean(
              existingDoc?.isClassTeacher ||
                mergedRatings.some((r) => r.categoryKey === "class_teacher")
            );

      const evaluation = await TeacherEvaluation.findOneAndUpdate(
        { teacher: teacherId, year: effectiveYear, term: validTerm },
        {
          teacher: teacherId,
          campus: teacher.campus,
          year: effectiveYear,
          term: validTerm,
          isClassTeacher: nextIsClassTeacher,
          ratings: mergedRatings,
          subSectionResponses: mergedSubResponses,
          categoryEvaluations: summary.categoryEvaluations,
          totalScore: summary.totalScore,
          maxScore: summary.maxScore,
          percentage: summary.percentage,
          remarks: summary.combinedRemarks || existingDoc?.remarks || "",
          evaluator: req.user._id,
          evaluatorRole: req.user.role,
          evaluatedAt: new Date(),
        },
        { new: true, upsert: true, runValidators: true }
      ).populate("evaluator", "name role");

      return res.json({
        success: true,
        isPartial,
        answeredCount: newCategoryRatings.length,
        expectedCount: expectedKeys.size,
        message: isPartial
          ? `"${targetCategory.titleBn}" আংশিক সংরক্ষণ করা হয়েছে (${newCategoryRatings.length}/${expectedKeys.size}) — পরে বাকিটা সম্পন্ন করতে পারবেন`
          : `"${targetCategory.titleBn}" সফলভাবে সংরক্ষণ করা হয়েছে`,
        data: evaluation,
      });
    }

    // --- Legacy Full-Form Save Fallback ---
    const activeCategories = config.categories.filter(
      (cat) => !cat.optional || Boolean(isClassTeacher)
    );

    const expectedCriteria = new Map();
    activeCategories.forEach((cat) => {
      cat.criteria.forEach((crit) => {
        expectedCriteria.set(crit.key, cat.key);
      });
    });

    const sanitizedRatings = [];
    const seenKeys = new Set();

    if (Array.isArray(ratings)) {
      for (const item of ratings) {
        const catKey = expectedCriteria.get(item.criterionKey);
        if (!catKey || seenKeys.has(item.criterionKey)) continue;
        const val = Number(item.rating);
        if (!scaleMap.has(val)) continue;
        seenKeys.add(item.criterionKey);
        sanitizedRatings.push({
          criterionKey: item.criterionKey,
          categoryKey: catKey,
          rating: val,
          ratingLabel: scaleMap.get(val),
        });
      }
    }

    if (sanitizedRatings.length < expectedCriteria.size) {
      return res.status(400).json({
        success: false,
        message: "অনুগ্রহ করে প্রযোজ্য সকল মূল্যায়ন বিষয়ের মানদণ্ড নির্বাচন করুন",
      });
    }

    const summary = computeEvaluationSummaries(
      sanitizedRatings,
      existingDoc?.categoryEvaluations || [],
      config
    );

    const evaluation = await TeacherEvaluation.findOneAndUpdate(
      { teacher: teacherId, year: effectiveYear, term: validTerm },
      {
        teacher: teacherId,
        campus: teacher.campus,
        year: effectiveYear,
        term: validTerm,
        isClassTeacher: Boolean(isClassTeacher),
        ratings: sanitizedRatings,
        categoryEvaluations: summary.categoryEvaluations,
        totalScore: summary.totalScore,
        maxScore: summary.maxScore,
        percentage: summary.percentage,
        remarks: typeof remarks === "string" ? remarks.trim() : "",
        evaluator: req.user._id,
        evaluatorRole: req.user.role,
        evaluatedAt: new Date(),
      },
      { new: true, upsert: true, runValidators: true }
    ).populate("evaluator", "name role");

    res.json({
      success: true,
      message: "শিক্ষকের মূল্যায়ন সফলভাবে সংরক্ষণ করা হয়েছে",
      data: evaluation,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete teacher evaluation
// @route   DELETE /api/teacher-evaluations/:id
exports.deleteTeacherEvaluation = async (req, res) => {
  try {
    const evaluation = await TeacherEvaluation.findById(req.params.id);
    if (!evaluation) {
      return res.status(404).json({ success: false, message: "মূল্যায়ন পাওয়া যায়নি" });
    }

    if (!canAccessCampus(req.user, evaluation.campus)) {
      return res.status(403).json({
        success: false,
        message: "আপনার এই মূল্যায়ন মুছে ফেলার অনুমতি নেই",
      });
    }

    await evaluation.deleteOne();
    res.json({ success: true, message: "মূল্যায়ন সফলভাবে মুছে ফেলা হয়েছে" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
