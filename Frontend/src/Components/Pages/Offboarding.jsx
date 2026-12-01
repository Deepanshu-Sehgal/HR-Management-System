import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchOffboardings,
  fetchOffboardingStats,
  createOffboarding,
  updateOffboardingTask,
  addOffboardingTask,
  deleteOffboarding,
  runOffboardingReminderSweep,
} from "../../redux/Slices/OffboardingSlice";
import styles from "./Offboarding.module.css";

const CATEGORIES = ["Access", "IT", "Documentation", "HR", "Finance", "Knowledge"];
const REASONS = ["Resignation", "Termination", "Retirement", "End of Contract", "Other"];

const EMPTY = {
  employeeName: "",
  employeeEmail: "",
  department: "",
  position: "",
  lastWorkingDay: "",
  reason: "Resignation",
};

const taskOverdue = (t) =>
  t.status !== "Done" && t.dueDate && new Date(t.dueDate).getTime() < Date.now();

// Whole-day difference between the last working day and today.
const daysToLwd = (lwd) => {
  if (!lwd) return null;
  const d = new Date(lwd);
  d.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d - today) / (1000 * 60 * 60 * 24));
};

const lwdLabel = (lwd) => {
  const n = daysToLwd(lwd);
  if (n == null) return "";
  if (n === 0) return "Last day today";
  if (n > 0) return `${n}d left`;
  return `Left ${Math.abs(n)}d ago`;
};

