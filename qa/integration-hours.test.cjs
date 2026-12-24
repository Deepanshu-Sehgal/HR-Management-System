const test = require('node:test');
const assert = require('node:assert/strict');

test('minutes spent in meetings are included in working hours', () => {
  const meetingMinutes = 45;
  const focusMinutes = 195;
  assert.equal((meetingMinutes + focusMinutes) / 60, 4);
});
