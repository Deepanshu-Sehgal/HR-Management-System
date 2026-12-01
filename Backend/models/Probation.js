const mongoose = require("mongoose");

// Audit entry for probation decisions (confirm / extend / terminate).
const historySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["created", "extended", "confirmed", "terminated"],
      required: true,
    },
    at: { type: Date, default: Date.now },
    by: { type: String, default: "HR" },
    note: { type: String, default: "" },
    // For extensions: how many days were added and the resulting end date.
    addedDays: { type: Number, default: 0 },
    endDate: { type: Date },
  },
  { _id: false }
);

const probationSchema = new mongoose.Schema(
  {
    // Optional link back to the Employee record this probation tracks.
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    employeeName: { type: String, required: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    department: { type: String, default: "" },
    position: { type: String, default: "" },
    joiningDate: { type: Date, required: true },
    probationDays: { type: Number, default: 90, min: 1 },
    // Derived = joiningDate + probationDays. Stored for easy sort/query.
    endDate: { type: Date, required: true },
    // How many days before the end date HR should be reminded.
    reminderLeadDays: { type: Number, default: 7, min: 0 },
    status: {
      type: String,
      enum: ["Active", "Confirmed", "Extended", "Terminated"],
      default: "Active",
    },
    decidedAt: { type: Date },
    decisionNote: { type: String, default: "" },
    history: { type: [historySchema], default: [] },
    // Reminder dedupe: set to the end date a reminder was sent for, so the
    // sweep fires at most once per probation cycle (resets when extended).
    reminderSentFor: { type: Date, default: null },
    lastReminderSentAt: { type: Date, default: null },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

probationSchema.index({ employee: 1 }, { unique: true, sparse: true });

// Compute an end date from a joining date + a probation length in days.
probationSchema.statics.computeEndDate = function (joiningDate, probationDays) {
  const d = new Date(joiningDate);
  d.setDate(d.getDate() + (Number(probationDays) || 90));
  return d;
};

// Recompute endDate from the current joiningDate + probationDays (mutates).
probationSchema.methods.recomputeEndDate = function () {
  this.endDate = this.constructor.computeEndDate(this.joiningDate, this.probationDays);
  return this.endDate;
};

const Probation = mongoose.model("Probation", probationSchema);
module.exports = Probation;
