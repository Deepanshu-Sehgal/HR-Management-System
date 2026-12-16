function summarize(rows) {
  const days = rows.reduce((sum, row) => sum + row.days, 0);
  return `${rows.length} request${rows.length === 1 ? "" : "s"} · ${days} day${days === 1 ? "" : "s"}`;
}

if (typeof module !== "undefined") module.exports = { summarize };

if (typeof document !== "undefined") {
  const statusFilter = document.querySelector("#status");
  const summary = document.querySelector("#summary");
  const requests = document.querySelector("#requests");
  let active;

  async function refresh() {
    active?.abort();
    active = new AbortController();
    const { signal } = active;
    const query = statusFilter.value ? "?status=" + encodeURIComponent(statusFilter.value) : "";
    summary.textContent = "Loading…";
    requests.replaceChildren();
    try {
      const response = await fetch("/api/leaves" + query, { signal });
      if (!response.ok) throw new Error("Request failed");
      const rows = await response.json();
      if (signal.aborted) return;
      for (const row of rows) {
        const tr = requests.insertRow();
        for (const value of [row.employee, row.status, row.days]) {
          tr.insertCell().textContent = value;
        }
      }
      summary.textContent = summarize(rows);
    } catch (error) {
      if (!signal.aborted) summary.textContent = "Could not load requests.";
    }
  }

  statusFilter.addEventListener("change", refresh);
  refresh();
}
