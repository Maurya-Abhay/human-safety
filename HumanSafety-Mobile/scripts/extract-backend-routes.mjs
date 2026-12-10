#!/usr/bin/env node
// Builds a snapshot of the REAL backend route handlers (method + path) from the Next.js source, and cross-checks
// it against the headings in API.md. Usage: node scripts/extract-backend-routes.mjs <path-to-HumanSafety-Next>
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = process.argv[2];
if (!root) { console.error("Usage: extract-backend-routes.mjs <backend-root>"); process.exit(1); }
const apiDir = join(root, "src", "app", "api");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : name === "route.ts" ? [full] : [];
  });
}

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const routes = {};
for (const file of walk(apiDir)) {
  const src = readFileSync(file, "utf8");
  const path = "/" + relative(apiDir, file).split(sep).slice(0, -1).join("/");
  const found = METHODS.filter((m) => new RegExp(`export\\s+(const|async function|function)\\s+${m}\\b`).test(src));
  routes[path.replace(/\[(\w+)\]/g, "{$1}")] = found;
}

// API.md headings look like: #### `GET /api/v1/ai/conversations`
const doc = readFileSync(join(root, "..", "docs", "API.md"), "utf8");
const documented = new Set([...doc.matchAll(/^#### `(GET|POST|PUT|PATCH|DELETE) (\/api\/[^`]+)`/gm)].map((m) => `${m[1]} ${m[2].replace(/^\/api/, "")}`));
const implemented = new Set(Object.entries(routes).flatMap(([p, ms]) => ms.map((m) => `${m} ${p}`)));
const undocumented = [...implemented].filter((x) => !documented.has(x)).sort();
const unimplemented = [...documented].filter((x) => !implemented.has(x)).sort();

const out = { generatedFrom: "HumanSafety-Next src/app/api/**/route.ts", routeCount: Object.keys(routes).length, methodCount: implemented.size, routes: Object.fromEntries(Object.entries(routes).sort()), apiMdMismatch: { implementedButNotInApiMd: undocumented, inApiMdButNotImplemented: unimplemented } };
writeFileSync(new URL("../tests/api-contracts/backend-routes.snapshot.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log(`routes=${out.routeCount} methods=${out.methodCount} documented=${documented.size}`);
console.log("implemented but not in API.md:", undocumented);
console.log("in API.md but not implemented:", unimplemented);
