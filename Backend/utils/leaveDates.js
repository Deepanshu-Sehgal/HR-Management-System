// Compare date-only ISO strings so leave days never shift with the server timezone.
function isLeaveDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseDay(value) {
  const day = value.trim();
  const iso = day.includes("/") ? day.split("/").reverse().join("-") : day;
  return isLeaveDate(iso) ? iso : null;
}

function parseRange(value) {
  if (typeof value !== "string") return null;
  const days = value.split(/\s+-\s+/);
  if (days.length > 2) return null;
  const start = parseDay(days[0]);
  const end = days.length === 1 ? start : parseDay(days[1]);
  return start && end && start <= end ? { start, end } : null;
}

function displayRange(start, end) {
  const format = (day) => day.split("-").reverse().join("/");
  return start === end ? format(start) : format(start) + " - " + format(end);
}

function leavesOnDay(approved, date) {
  return approved.filter((leave) => {
    const range = parseRange(leave.leavedate);
    return range && range.start <= date && date <= range.end;
  });
}

function withTeamOverlaps(pending, approved) {
  const departments = new Map();
  const normalize = (value) => value?.trim().toLowerCase();
  for (const leave of approved) {
    const department = normalize(leave.department);
    const range = parseRange(leave.leavedate);
    if (!department || !range) continue;
    if (!departments.has(department)) departments.set(department, []);
    departments.get(department).push({ leave, range });
  }

  return pending.map((request) => {
    const range = parseRange(request.leavedate);
    const department = normalize(request.department);
    if (!department || !range) return { ...request, teamOverlaps: null };

    const teamOverlaps = [];
    for (const { leave, range: other } of departments.get(department) || []) {
      if (request.email && normalize(request.email) === normalize(leave.email)) continue;
      const start = range.start > other.start ? range.start : other.start;
      const end = range.end < other.end ? range.end : other.end;
      if (start <= end) {
        teamOverlaps.push({ name: leave.name, start, dates: displayRange(start, end) });
      }
    }
    teamOverlaps.sort((a, b) => a.start.localeCompare(b.start));
    return { ...request, teamOverlaps };
  });
}

module.exports = { isLeaveDate, parseRange, displayRange, leavesOnDay, withTeamOverlaps };
