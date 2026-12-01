import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchAssets,
  fetchAssetStats,
  createAsset,
  assignAsset,
  returnAsset,
  retireAsset,
  deleteAsset,
  runAssetReminderSweep,
} from "../../redux/Slices/AssetSlice";
import styles from "./Assets.module.css";

const CATEGORIES = [
  "Laptop",
  "Desktop",
  "Phone",
  "Monitor",
  "Access Card",
  "SIM",
  "Peripheral",
  "Other",
];

const EMPTY = { name: "", category: "Laptop", serialNumber: "", notes: "" };
const EMPTY_ASSIGN = {
  assignedTo: "",
  assignedEmail: "",
  assignedDepartment: "",
  dueDate: "",
};

const isOverdue = (a) =>
  a.status === "Assigned" &&
  a.dueDate &&
  new Date(a.dueDate).setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0);

function Assets() {
  const dispatch = useDispatch();
  const { items, stats, loading, working } = useSelector((state) => state.asset);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [notice, setNotice] = useState("");
  const [assign, setAssign] = useState(null); // asset being assigned
  const [assignVal, setAssignVal] = useState(EMPTY_ASSIGN);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  useEffect(() => {
    dispatch(fetchAssets());
    dispatch(fetchAssetStats());
  }, [dispatch]);

  const refreshStats = () => dispatch(fetchAssetStats());

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((a) => {
      if (statusFilter !== "All" && a.status !== statusFilter) return false;
      if (categoryFilter !== "All" && a.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        (a.name || "").toLowerCase().includes(q) ||
        (a.assetTag || "").toLowerCase().includes(q) ||
        (a.serialNumber || "").toLowerCase().includes(q) ||
        (a.assignedTo || "").toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter, categoryFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const res = await dispatch(createAsset({ ...form, createdBy: "HR" }));
    if (createAsset.fulfilled.match(res)) {
      flash(`Asset ${res.payload.assetTag} added`);
      refreshStats();
      setForm(EMPTY);
      setShowForm(false);
    } else {
      flash("Could not create asset");
    }
  };

  const handleReminders = async () => {
    const res = await dispatch(runAssetReminderSweep());
    if (runAssetReminderSweep.fulfilled.match(res)) {
      flash(`Reminder sweep: ${res.payload.reminded} overdue asset(s) flagged`);
      refreshStats();
    } else {
      flash("Reminder sweep failed");
    }
  };

  const submitAssign = async () => {
    if (!assignVal.assignedTo.trim()) {
      flash("Enter who it's assigned to");
      return;
    }
    const res = await dispatch(assignAsset({ id: assign._id, data: assignVal }));
    if (assignAsset.fulfilled.match(res)) {
      flash("Asset assigned");
      refreshStats();
      setAssign(null);
      setAssignVal(EMPTY_ASSIGN);
    } else {
      flash("Assignment failed");
    }
  };

  const handleReturn = async (a) => {
    await dispatch(returnAsset({ id: a._id }));
    refreshStats();
  };

  const handleRetire = async (a, lost) => {
    await dispatch(retireAsset({ id: a._id, lost }));
    refreshStats();
  };

  const handleDelete = async (a) => {
    await dispatch(deleteAsset(a._id));
    refreshStats();
  };

  const statusBadge = (a) => {
    if (isOverdue(a))
      return <span className={`${styles.badge} ${styles.bOverdue}`}>Overdue</span>;
    const map = {
      Available: styles.bAvailable,
      Assigned: styles.bAssigned,
      Retired: styles.bRetired,
      Lost: styles.bLost,
    };
    return <span className={`${styles.badge} ${map[a.status] || ""}`}>{a.status}</span>;
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Asset Tracking</h1>
          <p className={styles.subtitle}>
            Company asset register — assign laptops, phones, and access cards to
            employees, track return due dates, and get reminded automatically
            when a return is overdue.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.ghostBtn} onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Cancel" : "+ Add asset"}
          </button>
          <button className={styles.addBtn} disabled={working} onClick={handleReminders}>
            {working ? "Running..." : "🔔 Run return reminders"}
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
            <span className={styles.statValue}>{stats.available}</span>
            <span className={styles.statLabel}>Available</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.assigned}</span>
            <span className={styles.statLabel}>Assigned</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.overdue ? styles.danger : ""}`}>
              {stats.overdue}
            </span>
            <span className={styles.statLabel}>Overdue</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.retired}</span>
            <span className={styles.statLabel}>Retired</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.lost ? styles.warn : ""}`}>
              {stats.lost}
            </span>
            <span className={styles.statLabel}>Lost</span>
          </div>
        </div>
      )}

      {/* Create form */}
      {showForm && (
        <form className={styles.form} onSubmit={handleCreate}>
          <input
            type="text"
            placeholder="Asset name * (e.g. MacBook Pro 14)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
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
          <input
            type="text"
            placeholder="Serial number"
            value={form.serialNumber}
            onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
          />
          <input
            type="text"
            placeholder="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <button type="submit" className={styles.submitBtn}>
            Add asset
          </button>
        </form>
      )}

      {/* Controls */}
      {items.length > 0 && (
        <div className={styles.controls}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="🔍 Search tag, name, serial, or holder..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className={styles.filterSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Available">Available</option>
            <option value="Assigned">Assigned</option>
            <option value="Retired">Retired</option>
            <option value="Lost">Lost</option>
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
            ? "No assets yet. Add one to start tracking."
            : "No assets match your filters."}
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Tag</th>
              <th>Asset</th>
              <th>Assigned To</th>
              <th>Due</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((a) => (
              <tr key={a._id}>
                <td className={styles.tag}>{a.assetTag}</td>
                <td>
                  <div className={styles.assetName}>{a.name}</div>
                  <div className={styles.assetSub}>
                    {a.category}
                    {a.serialNumber ? ` · ${a.serialNumber}` : ""}
                  </div>
                </td>
                <td>
                  {a.assignedTo ? (
                    <>
                      <div>{a.assignedTo}</div>
                      {a.assignedDepartment && (
                        <div className={styles.assetSub}>{a.assignedDepartment}</div>
                      )}
                    </>
                  ) : (
                    <span className={styles.muted}>—</span>
                  )}
                </td>
                <td className={isOverdue(a) ? styles.danger : ""}>
                  {a.dueDate ? new Date(a.dueDate).toLocaleDateString() : "—"}
                </td>
                <td>{statusBadge(a)}</td>
                <td>
                  <div className={styles.actions}>
                    {a.status === "Available" && (
                      <button
                        className={styles.assignBtn}
                        onClick={() => {
                          setAssign(a);
                          setAssignVal(EMPTY_ASSIGN);
                        }}
                      >
                        Assign
                      </button>
                    )}
                    {a.status === "Assigned" && (
                      <button
                        className={styles.returnBtn}
                        onClick={() => handleReturn(a)}
                      >
                        Return
                      </button>
                    )}
                    {(a.status === "Available" || a.status === "Assigned") && (
                      <>
                        <button
                          className={styles.retireBtn}
                          onClick={() => handleRetire(a, false)}
                        >
                          Retire
                        </button>
                        <button
                          className={styles.lostBtn}
                          onClick={() => handleRetire(a, true)}
                        >
                          Lost
                        </button>
                      </>
                    )}
                    <button
                      className={styles.delBtn}
                      title="Delete"
                      onClick={() => handleDelete(a)}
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

      {/* Assign modal */}
      {assign && (
        <div className={styles.overlay} onClick={() => setAssign(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3>
              Assign {assign.assetTag} — {assign.name}
            </h3>
            <input
              type="text"
              placeholder="Assign to (employee name) *"
              value={assignVal.assignedTo}
              onChange={(e) =>
                setAssignVal({ ...assignVal, assignedTo: e.target.value })
              }
            />
            <input
              type="email"
              placeholder="Employee email (for notification)"
              value={assignVal.assignedEmail}
              onChange={(e) =>
                setAssignVal({ ...assignVal, assignedEmail: e.target.value })
              }
            />
            <input
              type="text"
              placeholder="Department"
              value={assignVal.assignedDepartment}
              onChange={(e) =>
                setAssignVal({ ...assignVal, assignedDepartment: e.target.value })
              }
            />
            <label className={styles.fieldLabel}>
              Return due date (optional)
              <input
                type="date"
                value={assignVal.dueDate}
                onChange={(e) =>
                  setAssignVal({ ...assignVal, dueDate: e.target.value })
                }
              />
            </label>
            <div className={styles.modalActions}>
              <button className={styles.ghostBtn} onClick={() => setAssign(null)}>
                Cancel
              </button>
              <button className={styles.addBtn} onClick={submitAssign}>
                Assign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Assets;
