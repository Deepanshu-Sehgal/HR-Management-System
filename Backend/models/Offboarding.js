const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["Access", "IT", "Documentation", "HR", "Finance", "Knowledge"],
      default: "HR",
    },
    assignedTo: { type: String, default: "" },
    dueDate: { type: Date },
    status: { type: String, enum: ["Pending", "Done"], default: "Pending" },
    completedAt: { type: Date },
    notes: { type: String, default: "" },
  },
  { _id: true }
);

const offboardingSchema = new mongoose.Schema(
  {
    employeeName: { type: String, required: true, trim: true },
    employeeEmail: { type: String, default: "", lowercase: true, trim: true },
    department: { type: String, default: "" },
    position: { type: String, default: "" },
    // The employee's final day — exit tasks are scheduled relative to this.
    lastWorkingDay: { type: Date, required: true },
    reason: {
      type: String,
      enum: ["Resignation", "Termination", "Retirement", "End of Contract", "Other"],
      default: "Resignation",
    },
    status: {
      type: String,
      enum: ["Not Started", "In Progress", "Completed"],
      default: "Not Started",
    },
    tasks: { type: [taskSchema], default: [] },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    createdBy: { type: String, default: "" },
    // Clearance-reminder dedupe: once a reminder is sent for a given last
    // working day, it is not re-sent until that date changes (see sweep).
    reminderSentFor: { type: Date, default: null },
    lastReminderSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Recompute progress + overall status from the task list.
offboardingSchema.methods.recomputeProgress = function () {
  const total = this.tasks.length;
  const done = this.tasks.filter((t) => t.status === "Done").length;
  this.progress = total === 0 ? 0 : Math.round((done / total) * 100);
  if (total === 0 || done === 0) this.status = "Not Started";
  else if (done === total) this.status = "Completed";
  else this.status = "In Progress";
  return this.progress;
};

// Default exit checklist generated for a departing employee. dueOffsetDays is
// relative to the last working day (negative = before, positive = after).
offboardingSchema.statics.defaultTasks = function (lastWorkingDay) {
  const base = lastWorkingDay ? new Date(lastWorkingDay) : new Date();
  const withOffset = (days) => {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    return d;
  };
  return [
    { title: "Acknowledge resignation & confirm last working day", category: "HR", dueDate: withOffset(-10) },
    { title: "Schedule & conduct exit interview", category: "HR", dueDate: withOffset(-5) },
    { title: "Knowledge transfer & handover documentation", category: "Knowledge", dueDate: withOffset(-2) },
    { title: "Collect laptop, access cards & company assets", category: "IT", dueDate: withOffset(0) },
    { title: "Revoke email, system & application access", category: "Access", dueDate: withOffset(0) },
    { title: "Disable building / door access", category: "Access", dueDate: withOffset(0) },
    { title: "Remove from payroll & benefits enrolment", category: "Finance", dueDate: withOffset(1) },
    { title: "Issue experience & relieving letter", category: "Documentation", dueDate: withOffset(2) },
    { title: "Process final settlement & clear dues", category: "Finance", dueDate: withOffset(3) },
  ];
};

const Offboarding = mongoose.model("Offboarding", offboardingSchema);
module.exports = Offboarding;
