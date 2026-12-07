import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchCycles,
  fetchReviewStats,
  createCycle,
  launchCycle,
  closeCycle,
  deleteCycle,
  fetchReviewTasks,
  updateReviewTask,
  runReviewReminderSweep,
  clearTasks,
} from "../../redux/Slices/ReviewCycleSlice";
import styles from "./ReviewCycles.module.css";

const EMPTY = {
  name: "",
  period: "",
  type: "Quarterly",
  audience: "All",
  department: "",
  dueDate: "",
  reminderEveryDays: 5,
  launchNow: false,
};

const TASK_STATUSES = ["Pending", "In Progress", "Submitted", "Completed"];
const pct = (done, total) => (total ? Math.round((done / total) * 100) : 0);

function ReviewCycles() {
  const dispatch = useDispatch();
  const { cycles, tasks, stats, loading, working } = useSelector(
    (state) => state.reviewCycle
  );

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState(null); // cycle whose reviews are shown
  const [notice, setNotice] = useState("");

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  useEffect(() => {
    dispatch(fetchCycles());
    dispatch(fetchReviewStats());
  }, [dispatch]);

  const refresh = () => {
    dispatch(fetchCycles());
    dispatch(fetchReviewStats());
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const res = await dispatch(createCycle({ ...form, createdBy: "HR" }));
    if (createCycle.fulfilled.match(res)) {
      flash(
        form.launchNow
          ? `Launched — ${res.payload.assigned} review(s) created`
          : "Cycle saved as draft"
      );
      setForm(EMPTY);
      setShowForm(false);
      refresh();
    } else {
      flash("Could not create cycle");
    }
  };

  const handleLaunch = async (c) => {
    const res = await dispatch(launchCycle(c._id));
    if (launchCycle.fulfilled.match(res)) {
      flash("Cycle launched & reviews generated");
      refresh();
    } else {
      flash("Launch failed");
    }
  };

  const handleClose = async (c) => {
    await dispatch(closeCycle(c._id));
    refresh();
  };

  const handleDeleteCycle = async (c) => {
    await dispatch(deleteCycle(c._id));
    if (selected?._id === c._id) {
      setSelected(null);
      dispatch(clearTasks());
    }
    dispatch(fetchReviewStats());
  };

  const viewTasks = (c) => {
    setSelected(c);
    dispatch(fetchReviewTasks(c._id));
  };

  const handleStatusChange = (t, status) => {
    dispatch(updateReviewTask({ id: t._id, data: { status } })).then(() =>
      dispatch(fetchReviewStats())
    );
  };

  const handleReviewerBlur = (t, field, value) => {
    if (value === (t[field] || "")) return;
    dispatch(updateReviewTask({ id: t._id, data: { [field]: value } }));
  };

  const handleReminders = async () => {
    const res = await dispatch(runReviewReminderSweep());
    if (runReviewReminderSweep.fulfilled.match(res)) {
      flash(`Sweep: ${res.payload.reminded} reminder(s) sent`);
      refresh();
    } else {
      flash("Sweep failed");
    }
  };

  const overdue = (t) =>
    t.status !== "Completed" && t.dueDate && new Date(t.dueDate) < new Date();

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Review Cycles</h1>
          <p className={styles.subtitle}>
            Schedule performance review cycles. Launching a cycle auto-generates
            one review per targeted employee and tracks reviewer progress; a
            sweep nudges reviewers about pending and overdue reviews.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.ghostBtn} onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Cancel" : "+ New cycle"}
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
            <span className={styles.statValue}>{stats.cycles}</span>
            <span className={styles.statLabel}>Cycles</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.active}</span>
            <span className={styles.statLabel}>Active</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.completed}</span>
            <span className={styles.statLabel}>Completed</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.pending ? styles.warn : ""}`}>
              {stats.pending}
            </span>
            <span className={styles.statLabel}>Pending</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.overdue ? styles.danger : ""}`}>
              {stats.overdue}
            </span>
            <span className={styles.statLabel}>Overdue</span>
          </div>
        </div>
      )}

      {/* Create form */}
      {showForm && (
        <form className={styles.form} onSubmit={handleCreate}>
          <div className={styles.formRow}>
            <input
              type="text"
              placeholder="Cycle name * (e.g. Q4 2026 Review)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <input
              type="text"
              placeholder="Period (e.g. Q4 2026)"
              value={form.period}
              onChange={(e) => setForm({ ...form, period: e.target.value })}
            />
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
            >
              <option>Quarterly</option>
              <option>Half-Yearly</option>
              <option>Annual</option>
              <option>Probation</option>
              <option>Ad-hoc</option>
            </select>
          </div>
          <div className={styles.formRow}>
            <select
              value={form.audience}
              onChange={(e) => setForm({ ...form, audience: e.target.value })}
            >
              <option value="All">All employees</option>
              <option value="Department">One department</option>
            </select>
            {form.audience === "Department" && (
              <input
                type="text"
                placeholder="Department"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              />
            )}
            <label className={styles.fieldLabel}>
              Reviews due
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </label>
            <label className={styles.fieldLabel}>
              Remind every (days)
              <input
                type="number"
                min="1"
                value={form.reminderEveryDays}
                onChange={(e) =>
                  setForm({ ...form, reminderEveryDays: e.target.value })
                }
              />
            </label>
          </div>
          <div className={styles.formBottom}>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={form.launchNow}
                onChange={(e) => setForm({ ...form, launchNow: e.target.checked })}
              />
              Launch now & generate reviews
            </label>
            <button type="submit" className={styles.submitBtn} disabled={working}>
              {form.launchNow ? "Create & launch" : "Save draft"}
            </button>
          </div>
        </form>
      )}

      {/* Cycles table */}
      {loading ? (
        <p>Loading...</p>
      ) : cycles.length === 0 ? (
        <p className={styles.muted}>No review cycles yet. Create one to get started.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Cycle</th>
              <th>Audience</th>
              <th>Due</th>
              <th>Status</th>
              <th>Completed</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {cycles.map((c) => (
              <tr
                key={c._id}
                className={selected?._id === c._id ? styles.selectedRow : ""}
              >
                <td>
                  <div className={styles.polTitle}>{c.name}</div>
                  <div className={styles.polSub}>
                    {c.type}
                    {c.period ? ` · ${c.period}` : ""}
                  </div>
                </td>
                <td>
                  {c.audience === "Department" ? c.department || "Dept" : "All"}
                </td>
                <td>{c.dueDate ? new Date(c.dueDate).toLocaleDateString() : "—"}</td>
                <td>
                  <span className={`${styles.badge} ${styles["st_" + c.status]}`}>
                    {c.status}
                  </span>
                </td>
                <td>
                  {c.total ? (
                    <div className={styles.progressWrap}>
                      <div className={styles.progressBar}>
                        <div
                          className={styles.progressFill}
                          style={{ width: `${pct(c.completed, c.total)}%` }}
                        />
                      </div>
                      <span className={styles.progressLabel}>
                        {c.completed}/{c.total}
                      </span>
                    </div>
                  ) : (
                    <span className={styles.muted}>—</span>
                  )}
                </td>
                <td>
                  <div className={styles.actions}>
                    {c.status !== "Closed" && (
                      <button className={styles.pubBtn} onClick={() => handleLaunch(c)}>
                        {c.status === "Active" ? "Re-sync" : "Launch"}
                      </button>
                    )}
                    {c.total > 0 && (
                      <button className={styles.viewBtn} onClick={() => viewTasks(c)}>
                        Track
                      </button>
                    )}
                    {c.status === "Active" && (
                      <button
                        className={styles.archiveBtn}
                        onClick={() => handleClose(c)}
                      >
                        Close
                      </button>
                    )}
                    <button
                      className={styles.delBtn}
                      title="Delete"
                      onClick={() => handleDeleteCycle(c)}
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

      {/* Review tracking */}
      {selected && (
        <div className={styles.ackPanel}>
          <div className={styles.ackHead}>
            <h3>Reviews — {selected.name}</h3>
            <button
              className={styles.closeBtn}
              onClick={() => {
                setSelected(null);
                dispatch(clearTasks());
              }}
            >
              ✕
            </button>
          </div>
          {tasks.length === 0 ? (
            <p className={styles.muted}>No reviews for this cycle.</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Reviewer</th>
                  <th>Due</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => (
                  <tr key={t._id}>
                    <td>
                      <div className={styles.polTitle}>{t.employeeName}</div>
                      <div className={styles.polSub}>{t.department || "—"}</div>
                    </td>
                    <td>
                      <input
                        className={styles.inlineInput}
                        type="text"
                        placeholder="Reviewer name"
                        defaultValue={t.reviewerName || ""}
                        onBlur={(e) =>
                          handleReviewerBlur(t, "reviewerName", e.target.value)
                        }
                      />
                      <input
                        className={styles.inlineInput}
                        type="email"
                        placeholder="Reviewer email"
                        defaultValue={t.reviewerEmail || ""}
                        onBlur={(e) =>
                          handleReviewerBlur(t, "reviewerEmail", e.target.value)
                        }
                      />
                    </td>
                    <td className={overdue(t) ? styles.danger : ""}>
                      {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : "—"}
                      {overdue(t) && <div className={styles.overdueTag}>Overdue</div>}
                    </td>
                    <td>
                      <select
                        className={`${styles.statusSelect} ${
                          styles["sel_" + t.status.replace(/\s/g, "")]
                        }`}
                        value={t.status}
                        onChange={(e) => handleStatusChange(t, e.target.value)}
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

export default ReviewCycles;
