import test from "node:test";
import assert from "node:assert/strict";
import { buildLeaveCalendar, filterApprovedLeaves } from "../src/utils/leaveCalendar.js";

const approved = {
  _id: "123",
  status: "Approved",
  name: "Asha",
  department: "Design",
  email: "asha@example.org",
  reason: "private reason",
  reviewComment: "confidential",
  calendarRange: { start: "2026-12-30", end: "2027-01-02" },
};

test("date filters include partial matches and both boundary days", () => {
  for (const [from, through] of [
    ["", "2026-12-30"],
    ["2027-01-02", ""],
    ["2026-12-31", "2027-01-01"],
  ]) {
    const result = filterApprovedLeaves([approved], from, through);
    assert.deepEqual(result.visible, [approved]);
    assert.deepEqual(result.events, [approved]);
  }
  assert.deepEqual(filterApprovedLeaves([approved], "2027-01-03", "").events, []);
  assert.deepEqual(filterApprovedLeaves([approved], "", "2026-12-29").events, []);
});

test("a reversed range cannot be exported", () => {
  const result = filterApprovedLeaves([approved], "2027-01-01", "2026-12-31");
  assert.equal(result.invalid, true);
  assert.deepEqual(result.events, []);
});

test("unreadable dates remain visible without a filter and are counted as skipped", () => {
  const legacy = { ...approved, calendarRange: null };
  const rows = [approved, legacy, { ...approved, status: "Pending" }, { ...approved, status: "Rejected" }];
  const result = filterApprovedLeaves(rows, "", "");
  assert.equal(result.skipped, 1);
  assert.deepEqual(result.visible, [approved, legacy]);
  assert.deepEqual(result.events, [approved]);
  assert.deepEqual(filterApprovedLeaves(rows, "2026-12-30", "").visible, [approved]);
});

test("exports all-day events, stable identifiers and no private request fields", () => {
  const calendar = buildLeaveCalendar([
    approved,
    { ...approved, _id: "456", calendarRange: { start: "2028-02-29", end: "2028-02-29" } },
  ], new Date("2026-12-01T12:00:00Z"));
  const lines = calendar.split("\r\n");
  assert.equal(lines[0], "BEGIN:VCALENDAR");
  assert.equal(lines.at(-2), "END:VCALENDAR");
  assert.equal(lines.filter((line) => line === "BEGIN:VEVENT").length, 2);
  assert.ok(lines.includes("DTSTAMP:20261201T120000Z"));
  assert.ok(lines.includes("UID:leave-123@hr-management-system"));
  assert.ok(lines.includes("UID:leave-456@hr-management-system"));
  assert.ok(lines.includes("DTSTART;VALUE=DATE:20261230"));
  assert.ok(lines.includes("DTEND;VALUE=DATE:20270103"));
  assert.ok(lines.includes("DTSTART;VALUE=DATE:20280229"));
  assert.ok(lines.includes("DTEND;VALUE=DATE:20280301"));
  assert.ok(lines.includes("TRANSP:TRANSPARENT"));
  assert.doesNotMatch(calendar, /Design|asha@example|private reason|confidential/);
});

test("escapes special characters and folds long UTF-8 names without breaking characters", () => {
  const name = "A, B; C\\D\r\nATTENDEE:" + "आशा".repeat(20);
  const calendar = buildLeaveCalendar([{ ...approved, name }]);
  for (const line of calendar.split("\r\n")) {
    assert.ok(Buffer.byteLength(line) <= 75);
  }
  assert.doesNotMatch(calendar, /\r\nATTENDEE:/);
  assert.ok(calendar.replaceAll("\r\n ", "").includes(
    "SUMMARY:A\\, B\\; C\\\\D ATTENDEE:" + "आशा".repeat(20) + " — On leave"
  ));
});
