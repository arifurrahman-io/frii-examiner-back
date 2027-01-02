const mongoose = require("mongoose");

const RatingScaleItemSchema = new mongoose.Schema(
  {
    value: { type: Number, required: true },
    label: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const CriterionItemSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    titleBn: { type: String, required: true, trim: true },
    inputType: {
      type: String,
      enum: ["scale", "text", "scale_with_text"],
      default: "scale",
    },
    commentLabelBn: { type: String, trim: true, default: "" },
    dynamicDutyFilter: {
      type: String,
      enum: ["none", "question", "examiner", "scrutinizer"],
      default: "none",
    },
    evaluationMode: {
      type: String,
      enum: ["scale", "text", "mixed"],
      default: "mixed",
    },
    ratingScale: { type: [RatingScaleItemSchema], default: undefined },
  },
  { _id: false }
);

const SubSectionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    titleBn: { type: String, required: true, trim: true },
    dynamicDutyFilter: {
      type: String,
      enum: ["none", "question", "examiner", "scrutinizer"],
      default: "none",
    },
    hasScriptCount: { type: Boolean, default: false },
    scriptCountLabelBn: { type: String, trim: true, default: "খাতার সংখ্যাঃ" },
    hasRemarks: { type: Boolean, default: false },
    remarksLabelBn: {
      type: String,
      trim: true,
      default: "এ ছাড়াও বিশেষ কোনো মন্তব্যঃ",
    },
    ratingScale: { type: [RatingScaleItemSchema], default: undefined },
    criteria: { type: [CriterionItemSchema], default: [] },
  },
  { _id: false }
);

const CategoryItemSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    titleBn: { type: String, required: true, trim: true },
    isEnabled: { type: Boolean, default: true },
    optional: { type: Boolean, default: false },
    evaluationMode: {
      type: String,
      enum: ["scale", "text", "mixed"],
      default: "mixed",
    },
    ratingScale: { type: [RatingScaleItemSchema], default: undefined },
    criteria: { type: [CriterionItemSchema], default: [] },
    subSections: { type: [SubSectionSchema], default: undefined },
  },
  { _id: false }
);

const TeacherEvaluationSettingsSchema = new mongoose.Schema(
  {
    configKey: {
      type: String,
      default: "default",
      unique: true,
    },
    activeYear: {
      type: Number,
      default: () => new Date().getFullYear(),
    },
    activeTerm: {
      type: String,
      enum: ["Half-Yearly", "Test", "Annual"],
      default: "Annual",
    },
    ratingScale: {
      type: [RatingScaleItemSchema],
      default: [],
    },
    categories: {
      type: [CategoryItemSchema],
      default: [],
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "TeacherEvaluationSettings",
  TeacherEvaluationSettingsSchema
);
