import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchAttendanceAlerts,
  fetchAttendanceAlertStats,
  runAttendanceAlertSweep,
  acknowledgeAttendanceAlert,
  resolveAttendanceAlert,
  deleteAttendanceAlert,
} from "../../redux/Slices/AttendanceAlertSlice";
import styles from "./AttendanceAlerts.module.css";

const TYPE_LABEL = {
  "consecutive-absence": "Absence",
  "chronic-lateness": "Lateness",
  "low-attendance": "Low attendance",
};

function AttendanceAlerts() {
  const dispatch = useDispatch();
  const { items, stats, loading, working } = useSelector(
    (state) => state.attendanceAlert
  );

  const [statusFilter, setStatusFilter] = useState("Open");
  const [typeFilter, setTypeFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  useEffect(() => {
    dispatch(fetchAttendanceAlerts());
    dispatch(fetchAttendanceAlertStats());
  }, [dispatch]);

  const refreshStats = () => dispatch(fetchAttendanceAlertStats());

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((a) => {
      if (statusFilter !== "All" && a.status !== statusFilter) return false;
      if (typeFilter !== "All" && a.type !== typeFilter) return false;
      if (!q) return true;
      return (
        (a.employeeName || "").toLowerCase().includes(q) ||
        (a.department || "").toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter, typeFilter]);

  const handleSweep = async () => {
    const res = await dispatch(runAttendanceAlertSweep());
    if (runAttendanceAlertSweep.fulfilled.match(res)) {
      const p = res.payload;
      flash(
        `Scan complete: ${p.anomalies} anomaly(ies), ${p.created} new, ${p.notified} emailed`
      );
      dispatch(fetchAttendanceAlerts());
      refreshStats();
    } else {
      flash("Scan failed");
    }
  };

  const handleAck = async (a) => {
    await dispatch(acknowledgeAttendanceAlert(a._id));
    refreshStats();
  };
  const handleResolve = async (a) => {
    await dispatch(resolveAttendanceAlert(a._id));
    refreshStats();
  };
  const handleDelete = async (a) => {
    await dispatch(deleteAttendanceAlert(a._id));
    refreshStats();
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Attendance Alerts</h1>
          <p className={styles.subtitle}>
            Automated anomaly detection over employee attendance — consecutive
            absences, chronic lateness, and low monthly attendance. Run a scan
            on demand; HR is emailed a digest of new flags automatically.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.addBtn} disabled={working} onClick={handleSweep}>
            {working ? "Scanning..." : "🔍 Run attendance scan"}
          </button>
        </div>
      </div>

      {notice && <div className={styles.notice}>{notice}</div>}

      {/* Stats */}
      {stats && (
        <div className={styles.statsRow}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.open}</span>
            <span className={styles.statLabel}>Open</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${stats.highSeverity ? styles.danger : ""}`}>
              {stats.highSeverity}
            </span>
            <span className={styles.statLabel}>High Severity</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.byType?.["consecutive-absence"] || 0}</span>
            <span className={styles.statLabel}>Absence</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.byType?.["chronic-lateness"] || 0}</span>
            <span className={styles.statLabel}>Lateness</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.byType?.["low-attendance"] || 0}</span>
            <span className={styles.statLabel}>Low Attend.</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.acknowledged}</span>
            <span className={styles.statLabel}>Acknowledged</span>
          </div>
        </div>
      )}

      {/* Controls */}
      {items.length > 0 && (
        <div className={styles.controls}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="🔍 Search employee or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className={styles.filterSelect}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Open">Open</option>
            <option value="Acknowledged">Acknowledged</option>
            <option value="Resolved">Resolved</option>
          </select>
          <select
            className={styles.filterSelect}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="All">All types</option>
            <option value="consecutive-absence">Absence</option>
            <option value="chronic-lateness">Lateness</option>
            <option value="low-attendance">Low attendance</option>
          </select>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <p>Loading...</p>
      ) : visible.length === 0 ? (
        <p className={styles.muted}>
          {items.length === 0
            ? 'No attendance alerts yet. Run a scan to detect anomalies.'
            : "No alerts match your filters."}
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Severity</th>
              <th>Employee</th>
              <th>Type</th>
              <th>Detail</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((a) => (
              <tr key={a._id}>
                <td>
                  <span className={`${styles.sev} ${styles["sev_" + a.severity]}`}>
                    {a.severity}
                  </span>
                </td>
                <td>
                  <div className={styles.empName}>{a.employeeName}</div>
                  {a.department && <div className={styles.empSub}>{a.department}</div>}
                </td>
                <td>
                  <span className={`${styles.typeTag} ${styles["t_" + a.type]}`}>
                    {TYPE_LABEL[a.type] || a.type}
                  </span>
                </td>
                <td className={styles.detail}>{a.message}</td>
                <td>
                  <span className={`${styles.badge} ${styles["st_" + a.status]}`}>
                    {a.status}
                  </span>
                </td>
                <td>
                  <div className={styles.actions}>
                    {a.status === "Open" && (
                      <button className={styles.ackBtn} onClick={() => handleAck(a)}>
                        Ack
                      </button>
                    )}
                    {a.status !== "Resolved" && (
                      <button
                        className={styles.resolveBtn}
                        onClick={() => handleResolve(a)}
                      >
                        Resolve
                      </button>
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
    </div>
  );
}

export default AttendanceAlerts;
