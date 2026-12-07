const mongoose = require("mongoose");

// Audit entry for a training's lifecycle.
const historySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["assigned", "started", "completed", "renewed", "expired"],
      required: true,
    },
    at: { type: Date, default: Date.now },
    by: { type: String, default: "HR" },
    note: { type: String, default: "" },
    dueDate: { type: Date },
  },
  { _id: false }
);

const trainingSchema = new mongoose.Schema(
  {
    // Link + denormalized identity for the assigned employee.
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    employeeId: { type: String, default: "", trim: true },
    employeeName: { type: String, required: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    department: { type: String, default: "" },
    courseName: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        "Compliance",
        "Safety",
        "Security",
        "HR Policy",
        "Technical",
        "Onboarding",
        "Other",
      ],
      default: "Compliance",
    },
    assignedAt: { type: Date, default: Date.now },
    dueDate: { type: Date },
    status: {
      type: String,
      enum: ["Assigned", "In Progress", "Completed", "Expired"],
      default: "Assigned",
    },
    completedAt: { type: Date },
    score: { type: Number },
    certificateId: { type: String, default: "" },
    // Renewal cadence in months; 0 = one-off (never expires).
    renewalMonths: { type: Number, default: 0, min: 0 },
    // For completed, renewable certs: when the certification lapses.
    expiresAt: { type: Date },
    reminderLeadDays: { type: Number, default: 7, min: 0 },
    // Reminder dedupe: the date (due or expiry) a reminder was last sent for.
    reminderSentFor: { type: Date, default: null },
    lastReminderSentAt: { type: Date, default: null },
    history: { type: [historySchema], default: [] },
    notes: { type: String, default: "" },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

trainingSchema.index({ status: 1, category: 1 });
trainingSchema.index({ employeeId: 1, courseName: 1 });

// Add a whole number of months to a date (clamps day overflow naturally).
trainingSchema.statics.addMonths = function (date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + (Number(months) || 0));
  return d;
};

const Training = mongoose.model("Training", trainingSchema);
module.exports = Training;
