import { useState, useEffect, useRef } from "react";
import ReusableTable from "../Reusables/ReusableTable";
import { Search, leavesdownload } from "../../assets";
import styles from "./Leaves.module.css";
import PopupForm from "../Reusables/PopupForm";
import { useDispatch, useSelector } from "react-redux";
import { changeLeaveWorking } from "../../redux/Slices/LeaveSlice";
import { downloadLeaveCalendar, filterApprovedLeaves } from "../../utils/leaveCalendar";
import {
  useAddUserMutation,
  useGetLeavesByDateQuery,
  useGetLeavesQuery,
  useUpdateUserMutation,
  useGetLeaveSummaryQuery,
} from "../../redux/Services/LeaveApi";

const uploads = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "/uploads");
const photo = (image) => `${uploads}/${encodeURIComponent(image)}`;

function getCurrentDate() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

const Leaves = () => {
  const calendarPanel = useRef(null);
  const [selectedStatus, setSelectedStatus] = useState("Pending");
  const [searchTerm, setSearchTerm] = useState("");
  const [overlapsOnly, setOverlapsOnly] = useState(false);
  const [from, setFrom] = useState("");
  const [through, setThrough] = useState("");
  const [selectedDate, setSelectedDate] = useState(getCurrentDate);
  const [isPopupOpen, setPopupOpen] = useState(false);
  const [reviewComment, setReviewComment] = useState("");
  const statusOptions = ["Rejected", "Pending", "Approved"];
  const { currentData: leaveData = [], isError, isFetching } = useGetLeavesQuery(selectedStatus);
  const calendar = useGetLeavesByDateQuery(selectedDate, { skip: !selectedDate });
  const { data: leaveSummary } = useGetLeaveSummaryQuery();
  const [addUser, { error: saveError, isLoading: saving, reset }] = useAddUserMutation();
  const [updateUser, { isError: updateFailed }] = useUpdateUserMutation();
  const { status, id, working } = useSelector((state) => state.leave);
  const dispatch = useDispatch();

  useEffect(() => {
    if (!working) return;
    dispatch(changeLeaveWorking(false));
    const body = { status };
    if (reviewComment.trim()) body.reviewComment = reviewComment.trim();
    updateUser({ idd: id, body }).then((result) => {
      if (!result.error) setReviewComment("");
    });
  }, [working, dispatch, status, reviewComment, updateUser, id]);

  const handleSaveLeave = async (formData) => {
    const body = new FormData();
    for (const [key, value] of Object.entries(formData)) body.append(key, value);
    const result = await addUser(body);
    if (!result.error) setPopupOpen(false);
  };

  const handleStatusChange = (event) => {
    setSelectedStatus(event.target.value);
    setOverlapsOnly(false);
    setFrom("");
    setThrough("");
  };

  const showOverlap = (day) => {
    setSelectedDate(day);
    const panel = calendarPanel.current;
    panel.scrollTop = 0;
    const container = panel.offsetParent;
    if (panel.offsetTop < container.scrollTop ||
        panel.offsetTop + 180 > container.scrollTop + container.clientHeight) {
      container.scrollTop = panel.offsetTop;
    }
  };

  const columns = [
    { header: " ", accessor: "profile" },
    { header: "Name", accessor: "name" },
    { header: "Email", accessor: "email" },
    { header: "Date", accessor: "dates" },
    { header: "Reason", accessor: "reason" },
    { header: "Status", accessor: "status" },
    { header: "Docs", accessor: "resume" },
  ];

  const handleDownloadResume = async (resumeFileName) => {
    const url = `/api/download-resume/${resumeFileName}`;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error("Failed to download the resume");
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = resumeFileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error("Error downloading resume:", error);
    }
  };

  const fields = [
    {
      name: "name",
      type: "text",
      placeholder: "Employee name",
      required: true,
    },
    {
      name: "email",
      type: "email",
      placeholder: "Email",
      required: true,
    },
    {
      name: "department",
      type: "text",
      placeholder: "Department",
      required: true,
    },
    {
      name: "leavedate1",
      type: "date",
      placeholder: "Start date",
      required: true,
    },
    {
      name: "leavedate2",
      type: "date",
      placeholder: "End date",
      required: true,
    },
    {
      name: "reason",
      type: "text",
      placeholder: "Reason",
      required: true,
    },
    {
      name: "resume",
      type: "file",
      placeholder: "Upload Resume",
      required: true,
    },
    {
      name: "image",
      type: "file",
      placeholder: "Upload Image",
      required: true,
    },
  ];

  const query = searchTerm.trim().toLowerCase();
  const matches = leaveData.filter((row) =>
    [row.name, row.department, row.reason, row.status, row.email].some((value) =>
      value?.toLowerCase().includes(query)
    )
  );
  const overlapping = matches.filter((row) => row.teamOverlaps?.length);
  const approved = selectedStatus === "Approved"
    ? filterApprovedLeaves(matches, from, through)
    : null;
  const visible = approved?.visible ?? (overlapsOnly ? overlapping : matches);
  const filteredTableData = visible.map((candidate) => ({
    ...candidate,
    dates: (
      <span className={styles.dates}>
        {candidate.leavedate}
        {candidate.teamOverlaps === null && <small>Overlap check unavailable</small>}
        {candidate.teamOverlaps?.length > 0 && (
          <details className={styles.overlap} key={candidate._id}>
            <summary>
              {candidate.teamOverlaps.length} team overlap{candidate.teamOverlaps.length === 1 ? "" : "s"}
            </summary>
            <strong>{candidate.department} · Approved leave</strong>
            {candidate.teamOverlaps.map((overlap, index) => (
              <button
                key={index}
                type="button"
                title="Show the first shared day in the leave calendar"
                onClick={() => showOverlap(overlap.start)}
              >
                {overlap.name} · {overlap.dates} ↗
              </button>
            ))}
          </details>
        )}
      </span>
    ),
    profile: candidate.image && (
      <img
        src={photo(candidate.image)}
        alt=""
        style={{ height: "30px", width: "30px", borderRadius: "20px" }}
        className={styles.profileImg}
      />
    ),
    resume: (
      <img
        src={leavesdownload}
        alt="Download"
        style={{ cursor: "pointer" }}
        onClick={() => handleDownloadResume(candidate.resume)}
      />
    ),
  }));

  return (
    <div className={styles.container}>
      <div className={styles.navbar}>
        <div className={styles.leftSectionNav}>
          <select
            aria-label="Leave status"
            value={selectedStatus}
            onChange={handleStatusChange}
            className={styles.statusDropdown}
          >
            {statusOptions.map((option, index) => (
              <option key={index} value={option}>
                {option}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={reviewComment}
            onChange={(event) => setReviewComment(event.target.value)}
            placeholder="Review comment"
            className={styles.commentInput}
          />
        </div>

        <div className={styles.rightSectionNav}>
          <div className={styles.searchWrapper}>
            <img src={Search} alt="Search" className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search"
              onChange={(e) => setSearchTerm(e.target.value)}
              className={styles.searchInput}
            />
          </div>
          <button className={styles.addButton} onClick={() => setPopupOpen(true)}>
            Add New Leave
          </button>
        </div>
      </div>

      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <p className={styles.summaryTitle}>Total Leaves</p>
          <p className={styles.summaryValue}>{leaveSummary?.total ?? 0}</p>
        </div>
        <div className={styles.summaryCard}>
          <p className={styles.summaryTitle}>Pending</p>
          <p className={styles.summaryValue}>{leaveSummary?.pending ?? 0}</p>
        </div>
        <div className={styles.summaryCard}>
          <p className={styles.summaryTitle}>Approved</p>
          <p className={styles.summaryValue}>{leaveSummary?.approved ?? 0}</p>
        </div>
        <div className={styles.summaryCard}>
          <p className={styles.summaryTitle}>Rejected</p>
          <p className={styles.summaryValue}>{leaveSummary?.rejected ?? 0}</p>
        </div>
      </div>

      {updateFailed && <p role="alert">Could not update the request. Please try again.</p>}
      {isError && <p role="alert">Could not load leave requests. Check your HR access and try again.</p>}
      {selectedStatus === "Pending" && !isError && (
        <div className={styles.coverage}>
          <label>
            <input
              type="checkbox"
              checked={overlapsOnly}
              onChange={(event) => setOverlapsOnly(event.target.checked)}
            />
            Only show team overlaps ({overlapping.length})
          </label>
          <span>Checks approved leave in the same department. You can still approve these requests.</span>
        </div>
      )}
      {approved && !isError && (
        <section className={styles.exportPanel} aria-label="Export approved leave">
          <div className={styles.exportControls}>
            <label>
              From
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label>
              Through
              <input type="date" value={through} onChange={(e) => setThrough(e.target.value)} />
            </label>
            {(from || through) && (
              <button
                type="button"
                className={styles.clearDates}
                onClick={() => { setFrom(""); setThrough(""); }}
              >
                Clear dates
              </button>
            )}
            <button
              type="button"
              className={styles.exportButton}
              disabled={isFetching || !approved.events.length}
              onClick={() => downloadLeaveCalendar(approved.events)}
            >
              Export calendar (.ics) · {approved.events.length}
            </button>
          </div>
          {approved.invalid ? (
            <p role="alert">The end date must be on or after the start date.</p>
          ) : (
            <p>Exports names and full leave dates for matching requests, including those partly within the date range.</p>
          )}
          {approved.skipped > 0 && (
            <p role="status">
              {approved.skipped} {approved.skipped === 1 ? "request has" : "requests have"} unusable dates and will be excluded from the calendar.
            </p>
          )}
        </section>
      )}
      {isFetching && <p role="status">Loading leave requests…</p>}
      {!isFetching && !isError && !approved?.invalid && !filteredTableData.length && (
        <p role="status">No matching leave requests.</p>
      )}
      <div className={styles.content}>
        <div className={styles.leftSection}>
          <div className={styles.tableContainer}>
            <ReusableTable
              columns={columns}
              tableData={filteredTableData}
              name="Leaves"
            />
          </div>
        </div>

        <div className={styles.rightSection} ref={calendarPanel}>
          <div className={styles.calendar}>
            <h2 className={styles.calendarTitle}>Approved leave</h2>
            <div className={styles.calendarControls}>
              <button className={styles.todayButton} onClick={() => setSelectedDate(getCurrentDate())}>
                Today
              </button>
              <input
                type="date"
                aria-label="Leave calendar date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                className={styles.calendarDateInput}
              />
            </div>
            <div aria-live="polite">
              {!selectedDate ? (
                <p className={styles.calendarEntry}>Select a date.</p>
              ) : calendar.isFetching ? (
                <p className={styles.calendarEntry}>Loading…</p>
              ) : calendar.isError ? (
                <p className={styles.calendarEntry}>Could not load the calendar.</p>
              ) : calendar.currentData?.length ? (
                calendar.currentData.map((data) => (
                  <div key={data._id} className={styles.calendarEntry}>
                    {data.image && (
                      <img src={photo(data.image)} alt="" className={styles.profileImage} />
                    )}
                    <div>
                      <strong>{data.name}</strong>
                      <p>{data.department}</p>
                      <p>{data.leavedate}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className={styles.calendarEntry}>No approved leave on this date.</p>
              )}
            </div>
          </div>
        </div>
      </div>
      {isPopupOpen && (
        <PopupForm
          isOpen={isPopupOpen}
          onClose={() => {
            if (saving) return;
            reset();
            setPopupOpen(false);
          }}
          title="Add New Leave"
          fields={fields}
          onSave={handleSaveLeave}
          closeOnSave={false}
          saving={saving}
          saveError={saveError && (saveError.data?.errors?.[0]?.message || "Could not save leave. Please try again.")}
        />
      )}
    </div>
  );
};

export default Leaves;
