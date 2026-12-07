const mongoose = require("mongoose");

const attendanceAlertSchema = new mongoose.Schema(
  {
    // Link + denormalized identity for the flagged employee.
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    employeeId: { type: String, default: "", trim: true },
    employeeName: { type: String, required: true, trim: true },
    department: { type: String, default: "" },
    email: { type: String, default: "", lowercase: true, trim: true },
    type: {
      type: String,
      enum: ["consecutive-absence", "chronic-lateness", "low-attendance"],
      required: true,
    },
    severity: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    // Human-readable description of what was detected.
    message: { type: String, default: "" },
    // The headline number behind the alert (streak length, late count, or %).
    metric: { type: Number, default: 0 },
    // Dedup window — "YYYY-MM". One open alert per employee+type per month.
    periodKey: { type: String, required: true },
    status: {
      type: String,
      enum: ["Open", "Acknowledged", "Resolved"],
      default: "Open",
    },
    notified: { type: Boolean, default: false },
    notifiedAt: { type: Date },
    firstDetectedAt: { type: Date, default: Date.now },
    lastDetectedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// One alert per employee + type + month (idempotent detection).
attendanceAlertSchema.index(
  { employeeId: 1, type: 1, periodKey: 1 },
  { unique: true }
);
attendanceAlertSchema.index({ status: 1, type: 1 });

const AttendanceAlert = mongoose.model("AttendanceAlert", attendanceAlertSchema);
module.exports = AttendanceAlert;
