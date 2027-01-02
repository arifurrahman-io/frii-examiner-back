const mongoose = require("mongoose");

const RatingItemSchema = new mongoose.Schema(
  {
    criterionKey: { type: String, required: true },
    categoryKey: { type: String, required: true },
    subSectionKey: { type: String, default: "" },
    assignmentId: { type: String, default: "" },
    dutyLabel: { type: String, default: "" },
    inputType: {
      type: String,
      enum: ["scale", "text", "scale_with_text"],
      default: "scale",
    },
    rating: { type: Number, default: null },
    ratingLabel: { type: String, default: "" },
    textValue: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const SubSectionResponseSchema = new mongoose.Schema(
  {
    categoryKey: { type: String, required: true },
    subSectionKey: { type: String, required: true },
    assignmentId: { type: String, default: "" },
    dutyLabel: { type: String, default: "" },
    scriptCount: { type: Number, default: null },
    remarks: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const CategoryEvaluationSummarySchema = new mongoose.Schema(
  {
    categoryKey: { type: String, required: true },
    totalScore: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    remarks: { type: String, trim: true, default: "" },
    evaluator: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    evaluatorRole: { type: String },
    evaluatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const TeacherEvaluationSchema = new mongoose.Schema(
  {
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: true,
      index: true,
    },
    campus: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      required: true,
      index: true,
    },
    year: {
      type: Number,
      required: true,
      index: true,
    },
    term: {
      type: String,
      enum: ["Half-Yearly", "Test", "Annual"],
      default: "Annual",
      index: true,
    },
    isClassTeacher: {
      type: Boolean,
      default: false,
    },
    ratings: {
      type: [RatingItemSchema],
      default: [],
    },
    categoryEvaluations: {
      type: [CategoryEvaluationSummarySchema],
      default: [],
    },
    subSectionResponses: {
      type: [SubSectionResponseSchema],
      default: [],
    },
    totalScore: {
      type: Number,
      default: 0,
    },
    maxScore: {
      type: Number,
      default: 0,
    },
    percentage: {
      type: Number,
      default: 0,
    },
    remarks: {
      type: String,
      trim: true,
      default: "",
    },
    evaluator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    evaluatorRole: {
      type: String,
      enum: ["admin", "head_teacher", "coordinator", "incharge"],
      required: true,
    },
    evaluatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

TeacherEvaluationSchema.index(
  { teacher: 1, year: 1, term: 1 },
  { unique: true }
);

module.exports = mongoose.model("TeacherEvaluation", TeacherEvaluationSchema);
