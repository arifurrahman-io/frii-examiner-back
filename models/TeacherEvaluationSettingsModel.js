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
    inputType: { type: String, enum: ["scale", "text"], default: "scale" },
    dynamicDutyFilter: {
      type: String,
      enum: ["none", "question", "examiner", "scrutinizer"],
      default: "none",
    },
    ratingScale: { type: [RatingScaleItemSchema], default: undefined },
  },
  { _id: false }
);

const CategoryItemSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    titleBn: { type: String, required: true, trim: true },
    optional: { type: Boolean, default: false },
    ratingScale: { type: [RatingScaleItemSchema], default: undefined },
    criteria: { type: [CriterionItemSchema], default: [] },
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
