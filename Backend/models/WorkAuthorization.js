const mongoose = require("mongoose");

// Audit entry for a work-authorization document's lifecycle.
const historySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["created", "renewed", "expired", "cancelled"],
      required: true,
    },
    at: { type: Date, default: Date.now },
    by: { type: String, default: "HR" },
    note: { type: String, default: "" },
    expiryDate: { type: Date },
  },
  { _id: false }
);

const workAuthorizationSchema = new mongoose.Schema(
  {
    // Link + denormalized identity for the employee the document belongs to.
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    employeeId: { type: String, default: "", trim: true },
    employeeName: { type: String, required: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    department: { type: String, default: "" },
    docType: {
      type: String,
      enum: [
        "Employment Contract",
        "Visa",
        "Work Permit",
        "Residence Permit",
        "ID/Passport",
        "Other",
      ],
      default: "Employment Contract",
    },
    // Document / permit reference number.
    reference: { type: String, default: "", trim: true },
    // Issuing authority or country.
    issuer: { type: String, default: "", trim: true },
    issueDate: { type: Date },
    expiryDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["Active", "Expired", "Renewed", "Cancelled"],
      default: "Active",
    },
    reminderLeadDays: { type: Number, default: 30, min: 0 },
    // Reminder dedupe: the expiry date a reminder was last sent for.
    reminderSentFor: { type: Date, default: null },
    lastReminderSentAt: { type: Date, default: null },
    history: { type: [historySchema], default: [] },
    notes: { type: String, default: "" },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

workAuthorizationSchema.index({ status: 1, docType: 1 });
workAuthorizationSchema.index({ expiryDate: 1 });

const WorkAuthorization = mongoose.model(
  "WorkAuthorization",
  workAuthorizationSchema
);
module.exports = WorkAuthorization;
