// The API normalizes legacy date strings into inclusive, date-only ISO ranges.
export function filterApprovedLeaves(rows, from, through) {
  const invalid = Boolean(from && through && from > through);
  const visible = [];
  const events = [];
  let skipped = 0;

  for (const row of rows) {
    if (row.status !== "Approved") continue;
    const range = row.calendarRange;
    if (!range || range.end === "9999-12-31") {
      skipped++;
      if (!from && !through) visible.push(row);
      continue;
    }
    if (invalid || (from && range.end < from) || (through && range.start > through)) continue;
    visible.push(row);
    events.push(row);
  }
  return { visible, events, skipped, invalid };
}

function escapeText(value) {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\,;]/g, "\\$&");
}

// RFC 5545 limits folded lines to 75 UTF-8 bytes, including the continuation space.
function fold(line) {
  const encoder = new TextEncoder();
  let result = "";
  let width = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (width + size > 75) {
      result += "\r\n ";
      width = 1;
    }
    result += char;
    width += size;
  }
  return result;
}

export function buildLeaveCalendar(events, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HR Management System//Leave//EN"];
  for (const { _id, name, calendarRange } of events) {
    const { start, end } = calendarRange;
    // All-day DTEND is exclusive. UTC arithmetic avoids daylight saving shifts.
    const nextDay = new Date(end);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    lines.push(
      "BEGIN:VEVENT",
      "UID:leave-" + _id + "@hr-management-system",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + start.replaceAll("-", ""),
      "DTEND;VALUE=DATE:" + nextDay.toISOString().slice(0, 10).replaceAll("-", ""),
      "SUMMARY:" + escapeText(name?.trim() || "Employee") + " — On leave",
      "TRANSP:TRANSPARENT",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadLeaveCalendar(events) {
  const file = new Blob([buildLeaveCalendar(events)], { type: "text/calendar;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "approved-leave.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
