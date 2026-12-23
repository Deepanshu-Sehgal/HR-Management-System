export function localAttendanceDate(now = new Date()) {
  return now.toISOString().split('T')[0];
}
