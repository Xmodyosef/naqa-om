#!/usr/bin/env node
/*
 * export-firestore.mjs — read-only Firestore backup export (owner-run).
 *
 * WHAT IT DOES
 *   Reads fixed targets and writes JSON files locally. Default scope
 *   is the two backup-critical targets only:
 *     - doc        naqa/orders_private   (orders — customer data)
 *     - doc        naqa/overrides
 *   Two more targets exist behind explicit opt-in flags:
 *     - doc        naqa/reviews          (--include-reviews)
 *     - collection naqa_inbox            (--include-inbox, review submissions)
 *   Reads only: this script contains no set/update/delete/add calls.
 *   A verify-data assertion keeps it that way.
 *
 * WHO RUNS IT
 *   The store owner, manually, on their own machine. Never in CI,
 *   never by an agent. There is no import/restore path here on purpose:
 *   restoring is a deliberate manual act (console or admin panel).
 *
 * CREDENTIALS (read-only by construction)
 *   1. Google Cloud Console → IAM → create a service account with ONLY
 *      the role roles/datastore.viewer (read-only). No other roles.
 *   2. Download its JSON key OUTSIDE this repo. Never commit the key,
 *      never paste it into chat, issues, or PRs. (.gitignore blocks
 *      common key filenames as a second line of defense.)
 *   3. Point GOOGLE_APPLICATION_CREDENTIALS at the key file.
 *   A Viewer-role key cannot write even if this script were modified.
 *
 * OUTPUT
 *   NAQA_EXPORT_DIR is required and must resolve OUTSIDE this repo
 *   (orders contain customer data). Files: one JSON per target plus
 *   manifest.json with counts and SHA-256 hashes. Treat the output
 *   folder as private; encrypt it if it leaves the owner's machine.
 *
 * USAGE
 *   node scripts/export-firestore.mjs --dry-run   # print plan, no network
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/key.json NAQA_EXPORT_DIR=/path/backups \
 *     node scripts/export-firestore.mjs [--include-reviews] [--include-inbox]
 *
 * Requires devDependency firebase-admin (npm install). It is build-time
 * tooling only and never enters the storefront bundle.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// B5: default scope is orders_private + overrides only. reviews and
// naqa_inbox join the plan only when their explicit flag is passed.
const DOC_TARGETS = [
  { col: "naqa", id: "orders_private", file: "orders_private.json" },
  { col: "naqa", id: "overrides", file: "overrides.json" },
  { col: "naqa", id: "reviews", file: "reviews.json", flag: "--include-reviews" },
];
const COL_TARGETS = [{ col: "naqa_inbox", file: "naqa_inbox.json", cap: 5000, flag: "--include-inbox" }];
const KNOWN_FLAGS = ["--dry-run", "--include-reviews", "--include-inbox"];

function selectTargets() {
  const args = process.argv.slice(2);
  for (const a of args) {
    if (!KNOWN_FLAGS.includes(a)) fail("unknown flag: " + a + " (known: " + KNOWN_FLAGS.join(" ") + ")");
  }
  const picked = (t) => !t.flag || args.includes(t.flag);
  return {
    docs: DOC_TARGETS.filter(picked),
    cols: COL_TARGETS.filter(picked),
    skipped: [...DOC_TARGETS, ...COL_TARGETS].filter((t) => !picked(t)),
  };
}

function fail(msg) {
  console.error("export-firestore: " + msg);
  process.exit(1);
}

function resolveOutDir() {
  const dir = process.env.NAQA_EXPORT_DIR;
  if (!dir) fail("NAQA_EXPORT_DIR is required (output must live outside Git).");
  const resolved = path.resolve(dir);
  if (resolved === repoRoot || resolved.startsWith(repoRoot + path.sep)) {
    fail("NAQA_EXPORT_DIR must be OUTSIDE the repo: " + resolved);
  }
  return resolved;
}

function plan(outDir, targets) {
  console.log("export-firestore plan (read-only):");
  for (const t of targets.docs) console.log(`  doc ${t.col}/${t.id} -> ${t.file}`);
  for (const t of targets.cols) console.log(`  collection ${t.col} (cap ${t.cap}) -> ${t.file}`);
  for (const t of targets.skipped) console.log(`  skipped (pass ${t.flag} to include): ${t.col}${t.id ? "/" + t.id : ""}`);
  console.log("  output dir: " + outDir);
}

// Firestore Timestamps -> ISO strings, recursively; everything else as-is.
function serialize(value) {
  if (value && typeof value.toDate === "function") return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = serialize(v);
    return out;
  }
  return value;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const targets = selectTargets();
  const outDir = resolveOutDir();
  plan(outDir, targets);
  if (dryRun) {
    console.log("dry-run: no credentials read, no network calls.");
    return;
  }
  const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.NAQA_FIREBASE_SA;
  if (!keyPath) fail("set GOOGLE_APPLICATION_CREDENTIALS to the Viewer service-account key (outside the repo).");
  if (!fs.existsSync(keyPath)) fail("credential file not found: " + keyPath);

  let admin;
  try {
    admin = await import("firebase-admin/app");
    await import("firebase-admin/firestore");
  } catch {
    fail("firebase-admin is not installed. Run: npm install (devDependency).");
  }
  const { initializeApp, cert } = admin;
  const { getFirestore } = await import("firebase-admin/firestore");
  const serviceAccount = JSON.parse(fs.readFileSync(keyPath, "utf8"));
  initializeApp({ credential: cert(serviceAccount) });
  const db = getFirestore();

  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const manifest = { exportedAt: new Date().toISOString(), projectId: serviceAccount.project_id || null, files: [] };

  const writeJson = (file, data, count) => {
    const body = JSON.stringify(serialize(data), null, 2) + "\n";
    const full = path.join(outDir, stamp + "-" + file);
    fs.writeFileSync(full, body);
    manifest.files.push({
      file: path.basename(full),
      records: count,
      sha256: crypto.createHash("sha256").update(body).digest("hex"),
    });
    console.log(`wrote ${path.basename(full)} (${count} record(s))`);
  };

  for (const t of targets.docs) {
    const snap = await db.collection(t.col).doc(t.id).get();
    writeJson(t.file, snap.exists ? snap.data() : null, snap.exists ? 1 : 0);
  }
  for (const t of targets.cols) {
    const snap = await db.collection(t.col).limit(t.cap).get();
    if (snap.size >= t.cap) console.warn(`warning: ${t.col} hit the ${t.cap} cap — export may be partial.`);
    writeJson(t.file, snap.docs.map((d) => ({ id: d.id, ...d.data() })), snap.size);
  }
  fs.writeFileSync(path.join(outDir, stamp + "-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log("done. Manifest: " + stamp + "-manifest.json");
}

main().catch((e) => fail(e && e.message ? e.message : String(e)));
