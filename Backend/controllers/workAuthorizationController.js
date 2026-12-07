const WorkAuthorization = require("../models/WorkAuthorization");
const { sendEmail } = require("../utils/email");
const logger = require("../utils/logger");

const reminderRecipient = () =>
  process.env.WORK_AUTH_REMINDER_EMAIL ||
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

// GET /api/work-authorizations
exports.getAll = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.docType) filter.docType = req.query.docType;
    if (req.query.department) filter.department = req.query.department;
    const docs = await WorkAuthorization.find(filter).sort({ expiryDate: 1 });
    res.status(200).json(docs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/work-authorizations/stats
exports.getStats = async (req, res) => {
  try {
    const all = await WorkAuthorization.find();
    const today = startOfToday();
    const soonMs = 30 * 24 * 60 * 60 * 1000;
    const stats = {
      total: all.length,
      active: all.filter((d) => d.status === "Active").length,
      expiringSoon: all.filter(
        (d) =>
          d.status === "Active" &&
          d.expiryDate &&
          new Date(d.expiryDate) >= today &&
          new Date(d.expiryDate) - today <= soonMs
      ).length,
      expired: all.filter((d) => d.status === "Expired").length,
      renewed: all.filter((d) => d.status === "Renewed").length,
    };
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/work-authorizations
exports.create = async (req, res) => {
  try {
    const {
      employeeName,
      email,
      department,
      docType,
      reference,
      issuer,
      issueDate,
      expiryDate,
      reminderLeadDays,
      employee,
      employeeId,
      notes,
      createdBy,
    } = req.body;

    if (!employeeName || !expiryDate) {
      return res
        .status(400)
        .json({ message: "employeeName and expiryDate are required" });
    }

    const doc = new WorkAuthorization({
      employee: employee || null,
      employeeId: employeeId || "",
      employeeName,
      email: email || "",
      department: department || "",
      docType: docType || "Employment Contract",
      reference: reference || "",
      issuer: issuer || "",
      issueDate: issueDate ? new Date(issueDate) : undefined,
      expiryDate: new Date(expiryDate),
      reminderLeadDays:
        reminderLeadDays === undefined ? 30 : Number(reminderLeadDays),
      notes: notes || "",
      createdBy: createdBy || "HR",
      history: [
        { action: "created", by: createdBy || "HR", expiryDate: new Date(expiryDate) },
      ],
    });
    await doc.save();
    res.status(201).json({ message: "Document created", doc });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/work-authorizations/:id/renew
// Body: { expiryDate, reference?, issueDate?, note?, by? }
exports.renew = async (req, res) => {
  try {
    const { expiryDate, reference, issueDate, note, by } = req.body;
    if (!expiryDate) {
      return res.status(400).json({ message: "A new expiryDate is required" });
    }
    const doc = await WorkAuthorization.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: "Document not found" });

    doc.expiryDate = new Date(expiryDate);
    if (reference !== undefined) doc.reference = reference;
    if (issueDate) doc.issueDate = new Date(issueDate);
    doc.status = "Active";
    doc.reminderSentFor = null; // new cycle → allow reminder again
    doc.history.push({
      action: "renewed",
      by: by || "HR",
      note: note || "",
      expiryDate: doc.expiryDate,
    });
    await doc.save();

    if (doc.email) {
      try {
        await sendEmail({
          to: doc.email,
          subject: `${doc.docType} renewed`,
          text: `Hi ${doc.employeeName}, your ${doc.docType}${
            doc.reference ? ` (${doc.reference})` : ""
          } has been renewed and is now valid until ${doc.expiryDate.toDateString()}.`,
          html: `<p>Hi ${doc.employeeName},</p><p>Your <strong>${doc.docType}</strong>${
            doc.reference ? ` (${doc.reference})` : ""
          } has been renewed and is now valid until <strong>${doc.expiryDate.toDateString()}</strong>.</p>`,
        });
      } catch (err) {
        logger.error(`Work authorization renewal email failed: ${err.message}`);
      }
    }

    res.status(200).json({ message: "Document renewed", doc });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/work-authorizations/:id/cancel
exports.cancel = async (req, res) => {
  try {
    const { note, by } = req.body;
    const doc = await WorkAuthorization.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: "Document not found" });
    doc.status = "Cancelled";
    doc.history.push({ action: "cancelled", by: by || "HR", note: note || "" });
    await doc.save();
    res.status(200).json({ message: "Document cancelled", doc });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/work-authorizations/:id
exports.remove = async (req, res) => {
  try {
    const doc = await WorkAuthorization.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: "Document not found" });
    res.status(200).json({ message: "Document deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// --- Automation ---------------------------------------------------------
// Auto-expire active documents past their expiry, then email HR a single
// digest of active documents expiring within their lead window (or just
// expired). Idempotent per cycle via `reminderSentFor` (the expiry date
// reminded on); renewing a document resets it. Safe to call repeatedly.
exports.runExpiryReminderSweep = async () => {
  const today = startOfToday();
  const to = reminderRecipient();

  // 1) Flip lapsed active documents to Expired.
  const lapsed = await WorkAuthorization.find({
    status: "Active",
    expiryDate: { $lt: today },
  });
  for (const d of lapsed) {
    d.status = "Expired";
    d.history.push({ action: "expired", expiryDate: d.expiryDate });
    d.reminderSentFor = null; // allow the "expired" reminder to fire
    await d.save();
  }

  // 2) Collect documents needing a reminder: active ones within the lead
  //    window, plus the ones we just expired.
  const candidates = await WorkAuthorization.find({
    status: { $in: ["Active", "Expired"] },
    expiryDate: { $ne: null },
  });
  const dueList = candidates.filter((d) => {
    const leadMs = (d.reminderLeadDays || 0) * 24 * 60 * 60 * 1000;
    const within = new Date(d.expiryDate).getTime() - today.getTime() <= leadMs;
    if (!within) return false;
    if (d.status === "Cancelled" || d.status === "Renewed") return false;
    return (
      !d.reminderSentFor ||
      new Date(d.reminderSentFor).getTime() !== new Date(d.expiryDate).getTime()
    );
  });

  if (!dueList.length) return { lapsed: lapsed.length, reminded: 0 };

  if (to) {
    const line = (d) => {
      const n = daysBetween(d.expiryDate, today);
      const when = n < 0 ? `${Math.abs(n)}d expired` : n === 0 ? "expires today" : `in ${n}d`;
      return `• ${d.employeeName}${d.department ? ` (${d.department})` : ""} — ${
        d.docType
      }${d.reference ? ` ${d.reference}` : ""} [${when}, ${new Date(
        d.expiryDate
      ).toDateString()}]`;
    };
    try {
      await sendEmail({
        to,
        subject: `Work authorizations expiring: ${dueList.length} document(s)`,
        text: `The following contracts / visas / permits need attention before they lapse:\n\n${dueList
          .map(line)
          .join("\n")}`,
        html: `<p>The following contracts / visas / permits need attention before they lapse:</p><ul>${dueList
          .map((d) => {
            const n = daysBetween(d.expiryDate, today);
            const when =
              n < 0 ? `${Math.abs(n)}d expired` : n === 0 ? "expires today" : `in ${n}d`;
            return `<li><strong>${d.employeeName}</strong>${
              d.department ? ` (${d.department})` : ""
            } — ${d.docType}${d.reference ? ` ${d.reference}` : ""} <em>[${when}, ${new Date(
              d.expiryDate
            ).toDateString()}]</em></li>`;
          })
          .join("")}</ul>`,
      });
    } catch (err) {
      logger.error(`Work authorization reminder email failed: ${err.message}`);
      return { lapsed: lapsed.length, reminded: 0, emailFailed: true };
    }
  }

  const now = new Date();
  for (const d of dueList) {
    d.reminderSentFor = d.expiryDate;
    d.lastReminderSentAt = now;
    await d.save();
  }

  logger.info(
    `Work authorization sweep: ${lapsed.length} expired, ${dueList.length} reminded`
  );
  return { lapsed: lapsed.length, reminded: dueList.length };
};

// POST /api/work-authorizations/run-reminder-sweep — manual trigger.
exports.runReminderSweep = async (req, res) => {
  try {
    const result = await exports.runExpiryReminderSweep();
    res.status(200).json({ message: "Work authorization sweep complete", ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
