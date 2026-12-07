import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchWorkAuths,
  fetchWorkAuthStats,
  createWorkAuth,
  renewWorkAuth,
  cancelWorkAuth,
  deleteWorkAuth,
  runWorkAuthReminderSweep,
} from "../../redux/Slices/WorkAuthorizationSlice";
import styles from "./WorkAuthorizations.module.css";

const DOC_TYPES = [
  "Employment Contract",
  "Visa",
  "Work Permit",
  "Residence Permit",
  "ID/Passport",
  "Other",
];

const EMPTY = {
  employeeName: "",
  email: "",
  department: "",
  docType: "Employment Contract",
  reference: "",
  issuer: "",
  issueDate: "",
  expiryDate: "",
  reminderLeadDays: 30,
};

const daysTo = (date) => {
  if (!date) return null;
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d - today) / (1000 * 60 * 60 * 24));
};

function WorkAuthorizations() {
  const dispatch = useDispatch();
  const { items, stats, loading, working } = useSelector(
    (state) => state.workAuth
  );

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [notice, setNotice] = useState("");
  const [renew, setRenew] = useState(null); // doc being renewed
  const [renewVal, setRenewVal] = useState({ expiryDate: "", reference: "", note: "" });

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  useEffect(() => {
    dispatch(fetchWorkAuths());
    dispatch(fetchWorkAuthStats());
  }, [dispatch]);

  const refresh = () => {
    dispatch(fetchWorkAuths());
    dispatch(fetchWorkAuthStats());
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((d) => {
      if (statusFilter !== "All" && d.status !== statusFilter) return false;
      if (typeFilter !== "All" && d.docType !== typeFilter) return false;
      if (!q) return true;
      return (
        (d.employeeName || "").toLowerCase().includes(q) ||
        (d.reference || "").toLowerCase().includes(q) ||
        (d.department || "").toLowerCase().includes(q) ||
        (d.issuer || "").toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter, typeFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.employeeName.trim() || !form.expiryDate) return;
    const res = await dispatch(createWorkAuth({ ...form, createdBy: "HR" }));
    if (createWorkAuth.fulfilled.match(res)) {
      flash("Document added");
      dispatch(fetchWorkAuthStats());
      setForm(EMPTY);
      setShowForm(false);
    } else {
      flash("Could not add document");
    }
  };

  const handleReminders = async () => {
    const res = await dispatch(runWorkAuthReminderSweep());
    if (runWorkAuthReminderSweep.fulfilled.match(res)) {
      flash(
        `Sweep: ${res.payload.lapsed} expired, ${res.payload.reminded} reminder(s) sent`
      );
      refresh();
    } else {
      flash("Sweep failed");
    }
  };

  const submitRenew = async () => {
    if (!renewVal.expiryDate) {
      flash("Pick a new expiry date");
      return;
    }
    const res = await dispatch(
      renewWorkAuth({
        id: renew._id,
        data: {
          expiryDate: renewVal.expiryDate,
          reference: renewVal.reference || undefined,
          note: renewVal.note || undefined,
        },
      })
    );
    if (renewWorkAuth.fulfilled.match(res)) {
      flash("Document renewed");
      dispatch(fetchWorkAuthStats());
      setRenew(null);
      setRenewVal({ expiryDate: "", reference: "", note: "" });
    } else {
      flash("Renewal failed");
    }
  };

  const handleCancel = async (d) => {
    await dispatch(cancelWorkAuth({ id: d._id }));
    dispatch(fetchWorkAuthStats());
  };

  const handleDelete = async (d) => {
    await dispatch(deleteWorkAuth(d._id));
    dispatch(fetchWorkAuthStats());
  };

  const expiryBadge = (d) => {
    if (d.status === "Expired")
      return <span className={`${styles.badge} ${styles.bExpired}`}>expired</span>;
    if (d.status === "Cancelled")
      return <span className={`${styles.badge} ${styles.bCancelled}`}>cancelled</span>;
    if (d.status === "Renewed")
      return <span className={`${styles.badge} ${styles.bOk}`}>renewed</span>;
    const n = daysTo(d.expiryDate);
    if (n == null) return <span className={styles.muted}>—</span>;
    const cls = n < 0 ? styles.bExpired : n <= (d.reminderLeadDays || 30) ? styles.bSoon : styles.bOk;
    return (
      <span className={`${styles.badge} ${cls}`}>
        {n < 0 ? `${Math.abs(n)}d expired` : n === 0 ? "expires today" : `in ${n}d`}
      </span>
    );
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Contracts &amp; Visas</h1>
          <p className={styles.subtitle}>
            Track employment contracts, visas, and work permits with their
            expiry dates. HR is reminded automatically ahead of each expiry so
            renewals never lapse.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.ghostBtn} onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Cancel" : "+ Add document"}
          </button>
          <button className={styles.addBtn} disabled={working} onClick={handleReminders}>
            {working ? "Running..." : "🔔 Run expiry reminders"}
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
            <span className={styles.statLabel}>Active</span>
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
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.renewed}</span>
            <span className={styles.statLabel}>Renewed</span>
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
            placeholder="Employee email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            type="text"
            placeholder="Department"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          />
          <select
            value={form.docType}
            onChange={(e) => setForm({ ...form, docType: e.target.value })}
          >
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Reference / number"
            value={form.reference}
            onChange={(e) => setForm({ ...form, reference: e.target.value })}
          />
          <input
            type="text"
            placeholder="Issuer / country"
            value={form.issuer}
            onChange={(e) => setForm({ ...form, issuer: e.target.value })}
          />
          <label className={styles.fieldLabel}>
            Issue date
            <input
              type="date"
              value={form.issueDate}
              onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
            />
          </label>
          <label className={styles.fieldLabel}>
            Expiry date *
            <input
              type="date"
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              required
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
            Add document
          </button>
        </form>
      )}

      {/* Controls */}
      {items.length > 0 && (
        <div className={styles.controls}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="🔍 Search employee, reference, issuer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className={styles.filterSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Active">Active</option>
            <option value="Expired">Expired</option>
            <option value="Renewed">Renewed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
          <select
            className={styles.filterSelect}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="All">All types</option>
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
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
            ? "No documents yet. Add a contract or visa to start tracking."
            : "No documents match your filters."}
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Employee</th>
              <th>Type</th>
              <th>Reference</th>
              <th>Expiry</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((d) => (
              <tr key={d._id}>
                <td>
                  <div className={styles.empName}>{d.employeeName}</div>
                  {d.department && <div className={styles.empSub}>{d.department}</div>}
                </td>
                <td>
                  <span className={styles.typeTag}>{d.docType}</span>
                </td>
                <td>
                  {d.reference || <span className={styles.muted}>—</span>}
                  {d.issuer && <div className={styles.empSub}>{d.issuer}</div>}
                </td>
                <td>
                  <div>
                    {d.expiryDate ? new Date(d.expiryDate).toLocaleDateString() : "—"}
                  </div>
                  <div>{expiryBadge(d)}</div>
                </td>
                <td>
                  <span className={`${styles.badge} ${styles["st_" + d.status]}`}>
                    {d.status}
                  </span>
                </td>
                <td>
                  <div className={styles.actions}>
                    {d.status !== "Cancelled" && (
                      <button
                        className={styles.renewBtn}
                        onClick={() => {
                          setRenew(d);
                          setRenewVal({
                            expiryDate: "",
                            reference: d.reference || "",
                            note: "",
                          });
                        }}
                      >
                        Renew
                      </button>
                    )}
                    {d.status === "Active" && (
                      <button
                        className={styles.cancelBtn}
                        onClick={() => handleCancel(d)}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      className={styles.delBtn}
                      title="Delete"
                      onClick={() => handleDelete(d)}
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

      {/* Renew modal */}
      {renew && (
        <div className={styles.overlay} onClick={() => setRenew(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3>
              Renew {renew.docType} — {renew.employeeName}
            </h3>
            <p className={styles.modalHint}>
              Current expiry:{" "}
              {renew.expiryDate
                ? new Date(renew.expiryDate).toLocaleDateString()
                : "—"}
            </p>
            <label className={styles.fieldLabel}>
              New expiry date *
              <input
                type="date"
                value={renewVal.expiryDate}
                onChange={(e) =>
                  setRenewVal({ ...renewVal, expiryDate: e.target.value })
                }
              />
            </label>
            <input
              type="text"
              placeholder="New reference / number (optional)"
              value={renewVal.reference}
              onChange={(e) =>
                setRenewVal({ ...renewVal, reference: e.target.value })
              }
            />
            <input
              type="text"
              placeholder="Note (optional)"
              value={renewVal.note}
              onChange={(e) => setRenewVal({ ...renewVal, note: e.target.value })}
            />
            <div className={styles.modalActions}>
              <button className={styles.ghostBtn} onClick={() => setRenew(null)}>
                Cancel
              </button>
              <button className={styles.addBtn} onClick={submitRenew}>
                Renew
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkAuthorizations;
