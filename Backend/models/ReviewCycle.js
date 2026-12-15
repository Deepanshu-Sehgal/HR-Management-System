const mongoose = require("mongoose");

// A performance-review cycle. Launching it fans out one ReviewTask per
// targeted employee. Self-contained automation layer, separate from the
// existing manual performance-review module.
const reviewCycleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    period: { type: String, default: "", trim: true },
    type: {
      type: String,
      enum: ["Quarterly", "Half-Yearly", "Annual", "Probation", "Ad-hoc"],
      default: "Quarterly",
    },
    audience: { type: String, enum: ["All", "Department"], default: "All" },
    department: { type: String, default: "" },
    status: {
      type: String,
      enum: ["Draft", "Active", "Closed"],
      default: "Draft",
    },
    startDate: { type: Date },
    // When the reviews in this cycle are due.
    dueDate: { type: Date },
    launchedAt: { type: Date },
    closedAt: { type: Date },
    // How often to re-nudge an incomplete review.
    reminderEveryDays: { type: Number, default: 5, min: 1 },
    createdBy: { type: String, default: "HR" },
  },
  { timestamps: true }
);

reviewCycleSchema.index({ status: 1 });

const ReviewCycle = mongoose.model("ReviewCycle", reviewCycleSchema);
module.exports = ReviewCycle;
