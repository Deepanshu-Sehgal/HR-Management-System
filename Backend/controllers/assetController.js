const Asset = require("../models/Asset");
const { sendEmail } = require("../utils/email");
const logger = require("../utils/logger");

// Resolve where overdue-return reminders should be delivered. Falls back
// through env-configured HR inboxes so the sweep always has a recipient.
const reminderRecipient = () =>
  process.env.ASSET_REMINDER_EMAIL ||
  process.env.EMAIL_FROM ||
  process.env.EMAIL_USER ||
  "";

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Generate a sequential, human-friendly asset tag (AST-1001, AST-1002, ...).
async function nextAssetTag() {
  const last = await Asset.findOne({ assetTag: /^AST-/ })
    .sort({ createdAt: -1 })
    .select("assetTag");
  const lastNum =
    last && last.assetTag ? parseInt(last.assetTag.split("-")[1], 10) : 1000;
  return `AST-${(isNaN(lastNum) ? 1000 : lastNum) + 1}`;
}

// GET /api/assets
exports.getAssets = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;
    const assets = await Asset.find(filter).sort({ createdAt: -1 });
    res.status(200).json(assets);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/assets/stats
exports.getStats = async (req, res) => {
  try {
    const all = await Asset.find();
    const today = startOfToday();
    const stats = {
      total: all.length,
      available: all.filter((a) => a.status === "Available").length,
      assigned: all.filter((a) => a.status === "Assigned").length,
      retired: all.filter((a) => a.status === "Retired").length,
      lost: all.filter((a) => a.status === "Lost").length,
      overdue: all.filter(
        (a) => a.status === "Assigned" && a.dueDate && new Date(a.dueDate) < today
      ).length,
    };
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// POST /api/assets
exports.createAsset = async (req, res) => {
  try {
    const { name, category, serialNumber, notes, createdBy } = req.body;
    if (!name) return res.status(400).json({ message: "name is required" });

    const asset = new Asset({
      assetTag: await nextAssetTag(),
      name,
      category,
      serialNumber: serialNumber || "",
      notes: notes || "",
      createdBy: createdBy || "HR",
      history: [{ action: "created", by: createdBy || "HR" }],
    });
    await asset.save();
    res.status(201).json({ message: "Asset created", asset });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/assets/:id/assign
// Body: { assignedTo, assignedEmail?, assignedDepartment?, dueDate?,
//         assignedEmployee?, by? }
exports.assignAsset = async (req, res) => {
  try {
    const {
      assignedTo,
      assignedEmail,
      assignedDepartment,
      dueDate,
      assignedEmployee,
      by,
    } = req.body;
    if (!assignedTo) {
      return res.status(400).json({ message: "assignedTo is required" });
    }
    const asset = await Asset.findById(req.params.id);
    if (!asset) return res.status(404).json({ message: "Asset not found" });
    if (asset.status === "Retired" || asset.status === "Lost") {
      return res
        .status(400)
        .json({ message: `Cannot assign a ${asset.status.toLowerCase()} asset` });
    }

    asset.status = "Assigned";
    asset.assignedTo = assignedTo;
    asset.assignedEmail = assignedEmail || "";
    asset.assignedDepartment = assignedDepartment || "";
    asset.assignedEmployee = assignedEmployee || null;
    asset.assignedAt = new Date();
    asset.dueDate = dueDate ? new Date(dueDate) : undefined;
    asset.returnedAt = undefined;
    // New assignment → allow the overdue reminder to fire again.
    asset.reminderSentFor = null;
    asset.history.push({
      action: "assigned",
      by: by || "HR",
      employeeName: assignedTo,
      dueDate: asset.dueDate,
    });
    await asset.save();

    if (asset.assignedEmail) {
      try {
        await sendEmail({
          to: asset.assignedEmail,
          subject: `Asset assigned to you: ${asset.name} (${asset.assetTag})`,
          text: `Hi ${assignedTo}, ${asset.name} (${asset.assetTag}${
            asset.serialNumber ? `, S/N ${asset.serialNumber}` : ""
          }) has been assigned to you.${
            asset.dueDate
              ? ` Please return it by ${asset.dueDate.toDateString()}.`
              : ""
          } Please keep it in good condition.`,
          html: `<p>Hi ${assignedTo},</p><p><strong>${asset.name}</strong> (${asset.assetTag}${
            asset.serialNumber ? `, S/N ${asset.serialNumber}` : ""
          }) has been assigned to you.${
            asset.dueDate
              ? ` Please return it by <strong>${asset.dueDate.toDateString()}</strong>.`
              : ""
          }</p>`,
        });
      } catch (err) {
        logger.error(`Asset assignment email failed: ${err.message}`);
      }
    }

    res.status(200).json({ message: "Asset assigned", asset });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/assets/:id/return — return the asset to the available pool.
exports.returnAsset = async (req, res) => {
  try {
    const { note, by } = req.body;
    const asset = await Asset.findById(req.params.id);
    if (!asset) return res.status(404).json({ message: "Asset not found" });
    if (asset.status !== "Assigned") {
      return res.status(400).json({ message: "Asset is not currently assigned" });
    }

    asset.history.push({
      action: "returned",
      by: by || "HR",
      employeeName: asset.assignedTo,
      note: note || "",
    });
    asset.status = "Available";
    asset.assignedTo = "";
    asset.assignedEmail = "";
    asset.assignedDepartment = "";
    asset.assignedEmployee = null;
    asset.assignedAt = undefined;
    asset.dueDate = undefined;
    asset.returnedAt = new Date();
    asset.reminderSentFor = null;
    await asset.save();
    res.status(200).json({ message: "Asset returned", asset });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/assets/:id/retire — take the asset out of service.
// Body: { lost?, note?, by? }
exports.retireAsset = async (req, res) => {
  try {
    const { lost, note, by } = req.body;
    const asset = await Asset.findById(req.params.id);
    if (!asset) return res.status(404).json({ message: "Asset not found" });

    asset.status = lost ? "Lost" : "Retired";
    asset.history.push({
      action: lost ? "lost" : "retired",
      by: by || "HR",
      employeeName: asset.assignedTo,
      note: note || "",
    });
    asset.assignedTo = "";
    asset.assignedEmail = "";
    asset.assignedDepartment = "";
    asset.assignedEmployee = null;
    asset.assignedAt = undefined;
    asset.dueDate = undefined;
    asset.reminderSentFor = null;
    await asset.save();
    res.status(200).json({ message: `Asset ${asset.status.toLowerCase()}`, asset });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/assets/:id
exports.deleteAsset = async (req, res) => {
  try {
    const asset = await Asset.findByIdAndDelete(req.params.id);
    if (!asset) return res.status(404).json({ message: "Asset not found" });
    res.status(200).json({ message: "Asset deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// --- Automation ---------------------------------------------------------
// Email HR a digest of assigned assets whose return due date has passed.
// Idempotent per assignment: `reminderSentFor` is set to the asset's due
// date so a reminder is sent at most once unless the asset is reassigned
// (which resets it). Returns a summary; safe to call repeatedly.
exports.runAssetReminderSweep = async () => {
  const today = startOfToday();
  const to = reminderRecipient();
  const assigned = await Asset.find({
    status: "Assigned",
    dueDate: { $lt: today },
  });

  const dueList = assigned.filter(
    (a) =>
      !a.reminderSentFor ||
      new Date(a.reminderSentFor).getTime() !== new Date(a.dueDate).getTime()
  );

  if (!dueList.length) return { scanned: assigned.length, reminded: 0 };

  if (to) {
    try {
      const rows = dueList
        .map((a) => {
          const days = Math.round(
            (today - new Date(a.dueDate)) / (1000 * 60 * 60 * 24)
          );
          return `• ${a.assetTag} ${a.name} — ${a.assignedTo || "?"} (${days}d overdue, was due ${new Date(
            a.dueDate
          ).toDateString()})`;
        })
        .join("\n");
      await sendEmail({
        to,
        subject: `Asset returns overdue: ${dueList.length} item(s)`,
        text: `The following company assets are past their return due date and are still assigned:\n\n${rows}`,
        html: `<p>The following company assets are past their return due date and are still assigned:</p><ul>${dueList
          .map((a) => {
            const days = Math.round(
              (today - new Date(a.dueDate)) / (1000 * 60 * 60 * 24)
            );
            return `<li><strong>${a.assetTag}</strong> ${a.name} — ${
              a.assignedTo || "?"
            } <em>(${days}d overdue, was due ${new Date(
              a.dueDate
            ).toDateString()})</em></li>`;
          })
          .join("")}</ul>`,
      });
    } catch (err) {
      logger.error(`Asset return reminder email failed: ${err.message}`);
      // Don't mark as reminded if the email failed — retry next sweep.
      return { scanned: assigned.length, reminded: 0, emailFailed: true };
    }
  }

  const now = new Date();
  for (const a of dueList) {
    a.reminderSentFor = a.dueDate;
    a.lastReminderSentAt = now;
    await a.save();
  }

  logger.info(`Asset return reminder sweep: reminded on ${dueList.length} item(s)`);
  return { scanned: assigned.length, reminded: dueList.length };
};

// POST /api/assets/run-reminder-sweep — manual trigger for the sweep.
exports.runReminderSweep = async (req, res) => {
  try {
    const result = await exports.runAssetReminderSweep();
    res.status(200).json({ message: "Asset reminder sweep complete", ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
