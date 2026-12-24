const test = require('node:test');
const assert = require('node:assert/strict');

function remainingDays(allowance, used) {
  return Math.max(0, allowance - used);
}

test('remaining days cannot fall below zero', () => {
  assert.equal(remainingDays(8, 3), 5);
  assert.equal(remainingDays(2, 4), 0);
});
