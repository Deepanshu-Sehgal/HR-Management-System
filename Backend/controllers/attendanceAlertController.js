const AttendanceAlert = require("../models/AttendanceAlert");
const Employee = require("../models/Employee");
const { sendEmail } = require("../utils/email");
const logger = require("../utils/logger");

// --- Configurable thresholds (env-overridable) --------------------------
const cfg = () => ({
  windowDays: parseInt(process.env.ATTENDANCE_WINDOW_DAYS, 10) || 30,
  absenceStreak: parseInt(process.env.ATTENDANCE_ABSENCE_STREAK, 10) || 3,
  lateAfter: process.env.ATTENDANCE_LATE_AFTER || "09:30",
  lateCount: parseInt(process.env.ATTENDANCE_LATE_COUNT, 10) || 3,
  minPercent: parseFloat(process.env.ATTENDANCE_MIN_PERCENT) || 75,
  minElapsed: parseInt(process.env.ATTENDANCE_MIN_ELAPSED, 10) || 5,
});

const reminderRecipient = () =>
  process.env.ATTENDANCE_ALERT_EMAIL ||
  process.env.EMAIL_FROM ||
  process.env.EMAIL_USER ||
  "";

// Date key "YYYY-MM-DD" matching how attendance records are stored
// (new Date().toISOString().slice(0,10)).
const dateKey = (d) => d.toISOString().slice(0, 10);
const monthKey = (d) => d.toISOString().slice(0, 7);
const isWeekend = (d) => {
  const day = d.getUTCDay();
  return day === 0 || day === 6;
};

// Parse "HH:MM AM/PM" (or 24h "HH:MM") into minutes since midnight, or null.
function parseTimeToMinutes(str) {
  if (!str || typeof str !== "string") return null;
  const m = str.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return null;
  let hour = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const mer = m[3] ? m[3].toUpperCase() : null;
  if (mer === "PM" && hour !== 12) hour += 12;
  if (mer === "AM" && hour === 12) hour = 0;
  if (hour > 23 || min > 59) return null;
  return hour * 60 + min;
}

const round1 = (n) => Math.round(n * 10) / 10;

const severityFor = (type, metric) => {
  if (type === "low-attendance") {
    if (metric < 50) return "high";
    if (metric < 65) return "medium";
    return "low";
  }
  // absence streak / lateness count: bigger is worse
  return metric >= 5 ? "high" : "medium";
};

