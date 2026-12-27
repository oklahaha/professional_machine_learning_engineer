# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`quiz-app/` (Next.js App Router + TypeScript + Tailwind) serves **four study sources** that
share a build, a theme and a Docker image. `/` is a home page that picks one:

- **PMLE** — `/pmle` (a hub) with two modes for the **Google Professional Machine Learning Engineer**
  exam: `/pmle/quiz` — a responsive multiple-choice quiz (old `/pmle?q=&s=` bookmarks redirect here);
  and `/pmle/notes` — **revision notes** (16 pages: exam guide + 15 study sections covering all 6 exam
  sections / 15 official objectives), built from `PMLE/revision-notes/*.html`. The PDFs in `PMLE/` are
  its source exam dumps — reference material, not code.
- **AIF-C01** — `/aif`: the same quiz for the **AWS Certified AI Practitioner** exam, from
  `AIF-C01/AIF-C01-dump.pdf`. It is the PMLE app with a different bank — see "AIF-C01" below.
- **DSAI** — `/dsai` (a hub) with three modes over the MSc in Data Science and AI material in `DSAI/`:
  `/dsai/flashcards` — **Anki-style spaced repetition** built from `DSAI/*.csv`; `/dsai/quiz` —
  **multiple choice** built from `DSAI/*.json`; and `/dsai/notes` — **revision notes**, one page per
  lecture, built from `DSAI/revision-notes/*.html`. `/flashcards` 308-redirects to `/dsai/flashcards`.
- **CCNA** — `/ccna` offers `/ccna/flashcards` and `/ccna/notes` for **Cisco CCNA 200-301 v2.0** (from
  3 February 2027) and a multiple-choice quiz at `/ccna/quiz` from the 2024 bank.

PMLE, AIF-C01 and CCNA share the quiz UI. Each has its own data and localStorage key.
All four quizzes share `validAnswers` for checking saved selections against their own banks.
Within DSAI the cards and quiz share `lib/dsai.ts` (unit derivation, course
labels), `lib/deck.ts` (the course/unit filter) and `RichText` (inline `code` + KaTeX `$math$`); the
notes share none of those, only the `DSAI/` folder and the `ModeSwitch`.

## Commands (run inside `quiz-app/`)

```bash
npm install
npm run dev        # dev server at http://localhost:3000
npm run build      # production build (Next.js standalone output)
npm start          # serve the production build
npm run extract    # regenerate the base-285 data/questions.json (guarded; see below)
npm run validate   # structural integrity check of data/questions.json
npm run validate:aif  # the same check for data/aif-questions.json
npm run extract:aif   # re-extract the AIF-C01 bank from its PDF (guarded; needs pdftotext)
npm run cards      # rebuild data/cards.json from DSAI/*.csv (safe to re-run)
npm run mcq        # rebuild data/dsai-questions.json from DSAI/*.json (safe to re-run; validates)
npm run notes      # rebuild data/notes.json from DSAI/revision-notes/*.html (safe to re-run; validates)
npm run cards:ccna # rebuild data/ccna-cards.json and public/ccna-cards/ from the Anki .apkg and v2-cards.json (safe to re-run)
npm run exhibits:ccna # restore public/ccna-quiz/ from the local PDF (needs pdftohtml)
npm run notes:ccna # rebuild data/ccna-notes.json from Cisco-CCNA-200-301/revision-notes/*.html (same builder)
npm run notes:pmle # rebuild data/pmle-notes.json from PMLE/revision-notes/*.html (same builder)
npm run validate:cards  # structural integrity check of data/cards.json
npx tsc --noEmit   # type-check the app and Node tests
npm test           # unit tests (node:test; Node strips the TS, no test deps)
```

Docker: `docker compose up --build` (serves on :3000). In this environment the Docker daemon requires
elevated access — use `sudo docker ...` and disable the Bash sandbox for docker commands.

There is no linter configured yet. Tests are `node --test` over `lib/*.test.ts`.

**Fonts are self-hosted** (`app/fonts/*.woff2` via `next/font/local` in `app/layout.tsx`), so the build
needs no network. Do not switch back to `next/font/google`: it downloads the files during `next build`,
and on Vercel and in Docker that failed with "next/font/google queries have exactly one entry".

## UI work

For any UI/visual work, load the `taste-skill:design-taste-frontend` skill first.

## Architecture

**The data pipeline is the non-obvious part.** The question bank is *extracted from an obfuscated PDF*,
not authored by hand:

