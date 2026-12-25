const express = require("express");
const router = express.Router();
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const {
  getMeta,
  updateMetaSettings,
  listTeachersForEvaluation,
  getTeacherEvaluation,
  upsertTeacherEvaluation,
  deleteTeacherEvaluation,
} = require("../controllers/teacherEvaluationController");

const evaluationAccess = authorizeRoles(
  "admin",
  "head_teacher",
  "coordinator",
  "incharge"
);

router.use(protect);
router.use(evaluationAccess);

router.get("/meta", getMeta);
router.put("/settings", authorizeRoles("admin"), updateMetaSettings);
router.get("/teachers", listTeachersForEvaluation);
router.get("/:teacherId", getTeacherEvaluation);
router.post("/", upsertTeacherEvaluation);
router.delete("/:id", deleteTeacherEvaluation);

module.exports = router;