// Core detection: scan every employee's attendanceRecords and return a flat
// list of anomaly objects (not persisted). Pure/stateless.
function computeAnomalies(employees) {
  const c = cfg();
  const lateAfterMin = parseTimeToMinutes(c.lateAfter) ?? 9 * 60 + 30;
  const today = new Date();
  const todayKey = dateKey(today);
  const curMonth = monthKey(today);

  const windowKeys = new Set();
  for (let i = 1; i <= c.windowDays; i++) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    windowKeys.add(dateKey(d));
  }

  const anomalies = [];

  for (const e of employees) {
    const records = Array.isArray(e.attendanceRecords) ? e.attendanceRecords : [];
    if (!records.length) continue; // never-tracked employees aren't flagged
    const byDate = new Map();
    records.forEach((r) => {
      if (r && r.date) byDate.set(r.date, r);
    });

    const base = {
      employee: e._id,
      employeeId: e.employeeId || "",
      employeeName: e.employeeName,
      department: e.department || "",
      email: e.email || "",
      periodKey: curMonth,
    };

    // 1) Consecutive absence — count working days (ending yesterday) with no
    //    punch at all, stopping at the first day that has a record.
    let streak = 0;
    for (let i = 1; i <= c.windowDays; i++) {
      const d = new Date(today);
      d.setUTCDate(d.getUTCDate() - i);
      if (isWeekend(d)) continue;
      if (byDate.has(dateKey(d))) break;
      streak += 1;
    }
    if (streak >= c.absenceStreak) {
      anomalies.push({
        ...base,
        type: "consecutive-absence",
        metric: streak,
        severity: severityFor("consecutive-absence", streak),
        message: `No attendance punch on the last ${streak} working day(s).`,
      });
    }

    // 2) Chronic lateness — late punches within the window.
    let lateDays = 0;
    for (const [date, r] of byDate) {
      if (date === todayKey) continue;
      if (!windowKeys.has(date)) continue;
      const mins = parseTimeToMinutes(r.checkIn);
      if (mins != null && mins > lateAfterMin) lateDays += 1;
    }
    if (lateDays >= c.lateCount) {
      anomalies.push({
        ...base,
        type: "chronic-lateness",
        metric: lateDays,
        severity: severityFor("chronic-lateness", lateDays),
        message: `Clocked in after ${c.lateAfter} on ${lateDays} day(s) in the last ${c.windowDays} days.`,
      });
    }

    // 3) Low monthly attendance — present days vs working days elapsed this
    //    month (up to yesterday).
    let elapsed = 0;
    for (let day = 1; day <= 31; day++) {
      const d = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), day)
      );
      if (d.getUTCMonth() !== today.getUTCMonth()) break; // past month end
      if (dateKey(d) >= todayKey) break; // only days before today
      if (isWeekend(d)) continue;
      elapsed += 1;
    }
    if (elapsed >= c.minElapsed) {
      let present = 0;
      for (const [date, r] of byDate) {
        if (!date.startsWith(curMonth)) continue;
        if (date >= todayKey) continue;
        if (r.status === "Present" || r.status === "Completed") present += 1;
      }
      const pct = round1((present / elapsed) * 100);
      if (pct < c.minPercent) {
        anomalies.push({
          ...base,
          type: "low-attendance",
          metric: pct,
          severity: severityFor("low-attendance", pct),
          message: `Only ${pct}% attendance this month (${present}/${elapsed} working days).`,
        });
      }
    }
  }

  return anomalies;
}

