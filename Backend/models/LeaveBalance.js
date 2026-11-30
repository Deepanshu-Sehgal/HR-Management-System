const mongoose = require("mongoose");

// One leave-type bucket within an employee's balance (e.g. Casual, Sick,
// Earned). `balance` is the current number of days available; `monthlyAccrual`
// is added each month by the accrual sweep, capped at `maxCap`.
const bucketSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ["Casual", "Sick", "Earned", "Unpaid"],
    },
    balance: { type: Number, default: 0, min: 0 },
    monthlyAccrual: { type: Number, default: 0, min: 0 },
    maxCap: { type: Number, default: 0, min: 0 },
  },
  { _id: true }
);

// A single movement on the balance — accrual, manual adjustment, or deduction —
// kept as an audit trail.
const ledgerSchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    type: { type: String, default: "" }, // leave type affected
    kind: {
      type: String,
      enum: ["accrual", "adjustment", "deduction"],
      default: "adjustment",
    },
    delta: { type: Number, default: 0 },
    balanceAfter: { type: Number, default: 0 },
    note: { type: String, default: "" },
  },
  { _id: true }
);

const leaveBalanceSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    employeeName: { type: String, required: true, trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    department: { type: String, default: "" },
    buckets: { type: [bucketSchema], default: [] },
    // "YYYY-MM" of the last month accrual was applied — makes the monthly
    // accrual idempotent no matter how often the sweep runs.
    lastAccrualKey: { type: String, default: "" },
    ledger: { type: [ledgerSchema], default: [] },
  },
  { timestamps: true }
);

leaveBalanceSchema.index({ employee: 1 }, { unique: true, sparse: true });
leaveBalanceSchema.index({ employeeName: 1 });

// Sensible starting leave policy used when a balance is first created.
leaveBalanceSchema.statics.defaultBuckets = function () {
  return [
    { type: "Casual", balance: 0, monthlyAccrual: 1.5, maxCap: 24 },
    { type: "Sick", balance: 0, monthlyAccrual: 1, maxCap: 12 },
    { type: "Earned", balance: 0, monthlyAccrual: 1.5, maxCap: 45 },
  ];
};

// Current month key, e.g. "2026-11".
leaveBalanceSchema.statics.monthKey = function (d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const LeaveBalance = mongoose.model("LeaveBalance", leaveBalanceSchema);
module.exports = LeaveBalance;
