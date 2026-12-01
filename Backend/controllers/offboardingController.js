const Offboarding = require("../models/Offboarding");
const { sendEmail } = require("../utils/email");
const logger = require("../utils/logger");

// Resolve where overdue-clearance reminders should be delivered. Falls back
// through env-configured HR inboxes so the sweep always has a recipient.
const reminderRecipient = () =>
  process.env.OFFBOARDING_REMINDER_EMAIL ||
  process.env.EMAIL_FROM ||
  process.env.EMAIL_USER ||
  "";

// Create an offboarding record. If no tasks are supplied, auto-generate the
// default exit checklist relative to the last working day, then acknowledge
// the departing employee by email.
exports.createOffboarding = async (req, res) => {
  try {
    const {
      employeeName,
      employeeEmail,
      department,
      position,
      lastWorkingDay,
      reason,
      tasks,
      createdBy,
    } = req.body;

    const offboarding = new Offboarding({
      employeeName,
      employeeEmail,
      department,
      position,
      lastWorkingDay,
      reason,
      tasks: tasks && tasks.length ? tasks : Offboarding.defaultTasks(lastWorkingDay),
      createdBy: createdBy || "HR",
    });
    offboarding.recomputeProgress();
    await offboarding.save();

    if (employeeEmail) {
      try {
        await sendEmail({
          to: employeeEmail,
          subject: `Your offboarding has been initiated, ${employeeName}`,
          text: `Hi ${employeeName}, we've started your offboarding. Your last working day is recorded as ${new Date(
            lastWorkingDay
          ).toDateString()}. HR will guide you through exit formalities, asset return, and final settlement. Thank you for your contributions.`,
          html: `<p>Hi ${employeeName},</p><p>We've started your offboarding process. Your last working day is recorded as <strong>${new Date(
            lastWorkingDay
          ).toDateString()}</strong>. HR will guide you through exit formalities, asset return, and final settlement.</p><p>Thank you for your contributions.</p>`,
        });
      } catch (err) {
        logger.error(`Offboarding acknowledgement email failed: ${err.message}`);
      }
    }

    res.status(201).json({ message: "Offboarding created", offboarding });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getOffboardings = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.department) filter.department = req.query.department;
    const offboardings = await Offboarding.find(filter).sort({ lastWorkingDay: 1 });
    res.status(200).json(offboardings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getOffboardingById = async (req, res) => {
  try {
    const offboarding = await Offboarding.findById(req.params.id);
    if (!offboarding) return res.status(404).json({ message: "Offboarding not found" });
    res.status(200).json(offboarding);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Toggle / set a single task's status, then recompute progress. When the
// checklist reaches 100%, email a clearance-complete note to the employee.
exports.updateTaskStatus = async (req, res) => {
  try {
    const { status, assignedTo, notes } = req.body;
    const offboarding = await Offboarding.findById(req.params.id);
    if (!offboarding) return res.status(404).json({ message: "Offboarding not found" });

    const task = offboarding.tasks.id(req.params.taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });

    if (status !== undefined) {
      task.status = status;
      task.completedAt = status === "Done" ? new Date() : undefined;
    }
    if (assignedTo !== undefined) task.assignedTo = assignedTo;
    if (notes !== undefined) task.notes = notes;

    const wasCompleted = offboarding.status === "Completed";
    offboarding.recomputeProgress();
    await offboarding.save();

    if (!wasCompleted && offboarding.status === "Completed" && offboarding.employeeEmail) {
      try {
        await sendEmail({
          to: offboarding.employeeEmail,
          subject: "Your exit clearance is complete ✅",
          text: `Hi ${offboarding.employeeName}, all offboarding steps are complete and your clearance is done. We wish you the very best for the future.`,
          html: `<p>Hi ${offboarding.employeeName},</p><p>All offboarding steps are complete and your clearance is done. We wish you the very best for the future. ✅</p>`,
        });
      } catch (err) {
        logger.error(`Offboarding completion email failed: ${err.message}`);
      }
    }

    res.status(200).json({ message: "Task updated", offboarding });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Add an ad-hoc task to an existing offboarding.
exports.addTask = async (req, res) => {
  try {
    const offboarding = await Offboarding.findById(req.params.id);
    if (!offboarding) return res.status(404).json({ message: "Offboarding not found" });
    const { title, category, assignedTo, dueDate } = req.body;
    if (!title) return res.status(400).json({ message: "title is required" });
    offboarding.tasks.push({ title, category, assignedTo, dueDate });
    offboarding.recomputeProgress();
    await offboarding.save();
    res.status(200).json({ message: "Task added", offboarding });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deleteOffboarding = async (req, res) => {
  try {
    const offboarding = await Offboarding.findByIdAndDelete(req.params.id);
    if (!offboarding) return res.status(404).json({ message: "Offboarding not found" });
    res.status(200).json({ message: "Offboarding deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Dashboard stats: counts by status + overdue task count + how many exits
// are past their last working day without a completed clearance.
exports.getStats = async (req, res) => {
  try {
    const all = await Offboarding.find();
    const now = new Date();
    const stats = {
      total: all.length,
      notStarted: all.filter((o) => o.status === "Not Started").length,
      inProgress: all.filter((o) => o.status === "In Progress").length,
      completed: all.filter((o) => o.status === "Completed").length,
      overdueTasks: 0,
      pendingClearance: 0,
    };
    all.forEach((o) => {
      if (o.status !== "Completed" && o.lastWorkingDay && o.lastWorkingDay < now) {
        stats.pendingClearance += 1;
      }
      o.tasks.forEach((t) => {
        if (t.status !== "Done" && t.dueDate && t.dueDate < now) stats.overdueTasks += 1;
      });
    });
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// --- Automation ---------------------------------------------------------
// Email HR a clearance reminder for every exit whose last working day has
// passed while the checklist is still incomplete. Idempotent per cycle:
// `reminderSentFor` is set to the record's last working day so a reminder is
// sent at most once unless the date is later changed. Returns a summary and
// is safe to call repeatedly (used by the scheduled sweep and the manual
// trigger route).
exports.runOffboardingReminderSweep = async () => {
  const now = new Date();
  const to = reminderRecipient();
  const due = await Offboarding.find({
    status: { $ne: "Completed" },
    lastWorkingDay: { $lt: now },
  });

  let reminded = 0;
  for (const o of due) {
    // Skip if we've already reminded for this exact last working day.
    if (
      o.reminderSentFor &&
      new Date(o.reminderSentFor).getTime() === new Date(o.lastWorkingDay).getTime()
    ) {
      continue;
    }

    const pending = o.tasks.filter((t) => t.status !== "Done");
    if (to) {
      try {
        const lines = pending
          .map((t) => `• ${t.title} (${t.category})`)
          .join("\n");
        await sendEmail({
          to,
          subject: `Exit clearance pending: ${o.employeeName} (${o.progress}% done)`,
          text: `${o.employeeName}${o.department ? ` — ${o.department}` : ""} had a last working day of ${new Date(
            o.lastWorkingDay
          ).toDateString()}, but their offboarding is only ${o.progress}% complete.\n\nOutstanding tasks:\n${lines || "—"}`,
          html: `<p><strong>${o.employeeName}</strong>${
            o.department ? ` — ${o.department}` : ""
          } had a last working day of <strong>${new Date(
            o.lastWorkingDay
          ).toDateString()}</strong>, but their offboarding is only <strong>${o.progress}%</strong> complete.</p><p>Outstanding tasks:</p><ul>${
            pending.map((t) => `<li>${t.title} <em>(${t.category})</em></li>`).join("") ||
            "<li>—</li>"
          }</ul>`,
        });
      } catch (err) {
        logger.error(`Offboarding clearance reminder failed for ${o._id}: ${err.message}`);
        continue;
      }
    }

    o.reminderSentFor = o.lastWorkingDay;
    o.lastReminderSentAt = new Date();
    await o.save();
    reminded += 1;
  }

  return { scanned: due.length, reminded };
};

// Manual trigger for the clearance-reminder sweep.
exports.runReminderSweep = async (req, res) => {
  try {
    const result = await exports.runOffboardingReminderSweep();
    res.status(200).json({ message: "Reminder sweep complete", ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
