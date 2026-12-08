const mongoose = require("mongoose");

// One per (cycle, employee): the individual review to be completed for that
// employee in a given cycle. Created when the cycle is launched, so "who still
// owes a review" is known from fan-out time.
const reviewTaskSchema = new mongoose.Schema(
  {
    cycle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ReviewCycle",
      required: true,
    },
    cycleName: { type: String, default: "" },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    employeeId: { type: String, default: "", trim: true },
    employeeName: { type: String, required: true, trim: true },
    department: { type: String, default: "" },
    // Who should complete the review. Defaults to HR/self-assignable; the
    // reminder targets reviewerEmail first, then the employee's email, then HR.
    reviewerName: { type: String, default: "" },
    reviewerEmail: { type: String, default: "", lowercase: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    status: {
      type: String,
      enum: ["Pending", "In Progress", "Submitted", "Completed"],
      default: "Pending",
    },
    dueDate: { type: Date },
    rating: { type: Number, min: 0, max: 5 },
    summary: { type: String, default: "" },
    submittedAt: { type: Date },
    completedAt: { type: Date },
    // Reminder cadence (copied from the cycle) + nudge bookkeeping.
    reminderEveryDays: { type: Number, default: 5 },
    lastRemindedAt: { type: Date },
    reminderCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// One review row per employee per cycle.
reviewTaskSchema.index({ cycle: 1, employeeId: 1 }, { unique: true });
reviewTaskSchema.index({ status: 1 });

const ReviewTask = mongoose.model("ReviewTask", reviewTaskSchema);
module.exports = ReviewTask;
