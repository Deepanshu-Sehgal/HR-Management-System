const Training = require("../models/Training");
const Employee = require("../models/Employee");
const { sendEmail } = require("../utils/email");
const logger = require("../utils/logger");

const reminderRecipient = () =>
  process.env.TRAINING_REMINDER_EMAIL ||
  process.env.EMAIL_FROM ||
  process.env.EMAIL_USER ||
  "";

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const daysBetween = (a, b) =>
  Math.round((new Date(a) - new Date(b)) / (1000 * 60 * 60 * 24));

// GET /api/trainings
exports.getTrainings = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.department) filter.department = req.query.department;
    const trainings = await Training.find(filter).sort({ dueDate: 1, createdAt: -1 });
    res.status(200).json(trainings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/trainings/stats
exports.getStats = async (req, res) => {
  try {
    const all = await Training.find();
    const today = startOfToday();
    const soonMs = 30 * 24 * 60 * 60 * 1000;
    const stats = {
      total: all.length,
      assigned: all.filter((t) => t.status === "Assigned" || t.status === "In Progress").length,
      completed: all.filter((t) => t.status === "Completed").length,
      expired: all.filter((t) => t.status === "Expired").length,
      overdue: all.filter(
        (t) =>
          (t.status === "Assigned" || t.status === "In Progress") &&
          t.dueDate &&
          new Date(t.dueDate) < today
      ).length,
      expiringSoon: all.filter(
        (t) =>
          t.status === "Completed" &&
          t.expiresAt &&
          new Date(t.expiresAt) >= today &&
          new Date(t.expiresAt) - today <= soonMs
      ).length,
    };
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Build a new training document from assignment fields (shared by create +
// bulk assign). Does not save.
function buildTraining(fields, emp) {
  return {
    employee: emp ? emp._id : fields.employee || null,
    employeeId: emp ? emp.employeeId || "" : fields.employeeId || "",
    employeeName: emp ? emp.employeeName : fields.employeeName,
    email: emp ? emp.email || "" : fields.email || "",
    department: emp ? emp.department || "" : fields.department || "",
    courseName: fields.courseName,
    category: fields.category || "Compliance",
    dueDate: fields.dueDate ? new Date(fields.dueDate) : undefined,
    renewalMonths: Number(fields.renewalMonths) || 0,
    reminderLeadDays:
      fields.reminderLeadDays === undefined ? 7 : Number(fields.reminderLeadDays),
    createdBy: fields.createdBy || "HR",
    history: [{ action: "assigned", by: fields.createdBy || "HR", dueDate: fields.dueDate }],
  };
}

async function notifyAssignment(t) {
  if (!t.email) return;
  try {
    await sendEmail({
      to: t.email,
      subject: `Training assigned: ${t.courseName}`,
      text: `Hi ${t.employeeName}, you've been assigned the "${t.courseName}" (${t.category}) training.${
        t.dueDate ? ` Please complete it by ${new Date(t.dueDate).toDateString()}.` : ""
      }`,
      html: `<p>Hi ${t.employeeName},</p><p>You've been assigned the <strong>${t.courseName}</strong> (${t.category}) training.${
        t.dueDate
          ? ` Please complete it by <strong>${new Date(t.dueDate).toDateString()}</strong>.`
          : ""
      }</p>`,
    });
  } catch (err) {
    logger.error(`Training assignment email failed: ${err.message}`);
  }
}

// POST /api/trainings — assign a course to one employee.
exports.createTraining = async (req, res) => {
  try {
    const { employeeName, courseName } = req.body;
    if (!employeeName || !courseName) {
      return res
        .status(400)
        .json({ message: "employeeName and courseName are required" });
    }
    const training = new Training(buildTraining(req.body, null));
    await training.save();
    await notifyAssignment(training);
    res.status(201).json({ message: "Training assigned", training });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/trainings/assign-all — assign one course to every employee (or a
// department) that doesn't already have an open assignment of it.
exports.assignAll = async (req, res) => {
  try {
    const { courseName, department } = req.body;
    if (!courseName) {
      return res.status(400).json({ message: "courseName is required" });
    }
    const empFilter = {};
    if (department) empFilter.department = department;
    const employees = await Employee.find(
      empFilter,
      "employeeId employeeName email department"
    );

    // Skip employees who already have a non-completed assignment of this course.
    const open = await Training.find(
      { courseName, status: { $in: ["Assigned", "In Progress"] } },
      "employeeId employeeName"
    );
    const haveId = new Set(open.map((t) => t.employeeId).filter(Boolean));
    const haveName = new Set(open.map((t) => t.employeeName));

    const toCreate = employees.filter(
      (e) => !haveId.has(e.employeeId) && !haveName.has(e.employeeName)
    );
    const docs = toCreate.map((e) => buildTraining(req.body, e));
    let created = [];
    if (docs.length) created = await Training.insertMany(docs);

    // Fire assignment emails (best-effort, don't block the response path hard).
    for (const t of created) await notifyAssignment(t);

    res.status(200).json({
      message: `Assigned "${courseName}" to ${created.length} employee(s)`,
      created: created.length,
      skipped: employees.length - created.length,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/trainings/:id/status — set In Progress / Completed.
// Body: { status, score?, certificateId?, by? }
exports.updateStatus = async (req, res) => {
  try {
    const { status, score, certificateId, by } = req.body;
    if (!["In Progress", "Completed"].includes(status)) {
      return res
        .status(400)
        .json({ message: 'status must be "In Progress" or "Completed"' });
    }
    const training = await Training.findById(req.params.id);
    if (!training) return res.status(404).json({ message: "Training not found" });

    if (status === "In Progress") {
      training.status = "In Progress";
      training.history.push({ action: "started", by: by || training.employeeName });
    } else {
      training.status = "Completed";
      training.completedAt = new Date();
      if (score !== undefined) training.score = Number(score);
      if (certificateId !== undefined) training.certificateId = certificateId;
      // Renewable cert → schedule the expiry and reset the reminder cycle.
      if (training.renewalMonths > 0) {
        training.expiresAt = Training.addMonths(
          training.completedAt,
          training.renewalMonths
        );
      }
      training.reminderSentFor = null;
      training.history.push({
        action: "completed",
        by: by || training.employeeName,
      });
    }
    await training.save();

    if (status === "Completed" && training.email) {
      try {
        await sendEmail({
          to: training.email,
          subject: `Training completed: ${training.courseName} ✅`,
          text: `Hi ${training.employeeName}, your "${training.courseName}" training is marked complete.${
            training.expiresAt
              ? ` This certification is valid until ${training.expiresAt.toDateString()}.`
              : ""
          }`,
          html: `<p>Hi ${training.employeeName},</p><p>Your <strong>${training.courseName}</strong> training is marked complete. ✅${
            training.expiresAt
              ? ` Valid until <strong>${training.expiresAt.toDateString()}</strong>.`
              : ""
          }</p>`,
        });
      } catch (err) {
        logger.error(`Training completion email failed: ${err.message}`);
      }
    }

    res.status(200).json({ message: "Training updated", training });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/trainings/:id/renew — re-open an expired/completed cert for a
// fresh cycle. Body: { dueDate?, by? }
exports.renewTraining = async (req, res) => {
  try {
    const { dueDate, by } = req.body;
    const training = await Training.findById(req.params.id);
    if (!training) return res.status(404).json({ message: "Training not found" });

    training.status = "Assigned";
    training.completedAt = undefined;
    training.score = undefined;
    training.certificateId = "";
    training.expiresAt = undefined;
    training.dueDate = dueDate
      ? new Date(dueDate)
      : training.renewalMonths > 0
      ? Training.addMonths(new Date(), training.renewalMonths)
      : undefined;
    training.reminderSentFor = null;
    training.history.push({
      action: "renewed",
      by: by || "HR",
      dueDate: training.dueDate,
    });
    await training.save();
    await notifyAssignment(training);
    res.status(200).json({ message: "Training renewed", training });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/trainings/:id
exports.deleteTraining = async (req, res) => {
  try {
    const training = await Training.findByIdAndDelete(req.params.id);
    if (!training) return res.status(404).json({ message: "Training not found" });
    res.status(200).json({ message: "Training deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// --- Automation ---------------------------------------------------------
// Two jobs in one sweep:
//  1) Lapse completed renewable certs whose expiry has passed → status Expired.
//  2) Email HR a digest of trainings that need attention: not-completed ones
//     due within their lead window or overdue, and completed certs expiring
//     within their lead window or just expired.
// Idempotent per cycle via `reminderSentFor` (the due/expiry date reminded on).
exports.runTrainingReminderSweep = async () => {
  const today = startOfToday();
  const to = reminderRecipient();

  // 1) Auto-expire lapsed certifications.
  const lapsed = await Training.find({
    status: "Completed",
    expiresAt: { $lt: today },
  });
  for (const t of lapsed) {
    t.status = "Expired";
    t.history.push({ action: "expired" });
    t.reminderSentFor = null; // allow the expiry reminder to fire
    await t.save();
  }

  // 2) Collect items needing a reminder.
  const notDone = await Training.find({
    status: { $in: ["Assigned", "In Progress"] },
    dueDate: { $ne: null },
  });
  const certs = await Training.find({
    status: { $in: ["Completed", "Expired"] },
    expiresAt: { $ne: null },
  });

  const within = (date, leadDays) =>
    new Date(date).getTime() - today.getTime() <= (leadDays || 0) * 24 * 60 * 60 * 1000;
  const alreadySent = (t, date) =>
    t.reminderSentFor &&
    new Date(t.reminderSentFor).getTime() === new Date(date).getTime();

  const dueItems = notDone.filter(
    (t) => within(t.dueDate, t.reminderLeadDays) && !alreadySent(t, t.dueDate)
  );
  const expItems = certs.filter(
    (t) =>
      t.expiresAt &&
      within(t.expiresAt, t.reminderLeadDays) &&
      !alreadySent(t, t.expiresAt)
  );

  const flagged = [...dueItems, ...expItems];
  if (!flagged.length) {
    return { lapsed: lapsed.length, reminded: 0 };
  }

  if (to) {
    const line = (t, date, kind) => {
      const d = daysBetween(date, today);
      const when = d < 0 ? `${Math.abs(d)}d overdue` : d === 0 ? "today" : `in ${d}d`;
      return `• ${t.employeeName}${t.department ? ` (${t.department})` : ""} — ${
        t.courseName
      } [${kind} ${when}]`;
    };
    try {
      const textRows = [
        ...dueItems.map((t) => line(t, t.dueDate, "due")),
        ...expItems.map((t) => line(t, t.expiresAt, "expires")),
      ].join("\n");
      const htmlRow = (t, date, kind) => {
        const d = daysBetween(date, today);
        const when = d < 0 ? `${Math.abs(d)}d overdue` : d === 0 ? "today" : `in ${d}d`;
        return `<li><strong>${t.employeeName}</strong>${
          t.department ? ` (${t.department})` : ""
        } — ${t.courseName} <em>[${kind} ${when}]</em></li>`;
      };
      await sendEmail({
        to,
        subject: `Training & compliance: ${flagged.length} item(s) need attention`,
        text: `The following trainings/certifications need attention:\n\n${textRows}`,
        html: `<p>The following trainings/certifications need attention:</p><ul>${[
          ...dueItems.map((t) => htmlRow(t, t.dueDate, "due")),
          ...expItems.map((t) => htmlRow(t, t.expiresAt, "expires")),
        ].join("")}</ul>`,
      });
    } catch (err) {
      logger.error(`Training reminder digest email failed: ${err.message}`);
      return { lapsed: lapsed.length, reminded: 0, emailFailed: true };
    }
  }

  const now = new Date();
  for (const t of dueItems) {
    t.reminderSentFor = t.dueDate;
    t.lastReminderSentAt = now;
    await t.save();
  }
  for (const t of expItems) {
    t.reminderSentFor = t.expiresAt;
    t.lastReminderSentAt = now;
    await t.save();
  }

  logger.info(
    `Training sweep: ${lapsed.length} lapsed, ${flagged.length} reminded`
  );
  return { lapsed: lapsed.length, reminded: flagged.length };
};

// POST /api/trainings/run-reminder-sweep — manual trigger.
exports.runReminderSweep = async (req, res) => {
  try {
    const result = await exports.runTrainingReminderSweep();
    res.status(200).json({ message: "Training reminder sweep complete", ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
