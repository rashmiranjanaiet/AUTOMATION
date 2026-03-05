const { Schema, model } = require("mongoose");

const activitySessionSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    domain: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    url: {
      type: String,
      trim: true,
    },
    title: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      enum: ["distraction", "productive"],
      required: true,
      index: true,
    },
    startTime: {
      type: Date,
      required: true,
      index: true,
    },
    endTime: {
      type: Date,
      default: null,
      index: true,
    },
    durationSeconds: {
      type: Number,
      min: 0,
      default: 0,
    },
    source: {
      type: String,
      enum: ["extension", "manual", "api"],
      default: "extension",
    },
  },
  {
    timestamps: true,
  }
);

activitySessionSchema.pre("validate", function updateDuration(next) {
  if (this.endTime && this.startTime) {
    const diffMs = this.endTime.getTime() - this.startTime.getTime();
    if (diffMs < 0) {
      return next(new Error("endTime cannot be before startTime"));
    }

    this.durationSeconds = Math.round(diffMs / 1000);
  }

  return next();
});

activitySessionSchema.index({ userId: 1, startTime: -1 });
activitySessionSchema.index({ userId: 1, category: 1, startTime: -1 });

module.exports = model("ActivitySession", activitySessionSchema);
