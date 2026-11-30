const LeaveBalance = require("../models/LeaveBalance");
const Employee = require("../models/Employee");
const logger = require("../utils/logger");

// Round to one decimal to avoid floating-point noise from fractional accruals.
const round1 = (n) => Math.round(n * 10) / 10;

// Apply one month of accrual to a balance document (mutates in place). Returns
// true if anything changed. Idempotent per month via lastAccrualKey.
function applyAccrual(doc, monthKey) {
  if (doc.lastAccrualKey === monthKey) return false;
  let changed = false;
  for (const b of doc.buckets) {
    if (!b.monthlyAccrual) continue;
    const cap = b.maxCap || Infinity;
    if (b.balance >= cap) continue;
    const next = round1(Math.min(b.balance + b.monthlyAccrual, cap));
    const delta = round1(next - b.balance);
    if (delta <= 0) continue;
    b.balance = next;
    doc.ledger.push({
      type: b.type,
      kind: "accrual",
      delta,
      balanceAfter: next,
      note: `Monthly accrual ${monthKey}`,
    });
    changed = true;
  }
  doc.lastAccrualKey = monthKey;
  return changed;
}

// GET /api/leave-balances
exports.getBalances = async (req, res) => {
  try {
    const filter = {};
    if (req.query.department) filter.department = req.query.department;
    const balances = await LeaveBalance.find(filter).sort({ employeeName: 1 });
    res.status(200).json(balances);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/leave-balances/stats
exports.getStats = async (req, res) => {
  try {
    const all = await LeaveBalance.find();
    const monthKey = LeaveBalance.monthKey();
    const stats = {
      employees: all.length,
      accruedThisMonth: all.filter((b) => b.lastAccrualKey === monthKey).length,
      pendingAccrual: all.filter((b) => b.lastAccrualKey !== monthKey).length,
      totalsByType: {},
    };
    all.forEach((b) => {
      b.buckets.forEach((bk) => {
        stats.totalsByType[bk.type] =
          round1((stats.totalsByType[bk.type] || 0) + bk.balance);
      });
    });
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/leave-balances
// Create/initialize a balance for one employee. Body: { employeeName, email,
// department, employee?, buckets? }
exports.createBalance = async (req, res) => {
  try {
    const { employeeName, email, department, employee, buckets } = req.body;
    if (!employeeName) {
      return res.status(400).json({ message: "employeeName is required" });
    }
    const exists = await LeaveBalance.findOne(
      employee ? { employee } : { employeeName }
    );
    if (exists) {
      return res
        .status(409)
        .json({ message: "A leave balance already exists for this employee" });
    }
    const balance = new LeaveBalance({
      employee: employee || null,
      employeeName,
      email: email || "",
      department: department || "",
      buckets: buckets && buckets.length ? buckets : LeaveBalance.defaultBuckets(),
    });
    await balance.save();
    res.status(201).json({ message: "Leave balance created", balance });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/leave-balances/init-all
// Create default balances for every Employee that doesn't have one yet.
exports.initAllEmployees = async (req, res) => {
  try {
    const employees = await Employee.find({}, "employeeName email department");
    const existing = await LeaveBalance.find({}, "employee employeeName");
    const haveByEmp = new Set(
      existing.map((b) => (b.employee ? String(b.employee) : null)).filter(Boolean)
    );
    const haveByName = new Set(existing.map((b) => b.employeeName));

    const toCreate = employees.filter(
      (e) => !haveByEmp.has(String(e._id)) && !haveByName.has(e.employeeName)
    );
    const docs = toCreate.map((e) => ({
      employee: e._id,
      employeeName: e.employeeName,
      email: e.email || "",
      department: e.department || "",
      buckets: LeaveBalance.defaultBuckets(),
    }));
    if (docs.length) await LeaveBalance.insertMany(docs);

    res.status(200).json({
      message: `Initialized ${docs.length} leave balance(s)`,
      created: docs.length,
      skipped: employees.length - docs.length,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/leave-balances/:id/adjust
// Manually add/subtract days. Body: { type, delta, kind?, note? }
exports.adjustBalance = async (req, res) => {
  try {
    const { type, delta, kind, note } = req.body;
    const amount = Number(delta);
    if (!type || isNaN(amount) || amount === 0) {
      return res
        .status(400)
        .json({ message: "type and a non-zero numeric delta are required" });
    }
    const balance = await LeaveBalance.findById(req.params.id);
    if (!balance) return res.status(404).json({ message: "Balance not found" });

    const bucket = balance.buckets.find((b) => b.type === type);
    if (!bucket) {
      return res
        .status(400)
        .json({ message: `No "${type}" bucket on this balance` });
    }
    const next = round1(bucket.balance + amount);
    if (next < 0) {
      return res
        .status(400)
        .json({ message: "Adjustment would drop the balance below zero" });
    }
    bucket.balance = next;
    balance.ledger.push({
      type,
      kind: kind === "deduction" || amount < 0 ? "deduction" : "adjustment",
      delta: round1(amount),
      balanceAfter: next,
      note: note || "",
    });
    await balance.save();
    res.status(200).json({ message: "Balance adjusted", balance });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/leave-balances/:id
exports.deleteBalance = async (req, res) => {
  try {
    const balance = await LeaveBalance.findByIdAndDelete(req.params.id);
    if (!balance) return res.status(404).json({ message: "Balance not found" });
    res.status(200).json({ message: "Balance deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Core automation: accrue one month of leave for every employee that hasn't
// been accrued this month. Safe to run on an interval (idempotent per month).
exports.runMonthlyAccrual = async () => {
  const monthKey = LeaveBalance.monthKey();
  const balances = await LeaveBalance.find({ lastAccrualKey: { $ne: monthKey } });
  let accrued = 0;
  for (const doc of balances) {
    if (applyAccrual(doc, monthKey)) {
      await doc.save();
      accrued += 1;
    } else {
      // Nothing to add (all buckets capped) but still mark the month done.
      doc.lastAccrualKey = monthKey;
      await doc.save();
    }
  }
  if (balances.length) {
    logger.info(
      `Leave accrual (${monthKey}): ${accrued} employee(s) accrued, ${balances.length} processed`
    );
  }
  return { monthKey, accrued, processed: balances.length };
};

// POST /api/leave-balances/run-accrual — manual trigger for the sweep above.
exports.runAccrual = async (req, res) => {
  try {
    const result = await exports.runMonthlyAccrual();
    res.status(200).json({ message: "Leave accrual complete", ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
