import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchPolicies,
  fetchPolicyAckStats,
  createPolicy,
  publishPolicy,
  archivePolicy,
  deletePolicy,
  fetchAcknowledgements,
  acknowledgePolicy,
  runPolicyReminderSweep,
  clearAcks,
} from "../../redux/Slices/PolicyAckSlice";
import styles from "./PolicyAcknowledgements.module.css";

const EMPTY = {
  title: "",
  category: "General",
  version: "1.0",
  audience: "All",
  department: "",
  dueInDays: 14,
  reminderEveryDays: 3,
  summary: "",
  content: "",
  publishNow: false,
};

const pct = (ack, total) => (total ? Math.round((ack / total) * 100) : 0);

function PolicyAcknowledgements() {
  const dispatch = useDispatch();
  const { policies, acks, stats, loading, working } = useSelector(
    (state) => state.policyAck
  );

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState(null); // policy whose acks are shown
  const [notice, setNotice] = useState("");

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  useEffect(() => {
    dispatch(fetchPolicies());
    dispatch(fetchPolicyAckStats());
  }, [dispatch]);

  const refresh = () => {
    dispatch(fetchPolicies());
    dispatch(fetchPolicyAckStats());
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const res = await dispatch(createPolicy({ ...form, createdBy: "HR" }));
    if (createPolicy.fulfilled.match(res)) {
      flash(
        form.publishNow
          ? `Published — assigned to ${res.payload.assigned} employee(s)`
          : "Policy created as draft"
      );
      setForm(EMPTY);
      setShowForm(false);
      refresh();
    } else {
      flash("Could not create policy");
    }
  };

  const handlePublish = async (p) => {
    const res = await dispatch(publishPolicy(p._id));
    if (publishPolicy.fulfilled.match(res)) {
      flash("Policy published & assigned");
      refresh();
    } else {
      flash("Publish failed");
    }
  };

  const handleArchive = async (p) => {
    await dispatch(archivePolicy(p._id));
    refresh();
  };

  const handleDeletePolicy = async (p) => {
    await dispatch(deletePolicy(p._id));
    if (selected?._id === p._id) {
      setSelected(null);
      dispatch(clearAcks());
    }
    dispatch(fetchPolicyAckStats());
  };

  const viewAcks = (p) => {
    setSelected(p);
    dispatch(fetchAcknowledgements(p._id));
  };

  const handleAcknowledge = async (a) => {
    await dispatch(acknowledgePolicy(a._id));
    refresh();
  };

  const handleReminders = async () => {
    const res = await dispatch(runPolicyReminderSweep());
    if (runPolicyReminderSweep.fulfilled.match(res)) {
      flash(`Sweep: ${res.payload.reminded} employee(s) reminded`);
      refresh();
    } else {
      flash("Sweep failed");
    }
  };

  const overdue = (a) =>
    a.status === "Pending" && a.dueDate && new Date(a.dueDate) < new Date();

  return (
    <div className={styles.container}>
      <div className={styles.headerRow}>
        <div>
          <h1>Policy Acknowledgements</h1>
          <p className={styles.subtitle}>
            Publish HR policies and require employee sign-off. Publishing fans
            the policy out to every targeted employee and tracks who has and
            hasn't acknowledged; a sweep re-nudges anyone still pending.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.ghostBtn} onClick={() => setShowForm((s) => !s)}>
            {showForm ? "Cancel" : "+ New policy"}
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
            <span className={styles.statValue}>{stats.policies}</span>
            <span className={styles.statLabel}>Policies</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.published}</span>
            <span className={styles.statLabel}>Published</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{stats.acknowledged}</span>
            <span className={styles.statLabel}>Acknowledged</span>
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
              placeholder="Policy title *"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
            <input
              type="text"
              placeholder="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
            <input
              type="text"
              placeholder="Version"
              value={form.version}
              onChange={(e) => setForm({ ...form, version: e.target.value })}
            />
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
              Due in (days)
              <input
                type="number"
                min="0"
                value={form.dueInDays}
                onChange={(e) => setForm({ ...form, dueInDays: e.target.value })}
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
          <input
            type="text"
            placeholder="Short summary"
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
          />
          <textarea
            placeholder="Policy content..."
            value={form.content}
            rows={4}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
          />
          <div className={styles.formBottom}>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={form.publishNow}
                onChange={(e) => setForm({ ...form, publishNow: e.target.checked })}
              />
              Publish now & assign to employees
            </label>
            <button type="submit" className={styles.submitBtn} disabled={working}>
              {form.publishNow ? "Create & publish" : "Save draft"}
            </button>
          </div>
        </form>
      )}

      {/* Policies table */}
      {loading ? (
        <p>Loading...</p>
      ) : policies.length === 0 ? (
        <p className={styles.muted}>No policies yet. Create one to get started.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Policy</th>
              <th>Audience</th>
              <th>Status</th>
              <th>Acknowledged</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {policies.map((p) => (
              <tr
                key={p._id}
                className={selected?._id === p._id ? styles.selectedRow : ""}
              >
                <td>
                  <div className={styles.polTitle}>{p.title}</div>
                  <div className={styles.polSub}>
                    {p.category} · v{p.version}
                  </div>
                </td>
                <td>
                  {p.audience === "Department" ? p.department || "Dept" : "All"}
                </td>
                <td>
                  <span className={`${styles.badge} ${styles["st_" + p.status]}`}>
                    {p.status}
                  </span>
                </td>
                <td>
                  {p.total ? (
                    <div className={styles.progressWrap}>
                      <div className={styles.progressBar}>
                        <div
                          className={styles.progressFill}
                          style={{ width: `${pct(p.acknowledged, p.total)}%` }}
                        />
                      </div>
                      <span className={styles.progressLabel}>
                        {p.acknowledged}/{p.total}
                      </span>
                    </div>
                  ) : (
                    <span className={styles.muted}>—</span>
                  )}
                </td>
                <td>
                  <div className={styles.actions}>
                    {p.status !== "Published" && p.status !== "Archived" && (
                      <button className={styles.pubBtn} onClick={() => handlePublish(p)}>
                        Publish
                      </button>
                    )}
                    {p.total > 0 && (
                      <button className={styles.viewBtn} onClick={() => viewAcks(p)}>
                        Track
                      </button>
                    )}
                    {p.status === "Published" && (
                      <button
                        className={styles.archiveBtn}
                        onClick={() => handleArchive(p)}
                      >
                        Archive
                      </button>
                    )}
                    <button
                      className={styles.delBtn}
                      title="Delete"
                      onClick={() => handleDeletePolicy(p)}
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

      {/* Acknowledgement tracking */}
      {selected && (
        <div className={styles.ackPanel}>
          <div className={styles.ackHead}>
            <h3>
              Acknowledgements — {selected.title} (v{selected.version})
            </h3>
            <button
              className={styles.closeBtn}
              onClick={() => {
                setSelected(null);
                dispatch(clearAcks());
              }}
            >
              ✕
            </button>
          </div>
          {acks.length === 0 ? (
            <p className={styles.muted}>No assignments for this policy.</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {acks.map((a) => (
                  <tr key={a._id}>
                    <td>{a.employeeName}</td>
                    <td>{a.department || "—"}</td>
                    <td className={overdue(a) ? styles.danger : ""}>
                      {a.dueDate ? new Date(a.dueDate).toLocaleDateString() : "—"}
                    </td>
                    <td>
                      {a.status === "Acknowledged" ? (
                        <span className={`${styles.badge} ${styles.st_Acknowledged}`}>
                          Acknowledged
                        </span>
                      ) : (
                        <span
                          className={`${styles.badge} ${
                            overdue(a) ? styles.bOverdue : styles.st_Pending
                          }`}
                        >
                          {overdue(a) ? "Overdue" : "Pending"}
                        </span>
                      )}
                    </td>
                    <td>
                      {a.status === "Pending" && (
                        <button
                          className={styles.ackBtn}
                          onClick={() => handleAcknowledge(a)}
                        >
                          Mark acknowledged
                        </button>
                      )}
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

export default PolicyAcknowledgements;