// GET /api/attendance-alerts
exports.getAlerts = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.type) filter.type = req.query.type;
    const alerts = await AttendanceAlert.find(filter).sort({ lastDetectedAt: -1 });
    res.status(200).json(alerts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/attendance-alerts/stats
exports.getStats = async (req, res) => {
  try {
    const all = await AttendanceAlert.find();
    const open = all.filter((a) => a.status === "Open");
    const stats = {
      total: all.length,
      open: open.length,
      acknowledged: all.filter((a) => a.status === "Acknowledged").length,
      resolved: all.filter((a) => a.status === "Resolved").length,
      highSeverity: open.filter((a) => a.severity === "high").length,
      byType: {
        "consecutive-absence": open.filter((a) => a.type === "consecutive-absence").length,
        "chronic-lateness": open.filter((a) => a.type === "chronic-lateness").length,
        "low-attendance": open.filter((a) => a.type === "low-attendance").length,
      },
    };
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// GET /api/attendance-alerts/preview — live recompute without persisting.
exports.previewAnomalies = async (req, res) => {
  try {
    const employees = await Employee.find(
      {},
      "employeeId employeeName department email attendanceRecords"
    );
    const anomalies = computeAnomalies(employees);
    res.status(200).json({ count: anomalies.length, anomalies, config: cfg() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/attendance-alerts/:id/ack
exports.acknowledgeAlert = async (req, res) => {
  try {
    const alert = await AttendanceAlert.findByIdAndUpdate(
      req.params.id,
      { status: "Acknowledged" },
      { new: true }
    );
    if (!alert) return res.status(404).json({ message: "Alert not found" });
    res.status(200).json({ message: "Alert acknowledged", alert });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// PATCH /api/attendance-alerts/:id/resolve
exports.resolveAlert = async (req, res) => {
  try {
    const alert = await AttendanceAlert.findByIdAndUpdate(
      req.params.id,
      { status: "Resolved" },
      { new: true }
    );
    if (!alert) return res.status(404).json({ message: "Alert not found" });
    res.status(200).json({ message: "Alert resolved", alert });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// DELETE /api/attendance-alerts/:id
exports.deleteAlert = async (req, res) => {
  try {
    const alert = await AttendanceAlert.findByIdAndDelete(req.params.id);
    if (!alert) return res.status(404).json({ message: "Alert not found" });
    res.status(200).json({ message: "Alert deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// --- Automation ---------------------------------------------------------
// Detect anomalies, upsert them (idempotent per employee+type+month), then
// email HR a single digest of alerts that are still Open and not yet
// notified. Refreshing an existing alert never reopens one an HR has already
// acknowledged or resolved. Returns a summary; safe to call repeatedly.
exports.runAttendanceAlertSweep = async () => {
  const employees = await Employee.find(
    {},
    "employeeId employeeName department email attendanceRecords"
  );
  const anomalies = computeAnomalies(employees);
  const now = new Date();
  const period = monthKey(now);

  let created = 0;
  for (const a of anomalies) {
    const result = await AttendanceAlert.findOneAndUpdate(
      { employeeId: a.employeeId, type: a.type, periodKey: a.periodKey },
      {
        $set: {
          employee: a.employee,
          employeeName: a.employeeName,
          department: a.department,
          email: a.email,
          severity: a.severity,
          message: a.message,
          metric: a.metric,
          lastDetectedAt: now,
        },
        $setOnInsert: {
          employeeId: a.employeeId,
          type: a.type,
          periodKey: a.periodKey,
          status: "Open",
          notified: false,
          firstDetectedAt: now,
        },
      },
      { upsert: true, new: true, rawResult: true, setDefaultsOnInsert: true }
    );
    if (result.lastErrorObject && !result.lastErrorObject.updatedExisting) {
      created += 1;
    }
  }

  // Notify HR about open, not-yet-notified alerts (new this run or retried).
  const to = reminderRecipient();
  const toNotify = await AttendanceAlert.find({
    periodKey: period,
    status: "Open",
    notified: false,
  }).sort({ severity: 1 });

  let notified = 0;
  if (toNotify.length && to) {
    const label = {
      "consecutive-absence": "Absence",
      "chronic-lateness": "Lateness",
      "low-attendance": "Low attendance",
    };
    try {
      const rows = toNotify
        .map(
          (a) =>
            `• [${a.severity.toUpperCase()}] ${a.employeeName}${
              a.department ? ` (${a.department})` : ""
            } — ${label[a.type]}: ${a.message}`
        )
        .join("\n");
      await sendEmail({
        to,
        subject: `Attendance alerts: ${toNotify.length} employee flag(s)`,
        text: `The attendance monitor flagged the following for review:\n\n${rows}`,
        html: `<p>The attendance monitor flagged the following for review:</p><ul>${toNotify
          .map(
            (a) =>
              `<li><strong>[${a.severity.toUpperCase()}] ${a.employeeName}</strong>${
                a.department ? ` (${a.department})` : ""
              } — ${label[a.type]}: ${a.message}</li>`
          )
          .join("")}</ul>`,
      });
      const ids = toNotify.map((a) => a._id);
      await AttendanceAlert.updateMany(
        { _id: { $in: ids } },
        { $set: { notified: true, notifiedAt: now } }
      );
      notified = toNotify.length;
    } catch (err) {
      logger.error(`Attendance alert digest email failed: ${err.message}`);
    }
  }

  if (anomalies.length || created) {
    logger.info(
      `Attendance alert sweep: ${anomalies.length} anomalies, ${created} new, ${notified} notified`
    );
  }
  return {
    scanned: employees.length,
    anomalies: anomalies.length,
    created,
    notified,
  };
};

// POST /api/attendance-alerts/run-sweep — manual trigger for the sweep.
exports.runSweep = async (req, res) => {
  try {
    const result = await exports.runAttendanceAlertSweep();
    res.status(200).json({ message: "Attendance alert sweep complete", ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
