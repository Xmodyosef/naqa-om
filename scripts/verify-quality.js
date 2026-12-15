#!/usr/bin/env node
/* Code-quality ratchet (owner request 2026-12-15, after CodeFactor review).
 *
 * The store carries known maintenance debt (complex functions, duplicate CSS
 * selectors). This gate does not demand fixing it all at once: it freezes the
 * current counts per file+rule in scripts/quality-baseline.json and fails
 * only when a count grows, so new debt is caught before merge while old debt
 * can be paid down gradually. When counts drop, run with --update to lower
 * the baseline and lock the improvement in.
 *
 * Tools are pinned and fetched via npx (same pattern as terser in
 * build-store.sh); no new devDependencies.
 */
"use strict";
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const BASELINE_PATH = path.join(__dirname, "quality-baseline.json");
const ESLINT = "eslint@9.39.5";
const STYLELINT = "stylelint@16.26.1";
const COMPLEXITY_MAX = 15;

function walk(dir, ext, out) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, ext, out);
    else if (name.endsWith(ext)) out.push(path.relative(ROOT, full));
  }
  return out;
}

function runJson(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const text = [res.stdout || "", res.stderr || ""].find((t) => t.trimStart().startsWith("["));
  if (!text) {
    console.error(`FAIL quality: ${cmd} ${args[1] || ""} produced no JSON output`);
    console.error((res.stderr || res.stdout || "").slice(0, 2000));
    process.exit(1);
  }
  return JSON.parse(text);
}

function rel(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

function countJs() {
  const files = [...walk(path.join(ROOT, "js"), ".js", []), ...walk(path.join(ROOT, "scripts"), ".js", [])]
    .filter((f) => !f.endsWith(".min.js") && !f.endsWith(".bundle.js"))
    .sort();
  const rules = {
    complexity: ["warn", COMPLEXITY_MAX],
    "no-constant-binary-expression": "error",
    "no-self-compare": "error",
  };
  const data = runJson("npx", ["--yes", ESLINT, "--no-config-lookup", "--rule", JSON.stringify(rules), "--format", "json", ...files]);
  const counts = {};
  for (const file of data) {
    for (const msg of file.messages) {
      if (!msg.ruleId) continue;
      const key = `${rel(file.filePath)} :: ${msg.ruleId}`;
      counts[key] = (counts[key] || 0) + 1;
    }
  }
  return { counts, files };
}

function countCss() {
  const files = walk(path.join(ROOT, "css"), ".css", []).filter((f) => !f.endsWith(".min.css")).sort();
  const configPath = path.join(os.tmpdir(), "naqa-stylelint-quality.json");
  fs.writeFileSync(configPath, JSON.stringify({
    rules: {
      "no-duplicate-selectors": true,
      "declaration-block-no-duplicate-properties": true,
      "shorthand-property-no-redundant-values": true,
      "declaration-block-no-shorthand-property-overrides": true,
    },
  }));
  const data = runJson("npx", ["--yes", STYLELINT, "--config", configPath, "--formatter", "json", ...files]);
  const counts = {};
  for (const file of data) {
    for (const warn of file.warnings || []) {
      const key = `${rel(file.source)} :: ${warn.rule}`;
      counts[key] = (counts[key] || 0) + 1;
    }
  }
  return { counts, files };
}

/* The one real bug CodeFactor found that behavior tests missed:
 * path.charAt(0) === "data:" is always false. Zero tolerance, no baseline. */
function charAtBugs(files) {
  const hits = [];
  const re = /\.charAt\([^)]*\)\s*===?\s*(["'])(?:(?!\1).){2,}\1/g;
  for (const file of files) {
    if (file === "scripts/verify-quality.js") continue; // the example in the comment above
    const lines = fs.readFileSync(path.join(ROOT, file), "utf8").split("\n");
    lines.forEach((line, i) => {
      if (re.test(line)) hits.push(`${file}:${i + 1}: ${line.trim()}`);
      re.lastIndex = 0;
    });
  }
  return hits;
}

function main() {
  const js = countJs();
  const css = countCss();
  const counts = { ...js.counts, ...css.counts };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const bugs = charAtBugs(js.files);
  if (bugs.length) {
    console.error("FAIL quality: charAt() compared to a multi-character string (always false):");
    bugs.forEach((b) => console.error("  " + b));
    process.exit(1);
  }

  if (process.argv.includes("--update")) {
    const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(BASELINE_PATH, JSON.stringify({ total, counts: sorted }, null, 2) + "\n");
    console.log(`quality baseline updated: ${total} known issues frozen`);
    return;
  }

  if (!fs.existsSync(BASELINE_PATH)) {
    console.error("FAIL quality: scripts/quality-baseline.json missing; run node scripts/verify-quality.js --update");
    process.exit(1);
  }
  const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8"));
  const grown = [];
  for (const [key, n] of Object.entries(counts)) {
    const allowed = baseline.counts[key] || 0;
    if (n > allowed) grown.push(`${key}: ${allowed} -> ${n}`);
  }
  if (grown.length) {
    console.error("FAIL quality: code-quality debt grew (fix it, or justify and run --update):");
    grown.sort().forEach((g) => console.error("  " + g));
    process.exit(1);
  }
  const note = total < baseline.total
    ? ` (down from ${baseline.total}; run --update to lock it in)`
    : "";
  console.log(`PASS quality ratchet: ${total} known issues, none new${note}`);
}

main();
