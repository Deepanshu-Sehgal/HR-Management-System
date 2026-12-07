import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchTrainings,
  fetchTrainingStats,
  createTraining,
  assignAllTrainings,
  updateTrainingStatus,
  renewTraining,
  deleteTraining,
  runTrainingReminderSweep,
} from "../../redux/Slices/TrainingSlice";
import styles from "./Trainings.module.css";

const CATEGORIES = [
  "Compliance",
  "Safety",
  "Security",
  "HR Policy",
  "Technical",
  "Onboarding",
  "Other",
];

const EMPTY = {
  employeeName: "",
  email: "",
  department: "",
  courseName: "",
  category: "Compliance",
  dueDate: "",
  renewalMonths: 0,
};

const daysTo = (date) => {
  if (!date) return null;
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d - today) / (1000 * 60 * 60 * 24));
};

function Trainings() {
  const dispatch = useDispatch();
  const { items, stats, loading, working } = useSelector(
    (state) => state.training
  );

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [assignAll, setAssignAll] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [notice, setNotice] = useState("");
  const [complete, setComplete] = useState(null); // training being completed
  const [completeVal, setCompleteVal] = useState({ score: "", certificateId: "" });

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  useEffect(() => {
    dispatch(fetchTrainings());
    dispatch(fetchTrainingStats());
  }, [dispatch]);

  const refresh = () => {
    dispatch(fetchTrainings());
    dispatch(fetchTrainingStats());
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((t) => {
      if (statusFilter !== "All" && t.status !== statusFilter) return false;
      if (categoryFilter !== "All" && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        (t.employeeName || "").toLowerCase().includes(q) ||
        (t.courseName || "").toLowerCase().includes(q) ||
        (t.department || "").toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter, categoryFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.courseName.trim()) return;
    if (assignAll) {
      const res = await dispatch(
        assignAllTrainings({
          courseName: form.courseName,
          category: form.category,
          dueDate: form.dueDate,
          renewalMonths: form.renewalMonths,
          department: form.department || undefined,
        })
      );
      if (assignAllTrainings.fulfilled.match(res)) {
        flash(res.payload.message);
        refresh();
        setForm(EMPTY);
        setShowForm(false);
      } else {
        flash("Bulk assign failed");
      }
      return;
    }
    if (!form.employeeName.trim()) {
      flash("Employee name is required");
      return;
    }
    const res = await dispatch(createTraining({ ...form, createdBy: "HR" }));
    if (createTraining.fulfilled.match(res)) {
      flash("Training assigned");
      dispatch(fetchTrainingStats());
      setForm(EMPTY);
      setShowForm(false);
    } else {
      flash("Could not assign training");
    }
  };

  const handleReminders = async () => {
    const res = await dispatch(runTrainingReminderSweep());
    if (runTrainingReminderSweep.fulfilled.match(res)) {
      flash(
        `Sweep: ${res.payload.lapsed} expired, ${res.payload.reminded} reminder(s) sent`
      );
      refresh();
    } else {
      flash("Sweep failed");
    }
  };

  const handleStart = async (t) => {
    await dispatch(updateTrainingStatus({ id: t._id, data: { status: "In Progress" } }));
    dispatch(fetchTrainingStats());
  };

  const submitComplete = async () => {
    const data = { status: "Completed" };
    if (completeVal.score !== "") data.score = Number(completeVal.score);
    if (completeVal.certificateId) data.certificateId = completeVal.certificateId;
    const res = await dispatch(updateTrainingStatus({ id: complete._id, data }));
    if (updateTrainingStatus.fulfilled.match(res)) {
      flash("Marked complete");
      dispatch(fetchTrainingStats());
      setComplete(null);
      setCompleteVal({ score: "", certificateId: "" });
    } else {
      flash("Update failed");
    }
  };

  const handleRenew = async (t) => {
    await dispatch(renewTraining({ id: t._id }));
    refresh();
  };

  const handleDelete = async (t) => {
    await dispatch(deleteTraining(t._id));
    dispatch(fetchTrainingStats());
  };

  // Due / expiry badge for the row.
  const whenBadge = (t) => {
    if (t.status === "Completed") {
      if (!t.expiresAt)
        return <span className={`${styles.badge} ${styles.bOk}`}>No expiry</span>;
      const n = daysTo(t.expiresAt);
      const cls = n < 0 ? styles.bExpired : n <= 30 ? styles.bSoon : styles.bOk;
      return (
        <span className={`${styles.badge} ${cls}`}>
          {n < 0 ? "expired" : `valid ${n}d`}
        </span>
      );
    }
    if (t.status === "Expired")
      return <span className={`${styles.badge} ${styles.bExpired}`}>expired</span>;
    // Assigned / In Progress → due date
    if (!t.dueDate) return <span className={styles.muted}>—</span>;
    const n = daysTo(t.dueDate);
    const cls = n < 0 ? styles.bExpired : n <= (t.reminderLeadDays || 7) ? styles.bSoon : styles.bDue;
    return (
      <span className={`${styles.badge} ${cls}`}>
        {n < 0 ? `${Math.abs(n)}d overdue` : n === 0 ? "due today" : `due ${n}d`}
      </span>
    );
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Training &amp; Compliance</h1>
          <p className={styles.subtitle}>
            Assign mandatory trainings and certifications, track completion and
            renewal cycles, and let the system remind you when something is due
            or a certification is about to expire.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.ghostBtn} onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Cancel" : "+ Assign training"}
          </button>
          <button className={styles.addBtn} disabled={working} onClick={handleReminders}>
            {working ? "Running..." : "🔔 Run reminders"}
          </button>
        </div>
      </div>

      {notice && <div className={styles.notice}>{notice}</div>}

      {/* Stats */}
      {stats && (
        <div className={styles.statsRow}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.total}</span>
            <span className={styles.statLabel}>Total</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.assigned}</span>
            <span className={styles.statLabel}>In Progress</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.completed}</span>
            <span className={styles.statLabel}>Completed</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.overdue ? styles.danger : ""}`}>
              {stats.overdue}
            </span>
            <span className={styles.statLabel}>Overdue</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.expiringSoon ? styles.warn : ""}`}>
              {stats.expiringSoon}
            </span>
            <span className={styles.statLabel}>Expiring Soon</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.expired ? styles.danger : ""}`}>
              {stats.expired}
            </span>
            <span className={styles.statLabel}>Expired</span>
          </div>
        </div>
      )}

      {/* Assign form */}
      {showForm && (
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.formTop}>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={assignAll}
                onChange={(e) => setAssignAll(e.target.checked)}
              />
              Assign to all employees {assignAll ? "(optionally filter by department)" : ""}
            </label>
          </div>
          <input
            type="text"
            placeholder="Course / training name *"
            value={form.courseName}
            onChange={(e) => setForm({ ...form, courseName: e.target.value })}
            required
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {!assignAll && (
            <>
              <input
                type="text"
                placeholder="Employee name *"
                value={form.employeeName}
                onChange={(e) => setForm({ ...form, employeeName: e.target.value })}
              />
              <input
                type="email"
                placeholder="Employee email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </>
          )}
          <input
            type="text"
            placeholder={assignAll ? "Department (optional — all if blank)" : "Department"}
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          />
          <label className={styles.fieldLabel}>
            Due date
            <input
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            />
          </label>
          <label className={styles.fieldLabel}>
            Renewal (months, 0 = none)
            <input
              type="number"
              min="0"
              value={form.renewalMonths}
              onChange={(e) => setForm({ ...form, renewalMonths: e.target.value })}
            />
          </label>
          <button type="submit" className={styles.submitBtn} disabled={working}>
            {assignAll ? "Assign to all" : "Assign"}
          </button>
        </form>
      )}

      {/* Controls */}
      {items.length > 0 && (
        <div className={styles.controls}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="🔍 Search employee, course, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className={styles.filterSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Assigned">Assigned</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Expired">Expired</option>
          </select>
          <select
            className={styles.filterSelect}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <p>Loading...</p>
      ) : visible.length === 0 ? (
        <p className={styles.muted}>
          {items.length === 0
            ? "No trainings yet. Assign one to get started."
            : "No trainings match your filters."}
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Employee</th>
              <th>Course</th>
              <th>Category</th>
              <th>Due / Expiry</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((t) => (
              <tr key={t._id}>
                <td>
                  <div className={styles.empName}>{t.employeeName}</div>
                  {t.department && <div className={styles.empSub}>{t.department}</div>}
                </td>
                <td>
                  <div>{t.courseName}</div>
                  {t.renewalMonths > 0 && (
                    <div className={styles.empSub}>renews every {t.renewalMonths}mo</div>
                  )}
                </td>
                <td>
                  <span className={styles.catTag}>{t.category}</span>
                </td>
                <td>{whenBadge(t)}</td>
                <td>
                  <span className={`${styles.badge} ${styles["st_" + t.status.replace(/\s/g, "")]}`}>
                    {t.status}
                  </span>
                </td>
                <td>
                  <div className={styles.actions}>
                    {t.status === "Assigned" && (
                      <button className={styles.startBtn} onClick={() => handleStart(t)}>
                        Start
                      </button>
                    )}
                    {(t.status === "Assigned" || t.status === "In Progress") && (
                      <button
                        className={styles.completeBtn}
                        onClick={() => {
                          setComplete(t);
                          setCompleteVal({ score: "", certificateId: "" });
                        }}
                      >
                        Complete
                      </button>
                    )}
                    {(t.status === "Completed" || t.status === "Expired") && (
                      <button className={styles.renewBtn} onClick={() => handleRenew(t)}>
                        Renew
                      </button>
                    )}
                    <button
                      className={styles.delBtn}
                      title="Delete"
                      onClick={() => handleDelete(t)}
                    >
                      ✕
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Complete modal */}
      {complete && (
        <div className={styles.overlay} onClick={() => setComplete(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3>Complete: {complete.courseName}</h3>
            <p className={styles.modalHint}>
              For {complete.employeeName}
              {complete.renewalMonths > 0
                ? ` — renews in ${complete.renewalMonths} month(s), so the next expiry is scheduled automatically.`
                : "."}
            </p>
            <label className={styles.fieldLabel}>
              Score (optional)
              <input
                type="number"
                value={completeVal.score}
                onChange={(e) =>
                  setCompleteVal({ ...completeVal, score: e.target.value })
                }
              />
            </label>
            <input
              type="text"
              placeholder="Certificate ID (optional)"
              value={completeVal.certificateId}
              onChange={(e) =>
                setCompleteVal({ ...completeVal, certificateId: e.target.value })
              }
            />
            <div className={styles.modalActions}>
              <button className={styles.ghostBtn} onClick={() => setComplete(null)}>
                Cancel
              </button>
              <button className={styles.addBtn} onClick={submitComplete}>
                Mark complete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Trainings;
