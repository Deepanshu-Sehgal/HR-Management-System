const Probation = require("../models/Probation");
const Employee = require("../models/Employee");
const { sendEmail } = require("../utils/email");
const logger = require("../utils/logger");

// Resolve where probation-end reminders should be delivered. Falls back
// through env-configured HR inboxes so the sweep always has a recipient.
const reminderRecipient = () =>
  process.env.PROBATION_REMINDER_EMAIL ||
  process.env.EMAIL_FROM ||
  process.env.EMAIL_USER ||
  "";

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Parse an employee's joining date (stored as a free-form string on Employee)
// into a Date, or null if it isn't parseable.
const parseJoinDate = (raw) => {
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
};

// GET /api/probations
exports.getProbations = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.department) filter.department = req.query.department;
    const probations = await Probation.find(filter).sort({ endDate: 1 });
    res.status(200).json(probations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/probations/stats
exports.getStats = async (req, res) => {
  try {
    const all = await Probation.find();
    const today = startOfToday();
    const stats = {
      total: all.length,
      active: all.filter((p) => p.status === "Active" || p.status === "Extended").length,
      confirmed: all.filter((p) => p.status === "Confirmed").length,
      terminated: all.filter((p) => p.status === "Terminated").length,
      dueSoon: 0,
      overdue: 0,
    };
    all.forEach((p) => {
      if (p.status !== "Active" && p.status !== "Extended") return;
      if (!p.endDate) return;
      const end = new Date(p.endDate);
      const leadMs = (p.reminderLeadDays || 0) * 24 * 60 * 60 * 1000;
      if (end < today) stats.overdue += 1;
      else if (end.getTime() - today.getTime() <= leadMs) stats.dueSoon += 1;
    });
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/probations
// Body: { employeeName, email, department, position, joiningDate,
//         probationDays?, reminderLeadDays?, employee? }
exports.createProbation = async (req, res) => {
  try {
    const {
      employeeName,
      email,
      department,
      position,
      joiningDate,
      probationDays,
      reminderLeadDays,
      employee,
      createdBy,
    } = req.body;

    if (!employeeName || !joiningDate) {
      return res
        .status(400)
        .json({ message: "employeeName and joiningDate are required" });
    }

    const exists = await Probation.findOne(
      employee ? { employee } : { employeeName, joiningDate: new Date(joiningDate) }
    );
    if (exists) {
      return res
        .status(409)
        .json({ message: "A probation record already exists for this employee" });
    }

    const days = Number(probationDays) || 90;
    const endDate = Probation.computeEndDate(joiningDate, days);
    const probation = new Probation({
      employee: employee || null,
      employeeName,
      email: email || "",
      department: department || "",
      position: position || "",
      joiningDate: new Date(joiningDate),
      probationDays: days,
      endDate,
      reminderLeadDays:
        reminderLeadDays === undefined ? 7 : Number(reminderLeadDays),
      createdBy: createdBy || "HR",
      history: [{ action: "created", endDate, by: createdBy || "HR" }],
    });
    await probation.save();
    res.status(201).json({ message: "Probation created", probation });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/probations/init-all
// Create probation records for every Employee that doesn't have one yet,
// deriving the end date from the employee's joining date.
exports.initAllEmployees = async (req, res) => {
  try {
    const defaultDays = Number(req.body?.probationDays) || 90;
    const employees = await Employee.find(
      {},
      "employeeName email department position date"
    );
    const existing = await Probation.find({}, "employee employeeName");
    const haveByEmp = new Set(
      existing.map((p) => (p.employee ? String(p.employee) : null)).filter(Boolean)
    );
    const haveByName = new Set(existing.map((p) => p.employeeName));

    const docs = [];
    let skippedNoDate = 0;
    for (const e of employees) {
      if (haveByEmp.has(String(e._id)) || haveByName.has(e.employeeName)) continue;
      const joiningDate = parseJoinDate(e.date);
      if (!joiningDate) {
        skippedNoDate += 1;
        continue;
      }
      const endDate = Probation.computeEndDate(joiningDate, defaultDays);
      docs.push({
        employee: e._id,
        employeeName: e.employeeName,
        email: e.email || "",
        department: e.department || "",
        position: e.position || "",
        joiningDate,
        probationDays: defaultDays,
        endDate,
        reminderLeadDays: 7,
        createdBy: "HR",
        history: [{ action: "created", endDate, by: "HR" }],
      });
    }
    if (docs.length) await Probation.insertMany(docs);

    res.status(200).json({
      message: `Initialized ${docs.length} probation record(s)`,
      created: docs.length,
      skipped: employees.length - docs.length,
      skippedNoDate,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/probations/:id/confirm — mark the employee as confirmed.
exports.confirmProbation = async (req, res) => {
  try {
    const { note, by } = req.body;
    const probation = await Probation.findById(req.params.id);
    if (!probation) return res.status(404).json({ message: "Probation not found" });

    probation.status = "Confirmed";
    probation.decidedAt = new Date();
    probation.decisionNote = note || "";
    probation.history.push({
      action: "confirmed",
      by: by || "HR",
      note: note || "",
      endDate: probation.endDate,
    });
    await probation.save();

    if (probation.email) {
      try {
        await sendEmail({
          to: probation.email,
          subject: "You've been confirmed 🎉",
          text: `Hi ${probation.employeeName}, congratulations — your probation is complete and your employment is now confirmed. Welcome aboard for the long run!`,
          html: `<p>Hi ${probation.employeeName},</p><p>Congratulations — your probation is complete and your employment is now <strong>confirmed</strong>. Welcome aboard for the long run! 🎉</p>`,
        });
      } catch (err) {
        logger.error(`Probation confirmation email failed: ${err.message}`);
      }
    }

    res.status(200).json({ message: "Probation confirmed", probation });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/probations/:id/extend — add days and reset the reminder.
// Body: { addDays, note?, by? }
exports.extendProbation = async (req, res) => {
  try {
    const addDays = Number(req.body.addDays);
    if (!addDays || addDays <= 0) {
      return res
        .status(400)
        .json({ message: "addDays must be a positive number" });
    }
    const probation = await Probation.findById(req.params.id);
    if (!probation) return res.status(404).json({ message: "Probation not found" });

    probation.probationDays += addDays;
    probation.recomputeEndDate();
    probation.status = "Extended";
    // New cycle → allow the reminder to fire again for the new end date.
    probation.reminderSentFor = null;
    probation.history.push({
      action: "extended",
      by: req.body.by || "HR",
      note: req.body.note || "",
      addedDays: addDays,
      endDate: probation.endDate,
    });
    await probation.save();

    if (probation.email) {
      try {
        await sendEmail({
          to: probation.email,
          subject: "Your probation period has been extended",
          text: `Hi ${probation.employeeName}, your probation has been extended by ${addDays} day(s). Your new review date is ${probation.endDate.toDateString()}.`,
          html: `<p>Hi ${probation.employeeName},</p><p>Your probation has been extended by <strong>${addDays} day(s)</strong>. Your new review date is <strong>${probation.endDate.toDateString()}</strong>.</p>`,
        });
      } catch (err) {
        logger.error(`Probation extension email failed: ${err.message}`);
      }
    }

    res.status(200).json({ message: "Probation extended", probation });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/probations/:id/terminate — mark as not confirmed / let go.
exports.terminateProbation = async (req, res) => {
  try {
    const { note, by } = req.body;
    const probation = await Probation.findById(req.params.id);
    if (!probation) return res.status(404).json({ message: "Probation not found" });

    probation.status = "Terminated";
    probation.decidedAt = new Date();
    probation.decisionNote = note || "";
    probation.history.push({
      action: "terminated",
      by: by || "HR",
      note: note || "",
      endDate: probation.endDate,
    });
    await probation.save();
    res.status(200).json({ message: "Probation terminated", probation });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/probations/:id
exports.deleteProbation = async (req, res) => {
  try {
    const probation = await Probation.findByIdAndDelete(req.params.id);
    if (!probation) return res.status(404).json({ message: "Probation not found" });
    res.status(200).json({ message: "Probation deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// --- Automation ---------------------------------------------------------
// Email HR about active probations whose end date is within the reminder
// lead window (or already past) so a confirm/extend decision is never missed.
// Idempotent per cycle: `reminderSentFor` is set to the record's end date, so
// a reminder is sent at most once unless the probation is extended (which
// resets it). Returns a summary; safe to call repeatedly.
exports.runProbationReminderSweep = async () => {
  const today = startOfToday();
  const to = reminderRecipient();
  const candidates = await Probation.find({
    status: { $in: ["Active", "Extended"] },
  });

  const dueList = [];
  for (const p of candidates) {
    if (!p.endDate) continue;
    const end = new Date(p.endDate);
    const leadMs = (p.reminderLeadDays || 0) * 24 * 60 * 60 * 1000;
    const withinWindow = end.getTime() - today.getTime() <= leadMs; // due soon or past
    if (!withinWindow) continue;
    // Already reminded for this exact end date?
    if (
      p.reminderSentFor &&
      new Date(p.reminderSentFor).getTime() === end.getTime()
    ) {
      continue;
    }
    dueList.push(p);
  }

  if (!dueList.length) return { scanned: candidates.length, reminded: 0 };

  if (to) {
    try {
      const rows = dueList
        .map((p) => {
          const end = new Date(p.endDate);
          const days = Math.round((end - today) / (1000 * 60 * 60 * 24));
          const when = days < 0 ? `${Math.abs(days)}d overdue` : `in ${days}d`;
          return `• ${p.employeeName}${
            p.department ? ` (${p.department})` : ""
          } — ends ${end.toDateString()} [${when}]`;
        })
        .join("\n");
      await sendEmail({
        to,
        subject: `Probation review due: ${dueList.length} employee(s)`,
        text: `The following employees are reaching the end of their probation period and need a confirm / extend decision:\n\n${rows}`,
        html: `<p>The following employees are reaching the end of their probation period and need a <strong>confirm / extend</strong> decision:</p><ul>${dueList
          .map((p) => {
            const end = new Date(p.endDate);
            const days = Math.round((end - today) / (1000 * 60 * 60 * 24));
            const when = days < 0 ? `${Math.abs(days)}d overdue` : `in ${days}d`;
            return `<li><strong>${p.employeeName}</strong>${
              p.department ? ` (${p.department})` : ""
            } — ends ${end.toDateString()} <em>[${when}]</em></li>`;
          })
          .join("")}</ul>`,
      });
    } catch (err) {
      logger.error(`Probation reminder email failed: ${err.message}`);
      // Don't mark as reminded if the email failed — retry next sweep.
      return { scanned: candidates.length, reminded: 0, emailFailed: true };
    }
  }

  // Mark each reminded probation so we don't re-notify for the same end date.
  const now = new Date();
  for (const p of dueList) {
    p.reminderSentFor = p.endDate;
    p.lastReminderSentAt = now;
    await p.save();
  }

  logger.info(`Probation reminder sweep: reminded ${dueList.length} employee(s)`);
  return { scanned: candidates.length, reminded: dueList.length };
};

// POST /api/probations/run-reminder-sweep — manual trigger for the sweep.
exports.runReminderSweep = async (req, res) => {
  try {
    const result = await exports.runProbationReminderSweep();
    res.status(200).json({ message: "Probation reminder sweep complete", ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
