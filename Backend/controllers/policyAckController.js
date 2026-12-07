const PolicyDoc = require("../models/PolicyDoc");
const PolicyAck = require("../models/PolicyAck");
const Employee = require("../models/Employee");
const { sendEmail } = require("../utils/email");
const logger = require("../utils/logger");

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + (Number(days) || 0));
  return d;
};

// GET /api/policy-ack/policies
exports.getPolicies = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;
    const policies = await PolicyDoc.find(filter).sort({ createdAt: -1 });

    // Attach ack progress per policy.
    const counts = await PolicyAck.aggregate([
      {
        $group: {
          _id: "$policy",
          total: { $sum: 1 },
          acknowledged: {
            $sum: { $cond: [{ $eq: ["$status", "Acknowledged"] }, 1, 0] },
          },
        },
      },
    ]);
    const byId = new Map(counts.map((c) => [String(c._id), c]));
    const withProgress = policies.map((p) => {
      const c = byId.get(String(p._id)) || { total: 0, acknowledged: 0 };
      return { ...p.toObject(), total: c.total, acknowledged: c.acknowledged };
    });
    res.status(200).json(withProgress);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/policy-ack/stats
exports.getStats = async (req, res) => {
  try {
    const today = startOfToday();
    const [policies, published, acks] = await Promise.all([
      PolicyDoc.countDocuments(),
      PolicyDoc.countDocuments({ status: "Published" }),
      PolicyAck.find({}, "status dueDate"),
    ]);
    const pending = acks.filter((a) => a.status === "Pending");
    const stats = {
      policies,
      published,
      assignments: acks.length,
      acknowledged: acks.filter((a) => a.status === "Acknowledged").length,
      pending: pending.length,
      overdue: pending.filter((a) => a.dueDate && new Date(a.dueDate) < today).length,
    };
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/policy-ack/policies — create a policy (Draft unless publishNow).
exports.createPolicy = async (req, res) => {
  try {
    const {
      title,
      category,
      version,
      summary,
      content,
      audience,
      department,
      dueInDays,
      reminderEveryDays,
      publishNow,
      createdBy,
    } = req.body;
    if (!title) return res.status(400).json({ message: "title is required" });

    const policy = new PolicyDoc({
      title,
      category: category || "General",
      version: version || "1.0",
      summary: summary || "",
      content: content || "",
      audience: audience === "Department" ? "Department" : "All",
      department: audience === "Department" ? department || "" : "",
      dueInDays: dueInDays === undefined ? 14 : Number(dueInDays),
      reminderEveryDays:
        reminderEveryDays === undefined ? 3 : Number(reminderEveryDays),
      createdBy: createdBy || "HR",
    });
    await policy.save();

    let fannedOut = 0;
    if (publishNow) fannedOut = await publishAndFanOut(policy);

    res.status(201).json({
      message: publishNow ? "Policy published" : "Policy created",
      policy,
      assigned: fannedOut,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Shared: mark a policy Published and create Pending acks for its audience.
// Idempotent — employees who already have an ack for the policy are skipped.
async function publishAndFanOut(policy) {
  policy.status = "Published";
  if (!policy.publishedAt) policy.publishedAt = new Date();
  await policy.save();

  const empFilter = {};
  if (policy.audience === "Department" && policy.department) {
    empFilter.department = policy.department;
  }
  const employees = await Employee.find(
    empFilter,
    "employeeId employeeName email department"
  );
  const existing = await PolicyAck.find({ policy: policy._id }, "employeeId");
  const have = new Set(existing.map((a) => a.employeeId).filter(Boolean));

  const dueDate = policy.dueInDays
    ? addDays(policy.publishedAt, policy.dueInDays)
    : undefined;
  const docs = [];
  for (const e of employees) {
    if (have.has(e.employeeId)) continue;
    docs.push({
      policy: policy._id,
      policyTitle: policy.title,
      policyVersion: policy.version,
      employee: e._id,
      employeeId: e.employeeId,
      employeeName: e.employeeName,
      email: e.email || "",
      department: e.department || "",
      status: "Pending",
      dueDate,
      reminderEveryDays: policy.reminderEveryDays,
    });
  }
  if (docs.length) await PolicyAck.insertMany(docs);

  // Notify assigned employees (best effort).
  for (const d of docs) {
    if (!d.email) continue;
    try {
      await sendEmail({
        to: d.email,
        subject: `Please acknowledge: ${policy.title} (v${policy.version})`,
        text: `Hi ${d.employeeName}, a new policy "${policy.title}" (v${policy.version}) requires your acknowledgement${
          dueDate ? ` by ${dueDate.toDateString()}` : ""
        }. Please review and confirm in the HR portal.`,
        html: `<p>Hi ${d.employeeName},</p><p>A new policy <strong>${policy.title}</strong> (v${policy.version}) requires your acknowledgement${
          dueDate ? ` by <strong>${dueDate.toDateString()}</strong>` : ""
        }. Please review and confirm in the HR portal.</p>`,
      });
    } catch (err) {
      logger.error(`Policy assignment email failed: ${err.message}`);
    }
  }
  return docs.length;
}

// PATCH /api/policy-ack/policies/:id/publish
exports.publishPolicy = async (req, res) => {
  try {
    const policy = await PolicyDoc.findById(req.params.id);
    if (!policy) return res.status(404).json({ message: "Policy not found" });
    if (policy.status === "Archived") {
      return res.status(400).json({ message: "Cannot publish an archived policy" });
    }
    const assigned = await publishAndFanOut(policy);
    res.status(200).json({ message: "Policy published", policy, assigned });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/policy-ack/policies/:id/archive
exports.archivePolicy = async (req, res) => {
  try {
    const policy = await PolicyDoc.findByIdAndUpdate(
      req.params.id,
      { status: "Archived" },
      { new: true }
    );
    if (!policy) return res.status(404).json({ message: "Policy not found" });
    res.status(200).json({ message: "Policy archived", policy });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/policy-ack/policies/:id — removes the policy and its acks.
exports.deletePolicy = async (req, res) => {
  try {
    const policy = await PolicyDoc.findByIdAndDelete(req.params.id);
    if (!policy) return res.status(404).json({ message: "Policy not found" });
    await PolicyAck.deleteMany({ policy: policy._id });
    res.status(200).json({ message: "Policy deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/policy-ack/acks?policyId&status — acknowledgement tracking rows.
exports.getAcknowledgements = async (req, res) => {
  try {
    const filter = {};
    if (req.query.policyId) filter.policy = req.query.policyId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.department) filter.department = req.query.department;
    const acks = await PolicyAck.find(filter).sort({ status: 1, employeeName: 1 });
    res.status(200).json(acks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/policy-ack/acks/:id/acknowledge — mark acknowledged.
exports.acknowledge = async (req, res) => {
  try {
    const ack = await PolicyAck.findById(req.params.id);
    if (!ack) return res.status(404).json({ message: "Acknowledgement not found" });
    ack.status = "Acknowledged";
    ack.acknowledgedAt = new Date();
    if (req.body.comments !== undefined) ack.comments = req.body.comments;
    await ack.save();
    res.status(200).json({ message: "Acknowledged", ack });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// --- Automation ---------------------------------------------------------
// Re-nudge employees who still have Pending acknowledgements for a Published
// policy. An employee is reminded at most once per `reminderEveryDays`, so
// repeated sweeps don't spam. Returns a summary; safe to call repeatedly.
exports.runPolicyReminderSweep = async () => {
  const now = new Date();
  const pending = await PolicyAck.find({ status: "Pending" });
  if (!pending.length) return { pending: 0, reminded: 0 };

  // Only remind for policies that are still Published.
  const policyIds = [...new Set(pending.map((a) => String(a.policy)))];
  const policies = await PolicyDoc.find(
    { _id: { $in: policyIds } },
    "status title version"
  );
  const published = new Map(
    policies.filter((p) => p.status === "Published").map((p) => [String(p._id), p])
  );

  let reminded = 0;
  for (const a of pending) {
    const policy = published.get(String(a.policy));
    if (!policy) continue; // policy archived/deleted → stop nudging
    const cadenceMs = (a.reminderEveryDays || 3) * 24 * 60 * 60 * 1000;
    if (a.lastRemindedAt && now - new Date(a.lastRemindedAt) < cadenceMs) continue;

    if (a.email) {
      try {
        const overdue = a.dueDate && new Date(a.dueDate) < now;
        await sendEmail({
          to: a.email,
          subject: `Reminder: acknowledge ${policy.title} (v${policy.version})`,
          text: `Hi ${a.employeeName}, our records show you haven't yet acknowledged "${policy.title}" (v${policy.version}).${
            a.dueDate
              ? overdue
                ? ` This was due ${new Date(a.dueDate).toDateString()} and is now overdue.`
                : ` Please acknowledge by ${new Date(a.dueDate).toDateString()}.`
              : ""
          } Please review and confirm in the HR portal.`,
          html: `<p>Hi ${a.employeeName},</p><p>Our records show you haven't yet acknowledged <strong>${policy.title}</strong> (v${policy.version}).${
            a.dueDate
              ? overdue
                ? ` This was due <strong>${new Date(a.dueDate).toDateString()}</strong> and is now overdue.`
                : ` Please acknowledge by <strong>${new Date(a.dueDate).toDateString()}</strong>.`
              : ""
          }</p>`,
        });
      } catch (err) {
        logger.error(`Policy reminder email failed for ${a._id}: ${err.message}`);
        continue; // don't bump counters if the email failed
      }
    }
    a.lastRemindedAt = now;
    a.reminderCount = (a.reminderCount || 0) + 1;
    await a.save();
    reminded += 1;
  }

  if (reminded) logger.info(`Policy acknowledgement sweep: reminded ${reminded}`);
  return { pending: pending.length, reminded };
};

// POST /api/policy-ack/run-reminder-sweep — manual trigger.
exports.runReminderSweep = async (req, res) => {
  try {
    const result = await exports.runPolicyReminderSweep();
    res.status(200).json({ message: "Policy reminder sweep complete", ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
