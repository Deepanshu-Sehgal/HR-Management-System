const test = require("node:test");
const assert = require("node:assert/strict");
const { leaveSchema } = require("../validators/leaveValidators");
const { displayRange, leavesOnDay, parseRange, withTeamOverlaps } = require("../utils/leaveDates");

const request = {
  name: "Taylor",
  department: "Design",
  email: "taylor@example.org",
  leavedate: "31/12/2026 - 02/01/2027",
};
const colleague = {
  name: "Jordan",
  department: " design ",
  email: "jordan@example.org",
  leavedate: "2026-12-30 - 2027-01-01",
};

test("validated dates remain date strings and round-trip without losing the end date", () => {
  const body = {
    name: "Taylor", department: "Design", email: request.email, reason: "Holiday",
    leavedate1: "2026-12-31", leavedate2: "2027-01-02",
  };
  const { value, error } = leaveSchema.validate(body);
  assert.ifError(error);
  assert.equal(displayRange(value.leavedate1, value.leavedate2), request.leavedate);
  assert.deepEqual(parseRange(request.leavedate), { start: body.leavedate1, end: body.leavedate2 });
  assert.ifError(leaveSchema.validate({ ...body, leavedate2: body.leavedate1 }).error);
  assert.equal(displayRange(body.leavedate1, body.leavedate1), "31/12/2026");
  for (const leavedate2 of ["2026-12-30", "2027-02-29", "invalid"]) {
    assert.ok(leaveSchema.validate({ ...body, leavedate2 }).error);
  }
});

test("calendar uses the actual leave days, including both endpoints, regardless of filing date", () => {
  const filed = { ...request, date: "30/12/2026" };
  for (const day of ["2026-12-31", "2027-01-01", "2027-01-02"]) {
    assert.deepEqual(leavesOnDay([filed], day), [filed]);
  }
  assert.deepEqual(leavesOnDay([filed], "2026-12-30"), []);
  assert.deepEqual(leavesOnDay([filed], "2027-01-03"), []);
  assert.equal(parseRange("29/02/2028").end, "2028-02-29");
});

test("overlaps include only shared days, sorted by date, without unrelated employee details", () => {
  const lastDay = { ...colleague, name: "Lee", email: "lee@example.org", leavedate: "02/01/2027" };
  const [result] = withTeamOverlaps([request], [
    lastDay, { ...colleague, reason: "private" },
    { ...colleague, department: "Sales" },
    { ...colleague, email: "TAYLOR@example.org" },
    { ...colleague, leavedate: "2027-01-03" },
    { ...colleague, leavedate: "invalid" },
  ]);
  assert.deepEqual(result.teamOverlaps, [
    { name: "Jordan", start: "2026-12-31", dates: "31/12/2026 - 01/01/2027" },
    { name: "Lee", start: "2027-01-02", dates: "02/01/2027" },
  ]);
});

test("distinguishes unreadable records from valid requests without overlaps", () => {
  const results = withTeamOverlaps([
    { ...request, leavedate: "invalid" },
    { ...request, department: "" },
    request,
  ], []);
  assert.deepEqual(results.map((row) => row.teamOverlaps), [null, null, []]);
});
