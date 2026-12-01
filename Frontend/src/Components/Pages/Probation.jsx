import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchProbations,
  fetchProbationStats,
  createProbation,
  initAllProbations,
  confirmProbation,
  extendProbation,
  terminateProbation,
  deleteProbation,
  runProbationReminderSweep,
} from "../../redux/Slices/ProbationSlice";
import styles from "./Probation.module.css";

const EMPTY = {
  employeeName: "",
  email: "",
  department: "",
  position: "",
  joiningDate: "",
  probationDays: 90,
  reminderLeadDays: 7,
};

// Whole-day difference between an end date and today.
const daysLeft = (end) => {
  if (!end) return null;
  const d = new Date(end);
  d.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d - today) / (1000 * 60 * 60 * 24));
};

function Probation() {
  const dispatch = useDispatch();
  const { items, stats, loading, working } = useSelector(
    (state) => state.probation
  );

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notice, setNotice] = useState("");
  const [extend, setExtend] = useState(null); // probation being extended
  const [extendVal, setExtendVal] = useState({ addDays: 30, note: "" });

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  useEffect(() => {
    dispatch(fetchProbations());
    dispatch(fetchProbationStats());
  }, [dispatch]);

  const refresh = () => {
    dispatch(fetchProbations());
    dispatch(fetchProbationStats());
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((p) => {
      if (statusFilter === "Active") {
        if (p.status !== "Active" && p.status !== "Extended") return false;
      } else if (statusFilter !== "All" && p.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (p.employeeName || "").toLowerCase().includes(q) ||
        (p.department || "").toLowerCase().includes(q) ||
        (p.position || "").toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.employeeName.trim() || !form.joiningDate) return;
    const res = await dispatch(createProbation({ ...form, createdBy: "HR" }));
    if (createProbation.fulfilled.match(res)) {
      flash("Probation record created");
      dispatch(fetchProbationStats());
      setForm(EMPTY);
      setShowForm(false);
    } else {
      flash(res.error?.message || "Could not create record");
    }
  };

  const handleInitAll = async () => {
    const res = await dispatch(initAllProbations());
    if (initAllProbations.fulfilled.match(res)) {
      flash(res.payload.message);
      refresh();
    } else {
      flash("Init failed");
    }
  };

  const handleReminders = async () => {
    const res = await dispatch(runProbationReminderSweep());
    if (runProbationReminderSweep.fulfilled.match(res)) {
      flash(`Reminder sweep: ${res.payload.reminded} employee(s) flagged to HR`);
      dispatch(fetchProbationStats());
    } else {
      flash("Reminder sweep failed");
    }
  };

  const handleConfirm = async (p) => {
    await dispatch(confirmProbation({ id: p._id, note: "" }));
    dispatch(fetchProbationStats());
  };

  const handleTerminate = async (p) => {
    await dispatch(terminateProbation({ id: p._id, note: "" }));
    dispatch(fetchProbationStats());
  };

  const handleDelete = async (p) => {
    await dispatch(deleteProbation(p._id));
    dispatch(fetchProbationStats());
  };

  const submitExtend = async () => {
    const addDays = Number(extendVal.addDays);
    if (!addDays || addDays <= 0) {
      flash("Enter a positive number of days");
      return;
    }
    const res = await dispatch(
      extendProbation({ id: extend._id, addDays, note: extendVal.note })
    );
    if (extendProbation.fulfilled.match(res)) {
      flash("Probation extended");
      dispatch(fetchProbationStats());
      setExtend(null);
      setExtendVal({ addDays: 30, note: "" });
    } else {
      flash("Extension failed");
    }
  };

  const endBadge = (p) => {
    if (p.status === "Confirmed")
      return <span className={`${styles.badge} ${styles.bConfirmed}`}>Confirmed</span>;
    if (p.status === "Terminated")
      return <span className={`${styles.badge} ${styles.bTerminated}`}>Terminated</span>;
    const n = daysLeft(p.endDate);
    if (n == null) return <span className={styles.muted}>—</span>;
    if (n < 0)
      return <span className={`${styles.badge} ${styles.bOverdue}`}>{Math.abs(n)}d overdue</span>;
    const within = n <= (p.reminderLeadDays || 7);
    return (
      <span className={`${styles.badge} ${within ? styles.bSoon : styles.bActive}`}>
        {n === 0 ? "ends today" : `in ${n}d`}
      </span>
    );
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Probation Tracking</h1>
          <p className={styles.subtitle}>
            Track every new hire's probation window from their joining date. HR
            is reminded automatically before each period ends — confirm, extend,
            or close the decision in one click.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.ghostBtn} onClick={handleInitAll}>
            👥 Init from employees
          </button>
          <button className={styles.ghostBtn} onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Cancel" : "+ Add record"}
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
            <span className={styles.statValue}>{stats.active}</span>
            <span className={styles.statLabel}>On Probation</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.dueSoon ? styles.warn : ""}`}>
              {stats.dueSoon}
            </span>
            <span className={styles.statLabel}>Due Soon</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.overdue ? styles.danger : ""}`}>
              {stats.overdue}
            </span>
            <span className={styles.statLabel}>Overdue</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.confirmed}</span>
            <span className={styles.statLabel}>Confirmed</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.terminated}</span>
            <span className={styles.statLabel}>Terminated</span>
          </div>
        </div>
      )}

      {/* Create form */}
      {showForm && (
        <form className={styles.form} onSubmit={handleCreate}>
          <input
            type="text"
            placeholder="Employee name *"
            value={form.employeeName}
            onChange={(e) => setForm({ ...form, employeeName: e.target.value })}
            required
          />
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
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
          <label className={styles.fieldLabel}>
            Joining date
            <input
              type="date"
              value={form.joiningDate}
              onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              required
            />
          </label>
          <label className={styles.fieldLabel}>
            Probation (days)
            <input
              type="number"
              min="1"
              value={form.probationDays}
              onChange={(e) => setForm({ ...form, probationDays: e.target.value })}
            />
          </label>
          <label className={styles.fieldLabel}>
            Remind lead (days)
            <input
              type="number"
              min="0"
              value={form.reminderLeadDays}
              onChange={(e) => setForm({ ...form, reminderLeadDays: e.target.value })}
            />
          </label>
          <button type="submit" className={styles.submitBtn}>
            Create
          </button>
        </form>
      )}

      {/* Controls */}
      {items.length > 0 && (
        <div className={styles.controls}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="🔍 Search name, position, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className={styles.filterSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Active">On probation</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Terminated">Terminated</option>
          </select>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <p>Loading...</p>
      ) : visible.length === 0 ? (
        <p className={styles.muted}>
          {items.length === 0
            ? 'No probation records yet. Use "Init from employees" or add one manually.'
            : "No records match your filters."}
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Employee</th>
              <th>Department</th>
              <th>Joined</th>
              <th>Ends</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => {
              const decided = p.status === "Confirmed" || p.status === "Terminated";
              return (
                <tr key={p._id}>
                  <td>
                    <div className={styles.empName}>{p.employeeName}</div>
                    {p.position && <div className={styles.empSub}>{p.position}</div>}
                  </td>
                  <td>{p.department || "—"}</td>
                  <td>
                    {p.joiningDate
                      ? new Date(p.joiningDate).toLocaleDateString()
                      : "—"}
                  </td>
                  <td>
                    <div>
                      {p.endDate ? new Date(p.endDate).toLocaleDateString() : "—"}
                    </div>
                    <div className={styles.cap}>{p.probationDays}d</div>
                  </td>
                  <td>{endBadge(p)}</td>
                  <td>
                    <div className={styles.actions}>
                      {!decided && (
                        <>
                          <button
                            className={styles.confirmBtn}
                            onClick={() => handleConfirm(p)}
                          >
                            Confirm
                          </button>
                          <button
                            className={styles.extendBtn}
                            onClick={() => {
                              setExtend(p);
                              setExtendVal({ addDays: 30, note: "" });
                            }}
                          >
                            Extend
                          </button>
                          <button
                            className={styles.terminateBtn}
                            onClick={() => handleTerminate(p)}
                          >
                            Terminate
                          </button>
                        </>
                      )}
                      <button
                        className={styles.delBtn}
                        title="Delete"
                        onClick={() => handleDelete(p)}
                      >
                        ✕
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {/* Extend modal */}
      {extend && (
        <div className={styles.overlay} onClick={() => setExtend(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3>Extend {extend.employeeName}'s probation</h3>
            <p className={styles.modalHint}>
              Adds days to the current period and resets the reminder. Current
              end:{" "}
              {extend.endDate
                ? new Date(extend.endDate).toLocaleDateString()
                : "—"}
            </p>
            <label className={styles.fieldLabel}>
              Extend by (days)
              <input
                type="number"
                min="1"
                value={extendVal.addDays}
                onChange={(e) =>
                  setExtendVal({ ...extendVal, addDays: e.target.value })
                }
              />
            </label>
            <input
              type="text"
              placeholder="Note (optional)"
              value={extendVal.note}
              onChange={(e) => setExtendVal({ ...extendVal, note: e.target.value })}
            />
            <div className={styles.modalActions}>
              <button className={styles.ghostBtn} onClick={() => setExtend(null)}>
                Cancel
              </button>
              <button className={styles.addBtn} onClick={submitExtend}>
                Extend
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Probation;