function Offboarding() {
  const dispatch = useDispatch();
  const { items, stats, loading, working } = useSelector(
    (state) => state.offboarding
  );

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState(null);
  const [newTask, setNewTask] = useState({ title: "", category: "HR", dueDate: "" });
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  // Filter offboardings by name / position / department (memoized).
  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (o) =>
        (o.employeeName || "").toLowerCase().includes(q) ||
        (o.position || "").toLowerCase().includes(q) ||
        (o.department || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  useEffect(() => {
    dispatch(fetchOffboardings());
    dispatch(fetchOffboardingStats());
  }, [dispatch]);

  // Keep the open drawer in sync with the latest store copy.
  const current = selected
    ? items.find((o) => o._id === selected._id) || selected
    : null;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.employeeName || !form.lastWorkingDay) return;
    await dispatch(createOffboarding({ ...form, createdBy: "HR" }));
    dispatch(fetchOffboardingStats());
    setForm(EMPTY);
    setShowForm(false);
  };

  const handleReminders = async () => {
    const res = await dispatch(runOffboardingReminderSweep());
    if (runOffboardingReminderSweep.fulfilled.match(res)) {
      flash(
        `Reminder sweep: ${res.payload.reminded} sent of ${res.payload.scanned} overdue exit(s)`
      );
      dispatch(fetchOffboardingStats());
    } else {
      flash("Reminder sweep failed");
    }
  };

  // Export the currently-visible (searched) offboardings to CSV.
  const exportCsv = () => {
    const cols = [
      "Employee",
      "Email",
      "Position",
      "Department",
      "Reason",
      "Last Working Day",
      "Status",
      "Progress %",
      "Tasks Done",
      "Total Tasks",
    ];
    const esc = (v) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = visibleItems.map((o) => {
      const total = (o.tasks || []).length;
      const done = (o.tasks || []).filter((t) => t.status === "Done").length;
      return [
        o.employeeName,
        o.employeeEmail || "",
        o.position || "",
        o.department || "",
        o.reason || "",
        o.lastWorkingDay ? new Date(o.lastWorkingDay).toLocaleDateString() : "",
        o.status,
        o.progress,
        done,
        total,
      ];
    });
    const csv = [cols, ...rows].map((r) => r.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `offboardings-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const toggleTask = async (o, task) => {
    await dispatch(
      updateOffboardingTask({
        id: o._id,
        taskId: task._id,
        data: { status: task.status === "Done" ? "Pending" : "Done" },
      })
    );
    dispatch(fetchOffboardingStats());
  };

  const handleAddTask = async (o) => {
    if (!newTask.title.trim()) return;
    await dispatch(addOffboardingTask({ id: o._id, data: newTask }));
    setNewTask({ title: "", category: "HR", dueDate: "" });
    dispatch(fetchOffboardingStats());
  };

  const handleDelete = async (o) => {
    await dispatch(deleteOffboarding(o._id));
    dispatch(fetchOffboardingStats());
    if (selected?._id === o._id) setSelected(null);
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Employee Offboarding</h1>
          <p className={styles.subtitle}>
            Auto-generated exit checklists for a clean handover — asset return,
            access revocation, final settlement, and clearance reminders.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            className={styles.ghostBtn}
            disabled={working}
            onClick={handleReminders}
          >
            {working ? "Running..." : "🔔 Run clearance reminders"}
          </button>
          {items.length > 0 && (
            <button className={styles.exportBtn} onClick={exportCsv}>
              ⬇ Export CSV
            </button>
          )}
          <button className={styles.addBtn} onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Cancel" : "+ New Offboarding"}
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
            <span className={styles.statValue}>{stats.notStarted}</span>
            <span className={styles.statLabel}>Not Started</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.inProgress}</span>
            <span className={styles.statLabel}>In Progress</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.completed}</span>
            <span className={styles.statLabel}>Completed</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.pendingClearance ? styles.danger : ""}`}>
              {stats.pendingClearance}
            </span>
            <span className={styles.statLabel}>Pending Clearance</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.overdueTasks ? styles.danger : ""}`}>
              {stats.overdueTasks}
            </span>
            <span className={styles.statLabel}>Overdue Tasks</span>
          </div>
        </div>
      )}

      {/* Create form */}
      {showForm && (
        <form className={styles.form} onSubmit={handleCreate}>
          <div className={styles.formRow}>
            <input
              type="text"
              placeholder="Employee name *"
              value={form.employeeName}
              onChange={(e) => setForm({ ...form, employeeName: e.target.value })}
              required
            />
            <input
              type="email"
              placeholder="Employee email"
              value={form.employeeEmail}
              onChange={(e) => setForm({ ...form, employeeEmail: e.target.value })}
            />
          </div>
          <div className={styles.formRow}>
            <input
              type="text"
              placeholder="Department"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
            />
            <input
              type="text"
              placeholder="Position"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
            />
          </div>
          <div className={styles.formRow}>
            <select
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={form.lastWorkingDay}
              onChange={(e) => setForm({ ...form, lastWorkingDay: e.target.value })}
              required
            />
          </div>
          <button type="submit" className={styles.submitBtn}>
            Create &amp; generate exit checklist
          </button>
        </form>
      )}

      {/* Search */}
      {items.length > 0 && (
        <input
          type="text"
          className={styles.searchInput}
          placeholder="🔍 Search name, position, or department..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}

      {/* List */}
      {loading ? (
        <p>Loading...</p>
      ) : visibleItems.length === 0 ? (
        <p className={styles.muted}>
          {items.length === 0
            ? "No offboardings yet. Create one to get started."
            : "No offboardings match your search."}
        </p>
      ) : (
        <div className={styles.grid}>
          {visibleItems.map((o) => {
            const days = daysToLwd(o.lastWorkingDay);
            return (
              <div key={o._id} className={styles.card} onClick={() => setSelected(o)}>
                <div className={styles.cardHead}>
                  <strong>{o.employeeName}</strong>
                  <span className={`${styles.badge} ${styles["s_" + o.status.replace(/\s/g, "")]}`}>
                    {o.status}
                  </span>
                </div>
                <div className={styles.cardSub}>
                  {o.position || "—"} · {o.department || "—"}
                </div>
                <div className={styles.cardSub}>
                  {o.reason && <span className={styles.reasonPill}>{o.reason}</span>}
                  <span className={styles.lwdText}>
                    LWD {new Date(o.lastWorkingDay).toLocaleDateString()}
                  </span>
                  {days != null && o.status !== "Completed" && (
                    <span
                      className={`${styles.startPill} ${
                        days < 0 ? styles.startPast : days <= 7 ? styles.startSoon : ""
                      }`}
                    >
                      {lwdLabel(o.lastWorkingDay)}
                    </span>
                  )}
                </div>
                <div className={styles.progressWrap}>
                  <div className={styles.progressBar}>
                    <div className={styles.progressFill} style={{ width: `${o.progress}%` }} />
                  </div>
                  <span className={styles.progressLabel}>{o.progress}%</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail drawer */}
      {current && (
        <div className={styles.overlay} onClick={() => setSelected(null)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHead}>
              <div>
                <h2>{current.employeeName}</h2>
                <p>
                  {current.position || "—"} · {current.department || "—"} ·{" "}
                  {current.reason} · LWD{" "}
                  {new Date(current.lastWorkingDay).toLocaleDateString()}
                </p>
              </div>
              <button className={styles.closeBtn} onClick={() => setSelected(null)}>
                ✕
              </button>
            </div>

            <div className={styles.progressWrap}>
              <div className={styles.progressBar}>
                <div className={styles.progressFill} style={{ width: `${current.progress}%` }} />
              </div>
              <span className={styles.progressLabel}>{current.progress}% complete</span>
            </div>

            <h4>Exit checklist</h4>
            <div className={styles.taskList}>
              {current.tasks.map((t) => (
                <label
                  key={t._id}
                  className={`${styles.task} ${taskOverdue(t) ? styles.taskOverdue : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={t.status === "Done"}
                    onChange={() => toggleTask(current, t)}
                  />
                  <span className={styles.taskBody}>
                    <span className={t.status === "Done" ? styles.taskDone : ""}>
                      {t.title}
                    </span>
                    <span className={styles.taskMeta}>
                      <span className={styles.cat}>{t.category}</span>
                      {t.dueDate && (
                        <span className={taskOverdue(t) ? styles.danger : ""}>
                          due {new Date(t.dueDate).toLocaleDateString()}
                        </span>
                      )}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            <div className={styles.addTask}>
              <input
                type="text"
                placeholder="Add a task..."
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              />
              <select
                value={newTask.category}
                onChange={(e) => setNewTask({ ...newTask, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={newTask.dueDate}
                onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
              />
              <button onClick={() => handleAddTask(current)}>Add</button>
            </div>

            <button className={styles.deleteBtn} onClick={() => handleDelete(current)}>
              Delete offboarding
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Offboarding;
