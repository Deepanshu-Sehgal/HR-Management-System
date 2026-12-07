const mongoose = require("mongoose");

// One per (policy, employee): tracks whether that employee has acknowledged
// a published policy, so "who hasn't acknowledged" is known from fan-out time.
const policyAckSchema = new mongoose.Schema(
  {
    policy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PolicyDoc",
      required: true,
    },
    policyTitle: { type: String, default: "" },
    policyVersion: { type: String, default: "" },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    employeeId: { type: String, default: "", trim: true },
    employeeName: { type: String, required: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    department: { type: String, default: "" },
    status: {
      type: String,
      enum: ["Pending", "Acknowledged"],
      default: "Pending",
    },
    assignedAt: { type: Date, default: Date.now },
    dueDate: { type: Date },
    acknowledgedAt: { type: Date },
    comments: { type: String, default: "" },
    // Reminder cadence (copied from the policy) + nudge bookkeeping.
    reminderEveryDays: { type: Number, default: 3 },
    lastRemindedAt: { type: Date },
    reminderCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// One acknowledgement row per employee per policy.
policyAckSchema.index({ policy: 1, employeeId: 1 }, { unique: true });
policyAckSchema.index({ status: 1 });

const PolicyAck = mongoose.model("PolicyAck", policyAckSchema);
module.exports = PolicyAck;
