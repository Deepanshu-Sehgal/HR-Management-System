const { summarize } = require("../web/dashboard");

describe("leave register totals", () => {
  test("adds days across requests", () => {
    expect(summarize([{ days: 3 }, { days: 2 }])).toBe("2 requests · 5 days");
  });

  test("uses singular labels and handles empty filters", () => {
    expect(summarize([{ days: 1 }])).toBe("1 request · 1 day");
    expect(summarize([])).toBe("0 requests · 0 days");
  });
});