- `quiz-app/scripts/extract-questions.mjs` (reads `PMLE/`) — a **zero-dependency** Node script (uses only built-in
  `zlib`). The source PDF (`Google-...+解密.pdf`) hides text with a **per-font Caesar byte-shift** and
  draws option letters and bodies at *separate coordinates*, so naive text extraction scrambles the
  reading order. The script: inflates each content stream → picks the byte-shift that maximizes English
  word hits → runs a **minimal PDF text-matrix interpreter** (`BT/Tm/Td/TD/T*/Tj/TJ`) to recover real
  reading order → strips repeating page furniture → splits on `Question #:N` → parses stem/options/
  `Answer:`/Explanation. It writes `quiz-app/data/questions.json` and validates structure.
- Of 285 questions, ~259 extract cleanly; ~26 carry source-PDF defects and are tagged
  `needsReview: true` with a `flags` array (e.g. `few_options`, `empty_option`). They are kept, not
  dropped, and surfaced with a warning badge in the UI. (That is the *extractor's* raw output — in the
  committed JSON most of those defects have since been repaired from the 339题 PDF; see below.)
- **`data/questions.json` is the committed union of 417 questions**, not just the extractor's output.
  It is the 285 above, **plus 24** questions unique to the ExamTopics 304-set (recovered by OCR from the
  image-based `试题答案评论` PDF; they carry `source: "ExamTopics #N (community-voted answer)"`), **plus 74**
  from `Professional Machine Learning Engineer 339题 答案修正版.pdf`, **plus 34** from the newest dump,
  `Professional Machine Learning Engineer 375题 答案修正版.pdf` (`quiz-app/REVIEW-375.md`).
  The `Question` type has an optional `source?: string`. Most questions are single-answer; the six
  "choose two" items have two answer letters.
- **The 339题 and 375题 PDFs are the best sources in the repo and need no custom extractor** — unlike the
  解密 dump they have a clean text layer, so plain `pdftotext` recovers every question verbatim. Gotchas,
  identical in both: the vertical watermark `店铺：学习小店66` is laid out one fragment per line, and its
  trailing bare `6` carries no CJK — a CJK-only filter leaves it behind and it bleeds into the text of
  ~92 questions (drop a lone `6` line whose predecessor is `店6`). Question 29's option letters are drawn
  detached from their bodies, so that one question must be reconstructed by hand. `QUESTION n` is not
  always at the start of a line — 13 markers sit behind a page-break form feed, so split on `\f` first.
  And `pdftotext` **drops the soft hyphen when it merges a wrapped line**, welding two words together
  (`cloudbased`, `outof-memory`, and six broken reference URLs in the 375题 block); every such weld makes
  its line abnormally long, which is how they were enumerated.
- **The 375题 PDF revises no answers.** Despite the 答案修正版 label, diffing it against the 339题 PDF
  question-by-question yields **zero** answer changes across all 339 shared questions — it is the same key
  with 36 questions appended. Its real correction arrives disguised as a new question: #373 reprints
  Q375 with a materially revised stem that moves the answer. **When a new dump lands, diff it against the
  previous dump before diffing against the bank** — that is what separates "the dump changed its mind"
  from "the bank was deliberately corrected", and it is the difference between a 1-answer edit and
  wrongly reverting 44 doc-backed corrections.
