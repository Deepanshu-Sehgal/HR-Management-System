const mongoose = require("mongoose");

// A publishable HR policy/handbook that employees must acknowledge. Kept
// separate from the older auth-gated `Policy` model so this automation
// module (fan-out + reminders) is fully self-contained.
const policyDocSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, default: "General", trim: true },
    version: { type: String, default: "1.0", trim: true },
    summary: { type: String, default: "" },
    content: { type: String, default: "" },
    // Who must acknowledge: everyone, or one department.
    audience: { type: String, enum: ["All", "Department"], default: "All" },
    department: { type: String, default: "" },
    status: {
      type: String,
      enum: ["Draft", "Published", "Archived"],
      default: "Draft",
    },
    publishedAt: { type: Date },
    // Days after publish by which employees should acknowledge.
    dueInDays: { type: Number, default: 14, min: 0 },
    // How often to re-nudge an employee who hasn't acknowledged.
    reminderEveryDays: { type: Number, default: 3, min: 1 },
    createdBy: { type: String, default: "HR" },
  },
  { timestamps: true }
);

policyDocSchema.index({ status: 1, category: 1 });

const PolicyDoc = mongoose.model("PolicyDoc", policyDocSchema);
module.exports = PolicyDoc;
