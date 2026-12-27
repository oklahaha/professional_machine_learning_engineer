#!/usr/bin/env node
// Build data/notes.json — the DSAI revision notes — from the static pages in
// ../DSAI/revision-notes/. Each page is one lecture (COM6004-ch5.html) written to a fixed
// template (see that folder's TEMPLATE in the original notes project): a topbar with a
// `.crumb`, then `<main>` holding a `.meta` line, the `<h1>`, the content and a `.pager`.
//
// With `ccna`, build data/ccna-notes.json from ../Cisco-CCNA-200-301/revision-notes/:
// one page per course section (s25.html), whose crumb files it under an exam domain
// ("3.0 IP Routing › Section 20"), and guide.html, which comes first.
//
// With `pmle`, build data/pmle-notes.json the same way from ../PMLE/revision-notes/:
// one page per study section (s01.html..s15.html) grouped by the six exam sections
// ("1.0 Low-code AI › Section 1"), plus guide.html first.
//
// Only the content is kept. The topbar, the pager and the page's own scripts are dropped:
// the app draws its own chrome and generates prev/next from the order here, so the pages'
// relative `.html` links never reach the browser. Math stays as `$$…$$` / `\(…\)` source and
// is typeset by KaTeX when the route is prerendered (lib/notes.ts), not by a CDN script.
//
// Like `npm run cards` this is safe to re-run: the HTML pages are the source of truth.
// Anything that would execute or load in the browser (a script, an inline handler, an
// image, a stray link) is a hard failure — the body is injected with dangerouslySetInnerHTML.
//
// Usage: node scripts/build-notes.mjs [ccna|pmle] [--dir <path>]

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { dataPath, sourceDir } from "./dsai-common.mjs";

const rawArgs = process.argv.slice(2);
const dirIdx = rawArgs.indexOf("--dir");
const posArgs = rawArgs.filter((_, i) => dirIdx === -1 || (i !== dirIdx && i !== dirIdx + 1));
const TARGET = posArgs.includes("ccna") ? "ccna" : posArgs.includes("pmle") ? "pmle" : "dsai";
const CONFIG = {
  dsai: {
    relDir: [],
    page: /^[A-Z]+\d+-[a-z0-9]+\.html$/i,
    route: "/dsai/notes/",
    out: "notes.json",
    hint: "COURSE-unit",
    matchCoursePrefix: true,
  },
  ccna: {
    relDir: ["..", "Cisco-CCNA-200-301"],
    page: /^(guide|labs|drag-drop|s\d+)\.html$/,
    route: "/ccna/notes/",
    out: "ccna-notes.json",
    hint: "sNN",
    matchCoursePrefix: false,
  },
  pmle: {
    relDir: ["..", "PMLE"],
    page: /^(guide|s\d+)\.html$/,
    route: "/pmle/notes/",
    out: "pmle-notes.json",
    hint: "sNN",
    matchCoursePrefix: false,
  },
}[TARGET];
const DIR = dirIdx !== -1 ? sourceDir() : resolve(sourceDir(), ...CONFIG.relDir, "revision-notes");
const PAGE = CONFIG.page;
const ROUTE = CONFIG.route;
const OUT = CONFIG.out;

