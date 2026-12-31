const Teacher = require("../models/TeacherModel");
const TeacherEvaluation = require("../models/TeacherEvaluationModel");
const TeacherEvaluationSettings = require("../models/TeacherEvaluationSettingsModel");
const ResponsibilityAssignment = require("../models/ResponsibilityAssignmentModel");
const { getUserCampusIds, SCHOOL_WIDE_ROLES } = require("../utils/incrementAccess");

const VALID_EVALUATION_TERMS = ["Half-Yearly", "Test", "Annual"];

const normalizeEvaluationTerm = (rawTerm) => {
  if (VALID_EVALUATION_TERMS.includes(rawTerm)) return rawTerm;
  return "Annual";
};

const QUESTION_DUTY_BY_TERM = {
  "Half-Yearly": ["Q-HY", "Q-Pre-Test"],
  Test: ["Q-Test"],
  Annual: ["Q-Annual"],
  ALL: ["Q-HY", "Q-Pre-Test", "Q-Test", "Q-Annual"],
};

const EXAMINER_DUTY_BY_TERM = {
  "Half-Yearly": ["E-HY", "E-Pre-Test"],
  Test: ["E-Test"],
  Annual: ["E-Annual"],
  ALL: ["E-HY", "E-Pre-Test", "E-Test", "E-Annual"],
};

const SCRUTINIZER_DUTY_BY_TERM = {
  "Half-Yearly": ["S-HY", "S-Pre-Test"],
  Test: ["S-Test"],
  Annual: ["S-Annual"],
  ALL: ["S-HY", "S-Pre-Test", "S-Test", "S-Annual"],
};

const RATING_SCALE = [
  { value: 5, label: "Excellent" },
  { value: 4, label: "Very Good / Self-Motivated" },
  { value: 3, label: "Good / Satisfactory" },
  { value: 2, label: "Fair / OK / Average" },
  { value: 1, label: "Below Average / Not Satisfactory" },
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

    if (changed) {
      await TeacherEvaluationSettings.updateOne(
        { configKey: "default" },
        { $set: { categories: nextCategories } }
      );
      settings.categories = nextCategories;
    }
  }

  return {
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
    .filter((s) => Number.isFinite(s.value) && s.value > 0 && s.label);
};

