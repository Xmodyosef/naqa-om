#!/usr/bin/env node
/* W-24: version.txt is the single source for every cache key.
   Rewrites ?v=<x.y.z> and the known version literals (HERE, STORE_V,
   ADMIN_V, load-modules V) in the shell files to match version.txt.
   Run by scripts/build-store.sh before verification; safe to run alone. */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const version = fs.readFileSync(path.join(root, "version.txt"), "utf8").trim();
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error("stamp-version: version.txt must hold x.y.z, got: " + version);
  process.exit(1);
}

const FILES = [
  "index.html",
  "admin.html",
  "store.html",
  "clear-cache.html",
  "panel.html",
  "css/admin.css",
  "js/admin/load-modules.js",
  "js/admin/i18n.js",
  "js/app.js",
];

const LITERALS = [
  /(var HERE = ")\d+\.\d+\.\d+(")/g,
  /(var STORE_V = ")\d+\.\d+\.\d+(")/g,
  /(var ADMIN_V = ")\d+\.\d+\.\d+(")/g,
  /(var V = ")\d+\.\d+\.\d+(")/g,
];

let changed = 0;
for (const rel of FILES) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) continue;
  const before = fs.readFileSync(file, "utf8");
  let after = before.replace(/\?v=\d+\.\d+\.\d+/g, "?v=" + version);
  for (const re of LITERALS) after = after.replace(re, "$1" + version + "$2");
  if (after !== before) {
    fs.writeFileSync(file, after);
    changed++;
    console.log("stamped " + rel + " -> " + version);
  }
}
console.log("stamp-version: " + version + " (" + changed + " file(s) updated)");