- The 339題 source repaired 33 records. Q235 was later restored from Q72 (339題 #229).
  Both records have the same stem, surviving option B and key C. Keep both ids for saved progress.
- **The first 383 questions have been independently re-reviewed against official Google Cloud docs**
  (`quiz-app/REVIEW-FULL.md`). 27 answers were corrected. **19 questions remain flagged**
  after restoring Q235. `needsReview` means
  *"do not trust this answer"*, and the `flags` say why: `answer_disputed` (expert reviews conflict),
  `duplicate_conflict` (the bank stores the same question twice with different answers),
  `ambiguous` (two defensible options, or the stem lost a figure/code block), `defective_source`.
- **Every question carries a `domain` (1–6): its section of the official Google exam guide** — 1 low-code,
  2 data & collab, 3 training, 4 serving, 5 pipelines, 6 monitoring. `lib/domains.ts` is the single source
  of truth for the titles, the real exam's weights, and each section's colour. The bank does **not** mirror
  the exam's weighting (§3 is 23% of the bank vs ~21% of the exam; §4 is 15% vs ~20%), which is why the UI
  shows the exam weight next to your per-section accuracy — `npm run validate` prints that comparison.
  Domains were assigned by classifying each question against the guide's own sub-bullets, keyed on **what
  the correct answer turns on, not what the scenario mentions**: a question set on a deployed model whose
  answer is "use tf.Transform" is §5, not §6; metric-selection questions ("which metric for an imbalanced
  classifier?") are §2, not §3. Re-classifying by keyword would get those wrong.
- The `Question` type has an optional **`reference`** — official `cloud.google.com` doc URLs, space
  separated, carried by 10 of the 375题 questions. `QuestionCard.tsx` renders them as a link list under
  the explanation, via `parseReferences` (`lib/format.ts`), which splits, de-duplicates, and **drops
  anything that is not an absolute http(s) URL** — the value reaches an `<a href>` and React does not
  sanitise href, so a hand-edited `javascript:` URL would otherwise execute on click. `npm run validate`
  hard-fails on such a URL (never exempted for `needsReview` records — it is a scripting vector, not a
  text defect) and `npm test` asserts an **exact count** of 10 records / 23 URLs, so adding references
  means updating it in `lib/format.test.ts`. Repair any welded URL before storing it (see above).
- The `Question` type has an optional **`reviewNote`** — a plain-English sentence saying what to verify.
  `QuestionCard.tsx` renders it as an amber panel once the answer is revealed. If you flag a question,
  always set a `reviewNote`, and remember `npm run validate` hard-fails unless
  `needsReview === (flags.length > 0)`.
- **`npm run extract` regenerates only the base 285.** It **refuses to overwrite** a union
  `data/questions.json` (any records with a `source`, or more than it parsed) unless given `--force` —
  running it with `--force` would destroy the other 132 questions and all the answer corrections.
  The merge pipelines are not committed; the JSON is the source of truth and hand-editing it is the
  supported way to fix a question. Run `npm run validate` after any data edit — it hard-fails on
  structural errors even on questions flagged for review.
- **Answer letters are not comparable across dumps.** The same question is often reprinted with its
  options reordered or reworded (AI Platform-era vs Vertex AI-era), so a differing `Correct Answer`
  letter usually means the *options* moved, not that the answer changed. When reconciling a new dump,
  compare the **text of the correct option**, never the letter — 23 questions would have been corrupted
  by copying letters across. Where a dump's answer is provably wrong on the merits (verified against
  Google Cloud docs), the existing answer is kept; 7 such "corrections" in the 339题 PDF were rejected.
- The UI is **multi-answer aware**: a question with two answer letters (a "choose two")
  renders as multi-select and is scored by exact set match. This is driven purely off
  `answers.length > 1` — to make a question "choose 2", edit only its `answers` array; no UI change.
  Selection state persists under `localStorage` key `pmle-practice-v3` (answers are label arrays).
- **Option text carries an implicit formatting contract.** The extractor flattens multi-step options
  onto one line ("1. Do X 2. Do Y"); `lib/format.ts` re-splits them so each step renders on its own
  line (107 options today). It is deliberately conservative — anything ambiguous (a skipped number, a
  quantity like "with 2 n1-highcpu-64 machines") renders verbatim rather than risk a wrong split. If a
  hand-edited option should render as a list, number it contiguously from 1; `npm test` guards this —
  and the guard asserts an **exact count**, so adding questions means updating it in `lib/format.test.ts`.
- **Explanations render as paragraphs.** `splitExplanation` (`lib/format.ts`) starts a paragraph at
  each sentence opening "Option X" / "Options X and Y" and splits off the trailing `References:` run:
  bracketed titles (`[A | B] [C]`) become a list, welded ones ("Collaborative filtering Word2vec…")
  stay one line, because nothing separates them. `npm test` asserts **exact counts** (165 split
  explanations, 13 reference lists) and that no text is lost. The dumps' glued footnote digits
  ("target user1.") were stripped from the 36 explanations that had a 1…n run of them; a lone digit
  was left alone, since it cannot be told from a real number.
- **A stem may carry a code listing in ``` fences.** The extractor drops the source PDF's code blocks,
  so stems like q39's ("...with Keras APIs using this code:") were left dangling; the listing is restored
  by hand into the `question` string inside a fence, and `splitCodeBlocks` (`lib/format.ts`) splits the
  stem into prose and code runs that `QuestionCard` renders as a scrollable `<pre>` — the only way
  indentation survives, since the prose is `whitespace-pre-line`. An unfenced stem is a single text run
  and renders exactly as before; an unterminated fence renders verbatim rather than swallowing the
  question. `npm test` asserts an **exact count** of fenced stems, so restoring another listing means
  updating it in `lib/format.test.ts`.
- `data/questions.json` is **baked into the client bundle at build time** (imported by
  `lib/questions.ts`) — there is no backend, database, or runtime PDF/OCR parsing.

**The app** is fully client-side interactive:

- `components/PracticeApp.tsx` (`"use client"`) owns all state: current position, per-question answers,
  a shuffled question order, and progress. It persists to `localStorage` key `pmle-practice-v3`.
  **Both quizzes always shuffle questions and options** — there is no In order / Shuffle options
  toggle. A stored `orderMode: "sequential"` or `shuffleOpts: false` (from before) is replaced by a
  fresh shuffle and random option seed on load; answers are kept — also when the bank grows: the
  stored state is parsed by `parsePractice` (`lib/practice-store.ts`, tested), which only reshuffles an
  order that no longer fits. **Every mode adopts another tab's writes** via the `storage` event (quizzes:
  answers; flashcards: schedules, log, limits), or the last tab to save would erase the other's. **Reset** clears the
  answers and reshuffles both. PMLE, AIF and the DSAI quiz ask for confirmation and show Reset
  next to the question-number field in the fixed bottom bar on phones.
- `components/QuestionCard.tsx` is presentational: renders the stem/options, handles select →
  check/reveal → correct-highlight + explanation.
- `app/pmle/page.tsx` is the PMLE hub linking to `/pmle/quiz` (`<PmleApp />`, which hands the PMLE bank to
  `PracticeApp`) and `/pmle/notes` (`NotesIndex` / `NotePage` with `PMLE_NOTES`). `PmleLegacyRedirect`
  keeps old `/pmle?q=&s=` deep links forwarding to `/pmle/quiz`. `app/page.tsx` is the source picker (a
  server component — it reads the banks' sizes at build time and ships none of them to the browser).

## AIF-C01 (`/aif`)

- **One app, two banks.** `PracticeApp` takes a `bank` prop (`Bank`: questions, domains, storage key,
  title); `components/PmleApp.tsx` and `components/AifApp.tsx` are the thin client modules that import
  a bank's JSON and render it. Keep the JSON import in those client modules — passed from a server
  page, the whole bank would be serialised into the HTML too. Everything in the PMLE notes about the
  UI (shuffle, deep links `?q=&s=`, multi-answer, keys) applies to both; a change to `PracticeApp`,
  `QuestionCard` or `DomainPanel` changes both. Storage key `aif-practice-v1`.
- **Data.** `data/aif-questions.json` — **533 questions** (24 "choose two"), same `Question` shape.
  `scripts/extract-aif.mjs` runs `pdftotext` (clean text layer) and parses `QUESTION n` blocks. As with
  PMLE, **the JSON is the source of truth and hand-editing it is supported**; the extractor refuses to
  overwrite it without `--force`, and with `--force` keeps each question's `domain` by id but loses
  any other hand edit.
- **ids are the dump's own question numbers, so they have gaps**: the 38 HOTSPOT questions are
  skipped (their choices and answers are images). Do not renumber — stored answers are keyed by id.
- **Same PDF gotchas as the PMLE 339题/375题 dumps** (same shop watermark): the lone watermark `6`
  lines are dropped wholesale, and soft-hyphen welds (`wellsuited`, `nocode`) are repaired from a
  hand-enumerated map in the script (found as lines over 115 characters).
- **`domain` is 1–5, the AIF-C01 exam guide's content domains** (`AIF_DOMAINS` in `lib/domains.ts`),
  assigned by reading each question, keyed on what the correct answer turns on: Guardrails → §4 even
  when the scenario is a prompt attack; prompt-injection *concepts* → §3 (the guide files them under
  prompt engineering); FM metrics (ROUGE, BLEU) → §3 but classifier metrics (F1, accuracy) → §1;
  interpretable-model choice → §4; Bedrock pricing and service identification → §2.
- **The answers have not been reviewed against AWS docs** — they are the dump's own key. Nothing is
  flagged `needsReview` yet; flag and add a `reviewNote` as with PMLE when one proves wrong.

## DSAI (`/dsai`)

Self-contained from PMLE. Nothing here is shared with the PMLE quiz except the Tailwind theme, `Tile`
and the `ModeSwitch` pill.

- **Source layout.** `DSAI/` holds one deck per file stem, `COURSE_Unit` (`COM6001_Lecture_1`), as a
  pair: `.csv` = flashcards, `.json` = multiple choice. `scripts/dsai-common.mjs` maps a stem to
  course/unit — **leading zeros are dropped** (`Lecture_05` → `Lecture_5`, the folder spells both) —
  and holds the content hash. Both builders sort files naturally and take course/unit from the
  **file name**, so a deck's cards and questions always filter together.

## DSAI flashcards (`/dsai/flashcards`)

- **Data.** `scripts/build-cards.mjs` (zero-dep) reads every `*.csv` in `DSAI/` — two columns,
  Front,Back, **no header and no tags** (both still accepted if present; a `COURSE::UNIT::topic` tag
  overrides the file name) — and writes `quiz-app/data/cards.json` — **1,813 cards**, 4 courses,
  42 units. `topic` is `""` and `tag` is `COURSE::UNIT` for tagless rows. Any other third column stops the
  build: it is a comma without quotes that cut a question or answer in two. Unlike `npm run extract`, it is
  **safe to re-run**: the CSVs are the source of truth and
  nothing in `cards.json` is hand-edited. Courses and units in `lib/cards.ts` are derived from the data,
  never hardcoded, which is the whole reason a new CSV needs no code change.
- **Card ids are content hashes, not row numbers** — this is the load-bearing decision. SRS state lives
  in `localStorage` keyed by id, so positional ids would renumber the deck the moment a new CSV landed
  and silently wipe the review history. `id = fnv1a48(course::unit::front)`. Verified: adding a deck and
  reversing a file's row order preserved all 299 existing ids. The trade-off is that editing a card's
  *Front* resets that card's schedule, so `npm run cards` prints an id diff against the committed bank
  and `npm run validate:cards` hard-fails on a card whose stored id no longer hashes from its own text.
  **Never renumber cards, and never hand-edit `front`/`course`/`unit` in cards.json** — edit the CSV and
  rebuild.
- **The scheduler is `lib/srs.ts`: pure functions, no storage, no React, `now` always passed in.** That
  is what makes it testable against a fixed clock and keeps SSR from disagreeing with the client about
  what is due. SM-2 as Anki implements it: learning steps 1m/10m, graduating 1d, Easy 4d, ease ±0.15
  (floor 1.3), lapse → relearning at the 1-day floor. Reviews are day-granular (due at local midnight);
  learning steps are minute-precise.
- **Graduating intervals are never fuzzed; review intervals are.** The Easy button promises 4 days and
  must deliver exactly 4, or the preview on the button lies. Fuzz is seeded off the card id (the LCG
  from `lib/present.ts`), so it is deterministic across reloads and reproducible in tests.
- `previewIntervals` is literally `schedule()` run four times, so a grade button can never drift from
  what clicking it does. Keep it that way rather than computing labels separately.
- **The deck filter is two selections, not one** (`lib/deck.ts`, pure and data-free like `srs.ts`;
  `filterCards` is generic, so the DSAI quiz uses it too):
  whole courses, plus `COURSE::UNIT` keys that *narrow* their course to those units. So picking a
  unit of an already-whole course replaces the whole-course selection rather than nesting inside
  it — the two lists can never contradict each other. `DeckPanel` opens each course onto its units
  (Lecture 1, Module 2A…) so a session can be cut to one lecture. Unit **labels are derived, never
  hardcoded** (`lib/dsai.ts`): a file-name unit just has `_` spaced out; a tag code (`Lab1`) falls
  back to the source stem minus the course prefix. Both selections persist under the same `msc-cards-srs-v1` key (added
  fields, still `version: 1` — bumping it would throw away real review history) and are pruned on
  load against what the bank actually has.
- **The controller is queue-based, not positional.** `PracticeApp` walks a fixed `order` with a `pos`
  cursor; `FlashcardApp` holds a due queue and rebuilds it when it empties. A card still in learning is
  re-inserted a few cards later (`requeue`), never immediately. Do not copy the `order`/`pos` mechanic
  here.
- **Shuffle** is always on (no toggle; a stored seed of 0 gets a random one on load, and
  Reset review history deals a new one). It is `QueueOptions.shuffleSeed` in `buildQueue`: new cards are drawn in
  an order keyed by `seedFrom(id, seed)` (so the same seed introduces the same cards day to day),
  today's reviews are dealt in seeded order *after* the cap takes the most overdue, and learning
  steps are never shuffled. 0 = deck order (still supported by `buildQueue`, never used by the app); the seed persists in
  `msc-cards-srs-v1`. **Limits** (daily new/review caps, and the history reset) is a collapsed
  panel above Decks in the rail, shut by default.
- **Undo is one step and in memory only** (`Z`, or the button under the card): it restores the
  `states`/`log`/`queue` captured just before the last grade. Anything else that rebuilds the queue
  (filter, limits, shuffle, reset) drops it, since the snapshot would no longer match the deck.
- **Storage key `msc-cards-srs-v1`** (the quiz's `pmle-practice-v3` is untouched). `load()` prunes
  orphaned ids and coerces every numeric field into range — stored state can be months old or
  hand-edited, and a NaN interval would wedge the queue.
- `lib/srs.test.ts` is deliberately free of deck-size assertions, unlike the exact-count tests in
  `lib/format.test.ts` — adding cards must not break the scheduler tests.
- The sources carry no course titles, so none were invented. `COURSE_TITLES` in `lib/dsai.ts` is empty
  and the UI falls back to the code; fill it in and both DSAI modes pick it up.

## DSAI quiz (`/dsai/quiz`)

- **Data.** `scripts/build-mcq.mjs` reads `DSAI/*.json` (arrays of `{question, options:[{label, text,
  Explanation}], answers, hints, course, week}`) and writes `data/dsai-questions.json` — **853
  questions**, all single-answer. It renames `Explanation`→`explanation` and `hints`→`hint`, ignores
  the record's `course`/`week` in favour of the file name, and **hard-fails without writing** on an
  empty deck, unmatched answer, duplicate question or choice, or option count outside 2–8.
  Both DSAI builders preserve spaces inside examples for display. They still collapse whitespace
  when computing ids so that existing schedules and answers survive a rebuild.
- `components/DsaiQuizApp.tsx` mirrors `PracticeApp`'s order/pos model (persisted full-bank `order`
  of **ids**, filter as a presentation cut, restart at 0 on filter change) under storage key
  `dsai-mcq-v1`. `load()` keeps stored order for ids that still exist, deals new ones in at random
  positions (appending them hid a new deck behind the whole bank), drops orphans.
- **Option shuffle** (always on) is `lib/mcq-present.ts` — DSAI's own copy of the PMLE
  presenter, not a shared one. Answers/pending stay in original-label space; only `McqCard` sees
  display labels. Each option's explanation travels with it, and no DSAI text cites an option by
  letter, so nothing in the prose is remapped. `shuffleOpts`/`optSeed` persist in `dsai-mcq-v1`.
- `McqCard` shows a hint before answering and **each option's own explanation under it** after
  checking — that per-option feedback is the reason it is not a reuse of the PMLE `QuestionCard`.
- **Code in options is marked in the source.** Options that are expressions (`df.head()`,
  `(lambda x, y: x - y)(10, 4)`) are wrapped whole in backticks, and code tokens inside prose options
  and option explanations (`inplace=True`, `pd.merge()`) inline, in `DSAI/*.json` itself. Question
  text was deliberately left alone: it is hashed into the id, so editing it would reset that
  question's history. Mark code the same way when adding a deck.
- **Text markup.** DSAI text uses inline `` `code` `` and `$LaTeX$` heavily (~1,050 formulas;
  `\frac`, `\bar`, `\sqrt`…). `lib/rich.ts` splits runs (unclosed delimiter → literal text, `\$` →
  dollar); `components/RichText.tsx` renders math with KaTeX (`throwOnError: false`, `trust` off).
  Used by both McqCard and Flashcard. All current formulas render without error — re-check after
  adding decks by looping `splitInline` + `katex.renderToString(…, {throwOnError: true})`.

## DSAI revision notes (`/dsai/notes`)

- **Data.** `DSAI/revision-notes/*.html` are static pages written to one template (copied from
  `/home/ubuntu/DSAI/revision-notes/pages/`, where they were authored — re-copy and rebuild after
  editing them there). `scripts/build-notes.mjs` (zero-dep) keeps only each page's `<main>` content
  and writes `data/notes.json` — **47 pages**, 4 courses. Course code, course title and unit label come
  from the page's `.crumb`; order is the file names sorted naturally (`m3` < `m3a` < `m3b`), except that a
  `COURSE-revision` or `COURSE-exam` exam guide sorts last in its course. It drops
  the pages' topbar, pager and scripts, numbers the `<h2>`s `s1…`, rewrites a sibling link
  (`COM6001-w3.html`) to `/dsai/notes/COM6001-w3`, and **hard-fails without writing** on a script,
  inline handler, image, `javascript:` URL, any other relative link, or unbalanced block tags — the
  body is injected with `dangerouslySetInnerHTML`.
  For accessibility it also rewrites three things the source pages get wrong on every page: the
  overview's `<h3>` becomes `<h2 class="overview-title">` (no h1→h3 skip; the class keeps it out of
  the numbered contents, which only matches bare `<h2>`), a table whose corner cell is empty gets
  `<th scope="row">` row labels, and any empty `<th>` becomes `<td>`. Only header cells holding
  nothing but a formula still fail axe `empty-table-header` — a checker limit: KaTeX's MathML is read.
- **Server-only.** `lib/notes.ts` imports both notes banks (DSAI's and CCNA's, 2.4 MB); only
  server code may import it. The pages are thin wrappers over `NotesIndex` and `NotePage`, which take a
  `NoteSource`.
  Every lecture is prerendered (`generateStaticParams`, `dynamicParams = false`), and math
  (`$$…$$`, `\(…\)` — a lone `$` is prose) is typeset by KaTeX at build time via `renderMath`
  (`lib/notes-math.ts`), skipping `<pre>`/`<code>`. No KaTeX CDN, no auto-render script.
  `npm test` typesets every formula with `throwOnError: true`.
  Code blocks (`<pre><code>`) are syntax-coloured the same way, at build time, by `highlightCode`
  (`lib/notes-code.ts`): four token classes (`tk-c/s/k/n`), Python keywords only, inline `<code>`
  untouched; `npm test` asserts every block's visible text is unchanged.
- **Islands** (`components/NotesReader.tsx`): the scroll-tracking contents list, and `NotesCodeScroll`,
  which makes a code block, table or display formula that overflows sideways keyboard-focusable. It
  also gives an *inline* formula too wide for its line `.katex-wide` (an inline-block scroller), only
  those — making every inline formula one would drop them all off the baseline.
- **No page may be wider than the screen** (a phone then zooms out and the notes look narrow). Two
  causes were found and fixed: KaTeX's hidden `.katex-mathml` copy escaping the column (fixed app-wide
  by `.katex { position: relative }` in `globals.css`), and unbreakable tokens such as a source file
  name in the meta line (`break-words`). Re-check after adding decks: every route's
  `document.documentElement.scrollWidth` must equal the viewport width at 320 and 360px. The Exam only /
  Mark reviewed toggles and the "reviewed" ticks were removed, along with `lib/notes-store.ts`; a
  stale `dsai-notes-v1` key in a browser is simply never read.
- Callout colours keep the app's meanings: exam = amber, common mistake (`box warn`) = rose, tip =
  iris, cross-course link = cyan. Green never appears in a callout.

## CCNA (`/ccna`)

- **The DSAI screens, two decks.** `FlashcardApp` takes a `bank` (`CardBank` in `lib/cards.ts`: cards,
  storage key, names, what its two levels are called, which courses start picked); `DsaiCardsApp` and `CcnaCardsApp` are the thin
  client modules that own a deck's JSON, so neither route ships the other's. `NotesIndex` and `NotePage`
  take a `NoteSource` the same way. A change to any of those, `Flashcard` or `DeckPanel` changes both
  subjects. Storage key `ccna-cards-srs-v1`.
- **Source material is untracked.** `Cisco-CCNA-200-301/` holds Flackbox's slides and Anki deck, which are
  not ours to redistribute; `.gitignore` lets through only `revision-notes/` and `v2-cards.json`. The
  `PDF/` folder in it is a second, older course: its OSPFv3 and wireless slides fed the notes. The card
  pictures are slides as well, so `quiz-app/public/ccna-cards/` is ignored too: a build from git shows each
  picture's alt text instead (`Picture.tsx`). A Docker image built where the pictures are does
  contain them, so do not push one to a public registry.
- **Cards.** `scripts/extract-ccna-cards.mjs` (zero-dep: `unzip`, plus Node's own zstd and `node:sqlite`,
  so it needs a recent Node) writes **999 cards**. The Anki deck supplies 814. The other 185
  cover v2.0 additions and applied practice. Those live in `Cisco-CCNA-200-301/v2-cards.json` (hand-edited; section,
  front, back) and carry the topic "added for v2.0" in the card's header. A test compares them with the
  built bank, so an edit there without `npm run cards:ccna` fails.
- **Filing.** `course` is the exam domain (`3.0 IP Routing`), `unit` the course section (`25_…`). The deck
  names no domain: the `SECTIONS` table in the script assigns one to each section, by judgment, and `MOVED`
  the cards that differ. 130 cards on topics outside the v2.0 list (QoS, PAgP, RIP and EIGRP, WAN links, cloud
  models, REST and JSON…) are in **`Extra (not in v2.0)`**, which is off until picked: `CcnaCardsApp`
  passes the five domains as `start`, and an empty filter means those (`orStart` in `lib/deck.ts`), on a
  first visit, after Clear and after switching off the last domain.
- **Card ids are `<Anki note id>-<cloze number>`**, and for the added cards a hash of the front alone, so
  moving a card to another section or domain keeps its history. `npm run validate:cards` is DSAI-only; the
  CCNA bank is checked by `lib/ccna-cards.test.ts`.
- **The question side shows "Section 25", not the section's title** (`unitTitle` in `lib/deck.ts`): the
  title is often the answer. The answer side shows it in full.
- **Review notes.** The 814 imported prompts and answers retain their original wording. On 56 cards,
  `REVIEW` in the extractor puts the correction or context first on the answer side and labels the
  original answer. Key by Anki note id to cover all cloze variants. Edit authored cards in
  `v2-cards.json`. Changing an authored prompt changes its id, so keep it stable for answer corrections.
- **Pictures.** 87 cards have one, in `public/ccna-cards/` (not in git). A label the card hides is a
  `Mask`, placed in percent of the picture; `ask` marks the one being asked for. The front's `alt` text
  must describe the picture **without naming the hidden label**. In the script, `REDRAWN` replaces four
  masks that were drawn for an older picture and left the answers showing, and `REPEATED` covers labels a
  picture prints a second time. A picture that shrinks too far to read also shows its alt text
  underneath: over 480px wide on a phone, over 900px on a desktop.
- **Notes.** 40 hand-written pages in `Cisco-CCNA-200-301/revision-notes/`: `guide.html`, which maps the 29
  exam topics to pages and sorts first, companion guides `labs.html` (36 lab simulations) and `drag-drop.html`
  (155 drag-and-drop items), and `sNN.html` per section, in the DSAI template and through the
  same builder, which files a page by its crumb (`3.0 IP Routing › Section 20`). Written in Traditional
  Chinese with English terms and commands; a mistake in the slides is corrected openly in a `box note`.
  The meta line lists the page's v2.0 topic numbers; a test fails if a topic is on no page, or if the guide
  does not link every page that claims it. Parts the v2.0 list leaves out are named in one line under the
  overview ("v2.0 冇列出"), not deleted: Cisco says related topics may still appear. Their boxes are marked
  📘 課程重點; ⭐ 考試重點 is for listed topics only, and so are the Top-5 and the ⭐ cheat sheet.
  Checked against Cisco's documentation on 2026-12-27, sources and gaps in `quiz-app/REVIEW-CCNA.md`.
- **Device output, commands and ASCII diagrams go in `<pre class="plain"><code>`.** The highlighter colours
  only a bare `<pre><code>` and would read `R1#show …` as a Python comment; a test fails if a prompt lands
  in a coloured block. Diagrams are plain ASCII, since the monospace font has no CJK, and fit the desktop
  column at 69 characters (64 inside a box).
- **The quiz.** `CcnaQuizApp` uses `PracticeApp` with `data/ccna-questions.json` and `ccna-practice-v1`.
  Keep the PDF ids and printed labels when editing the curated bank. It has 1,204 multiple-choice
  questions and excludes drag-and-drop tasks and simulations. The five groups follow the closest
  revision section, including older topics outside v2.0. Each question links to a note after checking.
  Keep community-vote letters in original label space. `lib/present.ts` remaps them on display.
  The 419 exhibits stay out of Git. Run `npm run exhibits:ccna` before building to restore them.
  `lib/ccna-quiz.ts` identifies missing exhibits server-side. Hide those questions from practice
  and totals without removing their answers from storage. See `quiz-app/README.md`.

## Working notes

- **If you change the `Question` shape**, update all three of: the extractor's output object, the
  `Question` type in `lib/questions.ts`, and `QuestionCard.tsx`.
- **`npm run extract` cannot produce a shippable bank on its own any more**: `domain` is a judgment call
  that is not recoverable from the PDF, so the extractor emits `domain: 0` and `npm run validate`
  hard-fails on it. A regenerated bank must be re-classified against the exam guide before it will pass.
- The **domain filter is a presentation-layer cut**, like the option shuffle: `PracticeApp` persists the
  full 417-item `order` and derives the active run from it via `filterByDomain`, so a filter never
  reshuffles the bank — but it *does* restart you at the first question of the new cut. An empty filter
  means "all sections", which is why deselecting the last chip clears the filter rather than leaving an
  empty run; `filterByDomain` also refuses to return an empty array, because `order[pos]` must always
  resolve to a real question.
- **Sections are deliberately not colour-coded.** Green and red are load-bearing here — they mean
  right/wrong on the options, the verdict chip and the minimap — so spending them on section identity
  made a §4 badge read as a wrong answer. Colour tracks *score* (`PASS_MARK` in `lib/domains.ts`); the
  §N badge is neutral.
- **Both quizzes deep-link.** The URL mirrors the current question and filter via `replaceState`
  (PMLE `?q=<id>&s=<sections>`, DSAI quiz `?q=<id>&c=<courses>&u=<COURSE::UNIT,…>`) and **wins over
  `localStorage` on load**; a linked question the linked filter would hide clears the filter. The
  flashcards use queues and accept temporary `?section=` or `?unit=` filters. The notes index
  keeps the search in `?filter=` so Back restores it.
- **The rail's panels (`DomainPanel`, `DeckPanel`, `QuizDeckPanel`) default open on desktop and shut on
  a phone by CSS, not by an effect**: `userOpen` stays `null` until the first toggle, and the body
  renders `hidden lg:block`. Opening it from a `useEffect` after mount shoved the rail down on every
  desktop load (layout shift 0.03–0.05). Below lg, the score and filters appear above the card.
  Quiz maps start collapsed there and open to numbered targets centred on the current question.
  On reveal, flashcards scroll the grades into view when the whole card fits. Long answers start
  at the top. Zoom uses a modal dialog to keep focus and preserve the question masks.
- **Answer options are an ARIA radio group** (`role="checkbox"` for a "choose two"): one Tab stop,
  arrows move between options and, for a single answer, select. Both cards mark the list
  `data-options`, and each quiz's global ←/→ question navigation skips key presses from inside it
  (and from inside a `<pre>`, which arrows scroll) — keep that guard if you add another shortcut.
  Enter checks, and once checked Enter moves to the next question (as does the card's **Next →**,
  passed as `onNext`, absent on the last question); Enter on a focused button stays that button's click.
- **The 答案评论 (comments) PDF has no text layer** — it is image-rendered, so community comments cannot
  be extracted without OCR (not available here). Only the 解密 PDF is used as the data source.
- Answers/explanations are community exam-dump content and may be wrong; treat the official Google Cloud
  docs as ground truth when correcting.
- If regenerating data, `npm run extract` expects the source PDF in `PMLE/` (`../PMLE/` from
  `quiz-app/`). It fails loudly if it parses fewer than 250 questions.
