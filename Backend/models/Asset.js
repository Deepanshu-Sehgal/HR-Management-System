const mongoose = require("mongoose");

// Audit entry for asset lifecycle events (assign / return / retire).
const historySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["created", "assigned", "returned", "retired", "lost"],
      required: true,
    },
    at: { type: Date, default: Date.now },
    by: { type: String, default: "HR" },
    // Who the asset was assigned to / returned from, for assign/return events.
    employeeName: { type: String, default: "" },
    dueDate: { type: Date },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const assetSchema = new mongoose.Schema(
  {
    // Human-friendly reference, e.g. "AST-1001".
    assetTag: { type: String, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        "Laptop",
        "Desktop",
        "Phone",
        "Monitor",
        "Access Card",
        "SIM",
        "Peripheral",
        "Other",
      ],
      default: "Laptop",
    },
    serialNumber: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["Available", "Assigned", "Retired", "Lost"],
      default: "Available",
    },
    // Current assignment (cleared on return).
    assignedEmployee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    assignedTo: { type: String, default: "" },
    assignedEmail: { type: String, default: "", lowercase: true, trim: true },
    assignedDepartment: { type: String, default: "" },
    assignedAt: { type: Date },
    // Expected return date — drives the overdue-return reminder sweep.
    dueDate: { type: Date },
    returnedAt: { type: Date },
    notes: { type: String, default: "" },
    history: { type: [historySchema], default: [] },
    // Reminder dedupe: set to the due date a reminder was sent for, so the
    // sweep fires at most once per assignment (resets on reassignment).
    reminderSentFor: { type: Date, default: null },
    lastReminderSentAt: { type: Date, default: null },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

assetSchema.index({ status: 1, category: 1 });

const Asset = mongoose.model("Asset", assetSchema);
module.exports = Asset;
