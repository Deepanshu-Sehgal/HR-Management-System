import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchLeaveBalances,
  fetchLeaveBalanceStats,
  createLeaveBalance,
  initAllLeaveBalances,
  adjustLeaveBalance,
  runLeaveAccrual,
  deleteLeaveBalance,
} from "../../redux/Slices/LeaveBalanceSlice";
import styles from "./LeaveBalances.module.css";

const TYPES = ["Casual", "Sick", "Earned"];

const EMPTY = { employeeName: "", email: "", department: "" };

function LeaveBalances() {
  const dispatch = useDispatch();
  const { items, stats, loading, working } = useSelector(
    (state) => state.leaveBalance
  );

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [adjust, setAdjust] = useState(null); // { id, type }
  const [adjustVal, setAdjustVal] = useState({ delta: "", note: "" });

  useEffect(() => {
    dispatch(fetchLeaveBalances());
    dispatch(fetchLeaveBalanceStats());
  }, [dispatch]);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const refresh = () => {
    dispatch(fetchLeaveBalances());
    dispatch(fetchLeaveBalanceStats());
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (b) =>
        (b.employeeName || "").toLowerCase().includes(q) ||
        (b.department || "").toLowerCase().includes(q)
    );
  }, [items, search]);

  const bucketFor = (b, type) => b.buckets.find((x) => x.type === type);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.employeeName.trim()) return;
    const res = await dispatch(createLeaveBalance({ ...form }));
    if (createLeaveBalance.fulfilled.match(res)) {
      flash("Leave balance created");
      dispatch(fetchLeaveBalanceStats());
      setForm(EMPTY);
      setShowForm(false);
    } else {
      flash(res.error?.message || "Could not create balance");
    }
  };

  const handleInitAll = async () => {
    const res = await dispatch(initAllLeaveBalances());
    if (initAllLeaveBalances.fulfilled.match(res)) {
      flash(res.payload.message);
      refresh();
    } else {
      flash("Init failed");
    }
  };

  const handleAccrual = async () => {
    const res = await dispatch(runLeaveAccrual());
    if (runLeaveAccrual.fulfilled.match(res)) {
      flash(
        `Accrual ${res.payload.monthKey}: ${res.payload.accrued} accrued of ${res.payload.processed} processed`
      );
      refresh();
    } else {
      flash("Accrual failed");
    }
  };

  const submitAdjust = async () => {
    const delta = Number(adjustVal.delta);
    if (!delta) {
      flash("Enter a non-zero amount");
      return;
    }
    const res = await dispatch(
      adjustLeaveBalance({
        id: adjust.id,
        type: adjust.type,
        delta,
        note: adjustVal.note,
      })
    );
    if (adjustLeaveBalance.fulfilled.match(res)) {
      flash("Balance adjusted");
      dispatch(fetchLeaveBalanceStats());
      setAdjust(null);
      setAdjustVal({ delta: "", note: "" });
    } else {
      flash(res.error?.message || "Adjustment failed");
    }
  };

  const handleDelete = async (b) => {
    await dispatch(deleteLeaveBalance(b._id));
    dispatch(fetchLeaveBalanceStats());
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Leave Balances</h1>
          <p className={styles.subtitle}>
            Monthly leave accrues automatically for every employee. Track
            balances, adjust them, and run accrual on demand.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.ghostBtn} onClick={handleInitAll}>
            👥 Init all employees
          </button>
          <button className={styles.ghostBtn} onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Cancel" : "+ Add employee"}
          </button>
          <button className={styles.addBtn} disabled={working} onClick={handleAccrual}>
            {working ? "Running..." : "⏳ Run monthly accrual"}
          </button>
        </div>
      </div>

      {notice && <div className={styles.notice}>{notice}</div>}

      {/* Stats */}
      {stats && (
        <div className={styles.statsRow}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.employees}</span>
            <span className={styles.statLabel}>Employees</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.accruedThisMonth}</span>
            <span className={styles.statLabel}>Accrued This Month</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.pendingAccrual ? styles.warn : ""}`}>
              {stats.pendingAccrual}
            </span>
            <span className={styles.statLabel}>Pending Accrual</span>
          </div>
          {TYPES.map((t) => (
            <div className={styles.stat} key={t}>
              <span className={styles.statValue}>
                {stats.totalsByType?.[t] || 0}
              </span>
              <span className={styles.statLabel}>{t} days</span>
            </div>
          ))}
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
          <button type="submit" className={styles.submitBtn}>
            Create with default policy
          </button>
        </form>
      )}

      {items.length > 0 && (
        <input
          type="text"
          className={styles.searchInput}
          placeholder="🔍 Search name or department..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}

      {/* Table */}
      {loading ? (
        <p>Loading...</p>
      ) : visible.length === 0 ? (
        <p className={styles.muted}>
          {items.length === 0
            ? 'No leave balances yet. Use "Init all employees" or add one manually.'
            : "No balances match your search."}
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Employee</th>
              <th>Department</th>
              {TYPES.map((t) => (
                <th key={t}>{t}</th>
              ))}
              <th>Last Accrual</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((b) => (
              <tr key={b._id}>
                <td>{b.employeeName}</td>
                <td>{b.department || "—"}</td>
                {TYPES.map((t) => {
                  const bk = bucketFor(b, t);
                  return (
                    <td key={t}>
                      {bk ? (
                        <button
                          className={styles.balanceCell}
                          title="Adjust"
                          onClick={() => {
                            setAdjust({ id: b._id, type: t });
                            setAdjustVal({ delta: "", note: "" });
                          }}
                        >
                          {bk.balance}
                          {bk.maxCap ? (
                            <span className={styles.cap}>/{bk.maxCap}</span>
                          ) : null}
                        </button>
                      ) : (
                        <span className={styles.muted}>—</span>
                      )}
                    </td>
                  );
                })}
                <td>
                  {b.lastAccrualKey ? (
                    <span className={styles.badge}>{b.lastAccrualKey}</span>
                  ) : (
                    <span className={styles.muted}>never</span>
                  )}
                </td>
                <td>
                  <button className={styles.delBtn} onClick={() => handleDelete(b)}>
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Adjust modal */}
      {adjust && (
        <div className={styles.overlay} onClick={() => setAdjust(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3>
              Adjust {adjust.type} balance
            </h3>
            <p className={styles.modalHint}>
              Use a negative number to deduct (e.g. −2 for 2 days taken).
            </p>
            <input
              type="number"
              step="0.5"
              placeholder="Days (+ / −)"
              value={adjustVal.delta}
              onChange={(e) => setAdjustVal({ ...adjustVal, delta: e.target.value })}
            />
            <input
              type="text"
              placeholder="Note (optional)"
              value={adjustVal.note}
              onChange={(e) => setAdjustVal({ ...adjustVal, note: e.target.value })}
            />
            <div className={styles.modalActions}>
              <button className={styles.ghostBtn} onClick={() => setAdjust(null)}>
                Cancel
              </button>
              <button className={styles.addBtn} onClick={submitAdjust}>
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LeaveBalances;