if (!existsSync(DIR)) {
  console.error(`FAILED — source directory not found: ${DIR}`);
  process.exit(1);
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const cp = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
const text = (html) => decode(html.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

const files = readdirSync(DIR)
  .filter((f) => PAGE.test(f))
  // A course's exam revision guide (COM6001-revision, COM6002-exam) closes its course instead of sorting before w1.
  .sort((a, b) => {
    const [ca, cb] = [a.split("-")[0], b.split("-")[0]];
    const last = (f) => Number(/-(revision|exam)\.html$/i.test(f));
    return ca === cb && last(a) !== last(b) ? last(a) - last(b) : a.localeCompare(b, undefined, { numeric: true });
  });

if (files.length === 0) {
  console.error(`FAILED — no ${CONFIG.hint}.html pages in ${DIR}`);
  process.exit(1);
}

const slugs = new Set(files.map((f) => f.replace(/\.html$/i, "")));
const out = [];
const hard = [];

for (const file of files) {
  const slug = file.replace(/\.html$/i, "");
  const src = readFileSync(resolve(DIR, file), "utf8");
  const fail = (msg) => hard.push(`${file}: ${msg}`);

  const crumb = src.match(/<span class="crumb">([^<]*)<\/span>/);
  const main = src.match(/<main>([\s\S]*)<\/main>/);
  if (!crumb || !main) {
    fail("no .crumb or <main> — not written from the template");
    continue;
  }

  // "COM6004 Data Mining › Chapter 5"
  const cm = decode(crumb[1]).match(/^(\S+)\s+(.+?)\s*›\s*(.+)$/);
  if (!cm) {
    fail(`crumb "${crumb[1]}" is not "CODE Course title › Unit"`);
    continue;
  }
  const [, course, courseTitle, unitLabel] = cm;
  if (CONFIG.matchCoursePrefix && !slug.startsWith(course + "-")) fail(`file name says ${slug.split("-")[0]}, crumb says ${course}`);

  let body = main[1];
  const h1 = body.match(/<h1>([\s\S]*?)<\/h1>/);
  const meta = body.match(/<p class="meta">([\s\S]*?)<\/p>/);
  if (!h1) fail("no <h1>");
  body = body
    .replace(/<p class="meta">[\s\S]*?<\/p>/, "")
    .replace(/<h1>[\s\S]*?<\/h1>/, "")
    .replace(/<nav class="pager">[\s\S]*?<\/nav>/, "")
    .trim();

  // The original pages numbered their sections in script (s1, s2…); do it here, so the table
  // of contents and any shared #s3 link keep working without running anything in the browser.
  const headings = [];
  body = body.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner) => {
    const id = `s${headings.length + 1}`;
    headings.push({ id, text: text(inner) });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  if (headings.length === 0) fail("no <h2> sections");

  // The overview box opens with an <h3> straight under the page's <h1>, skipping a level (axe
  // "heading-order", on every page). Promote it to an <h2> carrying a class, so the numbering
  // above, which matches bare <h2>s only, keeps it out of the contents. CSS sizes it as an h3.
  body = body.replace(/(<div class="overview">\s*)<h3>([\s\S]*?)<\/h3>/g, '$1<h2 class="overview-title">$2</h2>');

  // A comparison table whose corner cell is empty labels its rows in the first column. Make those
  // labels row headers, so a screen reader reads "意思" with each cell of that row (axe
  // "td-has-header"). CSS keeps them looking like the plain cells they were.
  body = body.replace(/<table\b[^>]*>[\s\S]*?<\/table>/g, (table) =>
    /^<table\b[^>]*>\s*(?:<thead>\s*)?<tr>\s*<th>\s*<\/th>/.test(table)
      ? table.replace(/(<tr>\s*)<td>([\s\S]*?)<\/td>/g, '$1<th scope="row">$2</th>')
      : table,
  );
  // An empty header cell (the corner, or a blank column head) heads nothing; a header with no
  // text is announced as a blank (axe "empty-table-header"). Make it a plain cell.
  body = body.replace(/<th>\s*<\/th>/g, "<td></td>");

  // A cross-reference to a sibling page ("see Week 3") becomes that page's route.
  body = body.replace(/(<a\b[^>]*href=")([^"#]+)\.html(#[^"]*)?"/gi, (m, pre, name, hash = "") =>
    slugs.has(name) ? `${pre}${ROUTE}${name}${hash}"` : m,
  );

  if (/<(script|style|link|iframe|img|object|embed|form|input|svg|audio|video|source|math|base|meta|button|frame|frameset|portal)\b/i.test(body))
    fail("body contains a disallowed active or media element");
  if (/[\s/"']on[a-z]+\s*=/i.test(body)) fail("body contains an inline event handler");
  for (const m of body.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    const rawHref = (m[1] ?? m[2] ?? m[3] ?? "").trim();
    const href = decode(rawHref).replace(/[\u0000-\u0020]+/g, "");
    if (/^(javascript|data|vbscript):/i.test(href)) fail(`unsafe href protocol: ${rawHref}`);
    else if (!/^(https?:\/\/|#)/.test(href) && !href.startsWith(ROUTE))
      fail(`relative link ${rawHref} would not resolve inside the app`);
  }
  for (const tag of ["div", "details", "table", "pre", "ul", "ol"]) {
    const open = (body.match(new RegExp(`<${tag}\\b`, "g")) ?? []).length;
    const close = (body.match(new RegExp(`</${tag}>`, "g")) ?? []).length;
    if (open !== close) fail(`${open} <${tag}> but ${close} </${tag}>`);
  }

  out.push({
    slug,
    course,
    courseTitle,
    unitLabel,
    title: h1 ? text(h1[1]) : slug,
    meta: meta ? text(meta[1]) : "",
    headings,
    html: body,
  });
  console.log(`  ${slug.padEnd(14)} ${String(headings.length).padStart(2)} sections  ${String(body.length).padStart(6)} B`);
}

// One course title per code: the crumb is hand-written on every page, so a typo would split a course.
const titles = new Map();
for (const n of out) {
  const seen = titles.get(n.course);
  if (seen && seen !== n.courseTitle) hard.push(`${n.slug}: course title "${n.courseTitle}" ≠ "${seen}"`);
  titles.set(n.course, n.courseTitle);
}

if (hard.length) {
  console.error(`\nFAILED — ${hard.length} error(s); nothing written:`);
  for (const h of hard.slice(0, 60)) console.error("  ✗ " + h);
  process.exit(1);
}

// The CCNA files are numbered across domains; group them, as previous/next stay within a course.
// A no-op for DSAI, whose file names start with the course.
const GUIDE_ORDER = { guide: 0, labs: 1, "drag-drop": 2 };
const first = (n) => GUIDE_ORDER[n.slug] ?? 3;
out.sort((a, b) => first(a) - first(b) || a.course.localeCompare(b.course));

writeFileSync(dataPath(OUT), JSON.stringify(out, null, 2) + "\n");
console.log(`\nWrote ${out.length} pages to data/${OUT}`);
console.log(`  courses: ${titles.size} [${[...titles].map(([c, t]) => `${c} ${t}`).join(", ")}]`);