const resolveRatingScale = (globalScale, category, criterion) => {
  if (criterion && Array.isArray(criterion.ratingScale) && criterion.ratingScale.length > 0) {
    return criterion.ratingScale;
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
    const { ratingScale, categories } = req.body;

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
        if (catScale.length > 0) catObj.ratingScale = catScale;
        return catObj;
      })
      .filter((cat) => cat.key && cat.titleBn && cat.criteria.length > 0);

    if (sanitizedScale.length === 0 || sanitizedCategories.length === 0) {
      return res.status(400).json({
        success: false,
        message: "সঠিক মানদণ্ড ও মূল্যায়ন বিষয় প্রদান করুন",
      });
    }

    const updated = await TeacherEvaluationSettings.findOneAndUpdate(
      { configKey: "default" },
      {
        configKey: "default",
        ratingScale: sanitizedScale,
        categories: sanitizedCategories,
        updatedBy: req.user._id,
      },
      { new: true, upsert: true, runValidators: true }
    );

    res.json({
      success: true,
      message: "মূল্যায়ন বিষয় ও মানদণ্ড সফলভাবে আপডেট করা হয়েছে",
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
    const year = Number(req.query.year) || new Date().getFullYear();
    const term = normalizeEvaluationTerm(req.query.term);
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
    const year = Number(req.query.year) || new Date().getFullYear();
    const term = normalizeEvaluationTerm(req.query.term);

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

    const critMap = new Map((cat.criteria || []).map((cr) => [cr.key, cr]));
    const catTotal = catRatings.reduce(
      (sum, r) => (r.inputType === "text" ? sum : sum + Number(r.rating || 0)),
      0
    );
    const catMax = catRatings.reduce((sum, r) => {
      if (r.inputType === "text") return sum;
      const crit = critMap.get(r.criterionKey);
      const scale = resolveRatingScale(config.ratingScale, cat, crit);
      const maxVal = scale.length > 0 ? Math.max(...scale.map((s) => Number(s.value) || 0), 1) : 5;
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

    if (!teacherId || !year) {
      return res.status(400).json({
        success: false,
        message: "শিক্ষক এবং বছর নির্বাচন করা আবশ্যক",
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

    const validTerm = normalizeEvaluationTerm(term);
    const config = await getEvaluationConfig();
    const scaleMap = new Map(config.ratingScale.map((s) => [s.value, s.label]));

    const existingDoc = await TeacherEvaluation.findOne({
      teacher: teacherId,
      year: Number(year),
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
          { teacher: teacherId, year: Number(year), term: validTerm },
          {
            teacher: teacherId,
            campus: teacher.campus,
            year: Number(year),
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
        year,
        validTerm
      );
      const teacherExamDuties = examDutyMap.get(String(teacherId));
      const applicableCriteria = (targetCategory.criteria || []).filter((cr) =>
        isCriterionApplicableToTeacher(cr, teacherExamDuties)
      );

      if (applicableCriteria.length === 0) {
        return res.status(400).json({
          success: false,
          message:
            "নির্বাচিত বছর ও টার্মে এই শিক্ষকের জন্য উক্ত বিভাগে কোনো প্রযোজ্য পরীক্ষা সংক্রান্ত দায়িত্ব নেই",
        });
      }

      const critMap = new Map(applicableCriteria.map((cr) => [cr.key, cr]));
      const expectedKeys = new Set(critMap.keys());
      const newCategoryRatings = [];
      const seenKeys = new Set();

      if (Array.isArray(ratings)) {
        for (const item of ratings) {
          if (!expectedKeys.has(item.criterionKey) || seenKeys.has(item.criterionKey)) {
            continue;
          }
          const crit = critMap.get(item.criterionKey);
          const effectiveType =
            targetCategory.evaluationMode === "scale"
              ? "scale"
              : targetCategory.evaluationMode === "text"
              ? "text"
              : crit?.inputType || "scale";

          if (effectiveType === "text") {
            const txt = String(item.textValue || "").trim();
            if (!txt) continue;
            seenKeys.add(item.criterionKey);
            newCategoryRatings.push({
              criterionKey: item.criterionKey,
              categoryKey: targetCategory.key,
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
            crit
          );
          const critScaleMap = new Map(effectiveScale.map((s) => [s.value, s.label]));
          const val = Number(item.rating);
          if (!critScaleMap.has(val)) continue;

          if (effectiveType === "scale_with_text") {
            const txt = String(item.textValue || "").trim();
            if (!txt) continue;
            seenKeys.add(item.criterionKey);
            newCategoryRatings.push({
              criterionKey: item.criterionKey,
              categoryKey: targetCategory.key,
              inputType: "scale_with_text",
              rating: val,
              ratingLabel: critScaleMap.get(val),
              textValue: txt,
            });
            continue;
          }

          seenKeys.add(item.criterionKey);
          newCategoryRatings.push({
            criterionKey: item.criterionKey,
            categoryKey: targetCategory.key,
            inputType: "scale",
            rating: val,
            ratingLabel: critScaleMap.get(val),
            textValue: "",
          });
        }
      }

      if (newCategoryRatings.length < expectedKeys.size) {
        return res.status(400).json({
          success: false,
          message: `অনুগ্রহ করে "${targetCategory.titleBn}" বিভাগের সকল বিষয়ের মানদণ্ড নির্বাচন করুন`,
        });
      }

      const mergedRatings = [...otherRatings, ...newCategoryRatings];
      const cleanRemarks = typeof remarks === "string" ? remarks.trim() : "";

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
        { teacher: teacherId, year: Number(year), term: validTerm },
        {
          teacher: teacherId,
          campus: teacher.campus,
          year: Number(year),
          term: validTerm,
          isClassTeacher: nextIsClassTeacher,
          ratings: mergedRatings,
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
        message: `"${targetCategory.titleBn}" সফলভাবে সংরক্ষণ করা হয়েছে`,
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
      { teacher: teacherId, year: Number(year), term: validTerm },
      {
        teacher: teacherId,
        campus: teacher.campus,
        year: Number(year),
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
