const ReviewCycle = require("../models/ReviewCycle");
const ReviewTask = require("../models/ReviewTask");
const Employee = require("../models/Employee");
const { sendEmail } = require("../utils/email");
const logger = require("../utils/logger");

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Recipient for the "please run these reviews" HR digest.
const hrEmail = () =>
  process.env.REVIEW_CYCLE_REMINDER_EMAIL ||
  process.env.EMAIL_FROM ||
  process.env.EMAIL_USER;

// GET /api/review-cycles/cycles — cycles with per-cycle completion progress.
exports.getCycles = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.type) filter.type = req.query.type;
    const cycles = await ReviewCycle.find(filter).sort({ createdAt: -1 });

    const counts = await ReviewTask.aggregate([
      {
        $group: {
          _id: "$cycle",
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
          },
        },
      },
    ]);
    const byId = new Map(counts.map((c) => [String(c._id), c]));
    const withProgress = cycles.map((c) => {
      const t = byId.get(String(c._id)) || { total: 0, completed: 0 };
      return { ...c.toObject(), total: t.total, completed: t.completed };
    });
    res.status(200).json(withProgress);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/review-cycles/stats
exports.getStats = async (req, res) => {
  try {
    const today = startOfToday();
    const [cycles, active, tasks] = await Promise.all([
      ReviewCycle.countDocuments(),
      ReviewCycle.countDocuments({ status: "Active" }),
      ReviewTask.find({}, "status dueDate"),
    ]);
    const incomplete = tasks.filter((t) => t.status !== "Completed");
    const stats = {
      cycles,
      active,
      reviews: tasks.length,
      completed: tasks.filter((t) => t.status === "Completed").length,
      pending: incomplete.length,
      overdue: incomplete.filter(
        (t) => t.dueDate && new Date(t.dueDate) < today
      ).length,
    };
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/review-cycles/cycles — create a cycle (Draft unless launchNow).
exports.createCycle = async (req, res) => {
  try {
    const {
      name,
      period,
      type,
      audience,
      department,
      startDate,
      dueDate,
      reminderEveryDays,
      launchNow,
      createdBy,
    } = req.body;
    if (!name) return res.status(400).json({ message: "name is required" });

    const cycle = new ReviewCycle({
      name,
      period: period || "",
      type: type || "Quarterly",
      audience: audience === "Department" ? "Department" : "All",
      department: audience === "Department" ? department || "" : "",
      startDate: startDate ? new Date(startDate) : undefined,
      dueDate: dueDate ? new Date(dueDate) : undefined,
      reminderEveryDays:
        reminderEveryDays === undefined ? 5 : Number(reminderEveryDays),
      createdBy: createdBy || "HR",
    });
    await cycle.save();

    let fannedOut = 0;
    if (launchNow) fannedOut = await launchAndFanOut(cycle);

    res.status(201).json({
      message: launchNow ? "Cycle launched" : "Cycle created",
      cycle,
      assigned: fannedOut,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Shared: mark a cycle Active and create one Pending ReviewTask per targeted
// employee. Idempotent — employees who already have a task for the cycle are
// skipped, so re-launching a cycle fans out only to newcomers.
async function launchAndFanOut(cycle) {
  cycle.status = "Active";
  if (!cycle.launchedAt) cycle.launchedAt = new Date();
  await cycle.save();

  const empFilter = {};
  if (cycle.audience === "Department" && cycle.department) {
    empFilter.department = cycle.department;
  }
  const employees = await Employee.find(
    empFilter,
    "employeeId employeeName email department"
  );
  const existing = await ReviewTask.find({ cycle: cycle._id }, "employeeId");
  const have = new Set(existing.map((t) => t.employeeId).filter(Boolean));

  const docs = [];
  for (const e of employees) {
    if (have.has(e.employeeId)) continue;
    docs.push({
      cycle: cycle._id,
      cycleName: cycle.name,
      employee: e._id,
      employeeId: e.employeeId,
      employeeName: e.employeeName,
      email: e.email || "",
      department: e.department || "",
      status: "Pending",
      dueDate: cycle.dueDate,
      reminderEveryDays: cycle.reminderEveryDays,
    });
  }
  if (docs.length) await ReviewTask.insertMany(docs);
  return docs.length;
}

// PATCH /api/review-cycles/cycles/:id/launch
exports.launchCycle = async (req, res) => {
  try {
    const cycle = await ReviewCycle.findById(req.params.id);
    if (!cycle) return res.status(404).json({ message: "Cycle not found" });
    if (cycle.status === "Closed") {
      return res.status(400).json({ message: "Cannot launch a closed cycle" });
    }
    const assigned = await launchAndFanOut(cycle);
    res.status(200).json({ message: "Cycle launched", cycle, assigned });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/review-cycles/cycles/:id/close
exports.closeCycle = async (req, res) => {
  try {
    const cycle = await ReviewCycle.findByIdAndUpdate(
      req.params.id,
      { status: "Closed", closedAt: new Date() },
      { new: true }
    );
    if (!cycle) return res.status(404).json({ message: "Cycle not found" });
    res.status(200).json({ message: "Cycle closed", cycle });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/review-cycles/cycles/:id — removes the cycle and its tasks.
exports.deleteCycle = async (req, res) => {
  try {
    const cycle = await ReviewCycle.findByIdAndDelete(req.params.id);
    if (!cycle) return res.status(404).json({ message: "Cycle not found" });
    await ReviewTask.deleteMany({ cycle: cycle._id });
    res.status(200).json({ message: "Cycle deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/review-cycles/tasks?cycleId&status&department — review tracking rows.
exports.getTasks = async (req, res) => {
  try {
    const filter = {};
    if (req.query.cycleId) filter.cycle = req.query.cycleId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.department) filter.department = req.query.department;
    const tasks = await ReviewTask.find(filter).sort({
      status: 1,
      employeeName: 1,
    });
    res.status(200).json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/review-cycles/tasks/:id — update a review (status/reviewer/rating).
exports.updateTask = async (req, res) => {
  try {
    const task = await ReviewTask.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Review not found" });

    const { status, reviewerName, reviewerEmail, rating, summary } = req.body;
    if (reviewerName !== undefined) task.reviewerName = reviewerName;
    if (reviewerEmail !== undefined) task.reviewerEmail = reviewerEmail;
    if (rating !== undefined) task.rating = rating === "" ? undefined : Number(rating);
    if (summary !== undefined) task.summary = summary;
    if (status && task.status !== status) {
      task.status = status;
      if (status === "Submitted" && !task.submittedAt) task.submittedAt = new Date();
      if (status === "Completed") {
        task.completedAt = new Date();
        if (!task.submittedAt) task.submittedAt = new Date();
      }
    }
    await task.save();
    res.status(200).json({ message: "Review updated", task });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// --- Automation ---------------------------------------------------------
// For Active cycles, re-nudge whoever owes an incomplete review. Each review is
// nudged at most once per `reminderEveryDays`, so repeated sweeps don't spam.
// The reminder goes to the assigned reviewer, else the employee, else HR gets a
// digest of reviews that have no addressable recipient. Returns a summary;
// safe to call repeatedly.
exports.runReviewReminderSweep = async () => {
  const now = new Date();
  const incomplete = await ReviewTask.find({ status: { $ne: "Completed" } });
  if (!incomplete.length) return { pending: 0, reminded: 0 };

  // Only nudge for cycles that are still Active.
  const cycleIds = [...new Set(incomplete.map((t) => String(t.cycle)))];
  const cycles = await ReviewCycle.find(
    { _id: { $in: cycleIds } },
    "status name"
  );
  const active = new Map(
    cycles.filter((c) => c.status === "Active").map((c) => [String(c._id), c])
  );

  let reminded = 0;
  const orphans = []; // due/overdue reviews with no reviewer or employee email
  for (const t of incomplete) {
    const cycle = active.get(String(t.cycle));
    if (!cycle) continue; // cycle draft/closed/deleted → don't nudge
    const cadenceMs = (t.reminderEveryDays || 5) * 24 * 60 * 60 * 1000;
    if (t.lastRemindedAt && now - new Date(t.lastRemindedAt) < cadenceMs) continue;

    const to = t.reviewerEmail || t.email;
    const overdue = t.dueDate && new Date(t.dueDate) < now;
    if (!to) {
      orphans.push(t);
      continue;
    }
    try {
      const subjectName = t.reviewerName || "team";
      await sendEmail({
        to,
        subject: `Review ${overdue ? "overdue" : "due"}: ${t.employeeName} — ${cycle.name}`,
        text: `Hi ${subjectName}, the performance review for ${t.employeeName} in "${cycle.name}" is still ${t.status}.${
          t.dueDate
            ? overdue
              ? ` It was due ${new Date(t.dueDate).toDateString()} and is now overdue.`
              : ` Please complete it by ${new Date(t.dueDate).toDateString()}.`
            : ""
        } Please complete it in the HR portal.`,
        html: `<p>Hi ${subjectName},</p><p>The performance review for <strong>${t.employeeName}</strong> in <strong>${cycle.name}</strong> is still ${t.status}.${
          t.dueDate
            ? overdue
              ? ` It was due <strong>${new Date(t.dueDate).toDateString()}</strong> and is now overdue.`
              : ` Please complete it by <strong>${new Date(t.dueDate).toDateString()}</strong>.`
            : ""
        }</p>`,
      });
    } catch (err) {
      logger.error(`Review reminder email failed for ${t._id}: ${err.message}`);
      continue; // don't bump counters if the email failed
    }
    t.lastRemindedAt = now;
    t.reminderCount = (t.reminderCount || 0) + 1;
    await t.save();
    reminded += 1;
  }

  // HR digest for reviews we couldn't address directly.
  if (orphans.length) {
    const to = hrEmail();
    if (to) {
      const lines = orphans.map((t) => {
        const overdue = t.dueDate && new Date(t.dueDate) < now;
        return `- ${t.employeeName} (${t.cycleName}) — ${t.status}${
          t.dueDate
            ? overdue
              ? `, overdue since ${new Date(t.dueDate).toDateString()}`
              : `, due ${new Date(t.dueDate).toDateString()}`
            : ""
        }`;
      });
      try {
        await sendEmail({
          to,
          subject: `Performance reviews awaiting a reviewer (${orphans.length})`,
          text: `These reviews are incomplete and have no reviewer assigned:\n\n${lines.join("\n")}\n\nAssign a reviewer in the HR portal.`,
          html: `<p>These reviews are incomplete and have no reviewer assigned:</p><ul>${orphans
            .map((t) => {
              const overdue = t.dueDate && new Date(t.dueDate) < now;
              return `<li>${t.employeeName} (${t.cycleName}) — ${t.status}${
                t.dueDate
                  ? overdue
                    ? `, overdue since ${new Date(t.dueDate).toDateString()}`
                    : `, due ${new Date(t.dueDate).toDateString()}`
                  : ""
              }</li>`;
            })
            .join("")}</ul>`,
        });
        // Bookkeep orphans too so the digest respects the cadence.
        for (const t of orphans) {
          t.lastRemindedAt = now;
          t.reminderCount = (t.reminderCount || 0) + 1;
          await t.save();
        }
        reminded += orphans.length;
      } catch (err) {
        logger.error(`Review HR digest email failed: ${err.message}`);
      }
    }
  }

  if (reminded) logger.info(`Review cycle sweep: reminded ${reminded}`);
  return { pending: incomplete.length, reminded };
};

// POST /api/review-cycles/run-reminder-sweep — manual trigger.
exports.runReminderSweep = async (req, res) => {
  try {
    const result = await exports.runReviewReminderSweep();
    res.status(200).json({ message: "Review reminder sweep complete", ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
