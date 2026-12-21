// Preview by default. Require a named context even for a preview.
const { execFileSync } = require("node:child_process");
const { join } = require("node:path");
const { parseArgs } = require("node:util");

const { values } = parseArgs({
  options: { context: { type: "string" }, apply: { type: "boolean" } },
});
if (!values.context?.trim()) throw new Error("Provide --context <local-cluster>");

const target = ["--context", values.context, "--namespace", "hr-demo"];
const operations = [
  ["apply", "-f", join(__dirname, "deployment.yaml")],
  ["rollout", "status", "deployment/leave-demo", "--timeout=90s"],
];
for (const operation of operations) {
  const args = [...target, ...operation];
  console.log("kubectl", ...args);
  if (values.apply) execFileSync("kubectl", args, { stdio: "inherit" });
}
