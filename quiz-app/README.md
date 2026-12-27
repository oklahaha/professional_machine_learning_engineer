# Study Console

Four study sources in one app. The home page (`/`) lets you pick one:

- **AIF-C01** (`/aif`) — the same quiz for the AWS Certified AI Practitioner exam
  (`data/aif-questions.json`, extracted from `../AIF-C01/`).
- **PMLE** (`/pmle`) — a multiple-choice quiz for the Google Professional Machine Learning Engineer
  exam. Source PDFs live in `../PMLE/`.
- **DSAI** (`/dsai`) — an MSc in Data Science and Artificial Intelligence, from `../DSAI/`, with
  **spaced-repetition flashcards** (`/dsai/flashcards`, from the `*.csv` files), a
  **multiple-choice quiz** (`/dsai/quiz`, from the `*.json` files) and **revision notes** (`/dsai/notes`).
- **CCNA** (`/ccna`) — Cisco 200-301 **flashcards** (`/ccna/flashcards`), a **practice quiz**
  (`/ccna/quiz`) and **revision notes** (`/ccna/notes`).

The sources share a build, a theme and a Docker image, and nothing else — separate data,
separate save files. (The old `/flashcards` URL redirects to `/dsai/flashcards`.)

## PMLE quiz (`/pmle`)

A responsive (web + mobile) multiple-choice quiz app for preparing for the **Google Professional
Machine Learning Engineer** certification exam. It reframes studying as *evaluating a model (you)*:
practice one question at a time with instant correct/incorrect feedback and an explanation, a live
**accuracy** readout, and a **coverage minimap** of the whole question bank that fills in as you go.
On phones and tablets, open **Question map** to jump to a numbered question. All four quizzes
also support typing a question number in the navigation bar and pressing Enter.

Every question is tagged with its section of the official exam guide, so the **exam sections** panel
doubles as a scorecard and a filter: it shows your accuracy per section next to how much that section
is actually worth on the real exam (~13–21%), and clicking a section narrows practice to just it. The
readout that tells you where you're weak is the control that lets you drill it.

Built with **Next.js (App Router) + TypeScript + Tailwind CSS**. The question bank is static and baked
into the app at build time, so there is no backend or database.

## Question data

`data/questions.json` holds **417 questions** — the union of the source dumps:

- **285** from the `解密` PDF (its own numbering), each with an answer **and a written explanation**,
  extracted by a zero-dependency Node script (`scripts/extract-questions.mjs`). That PDF obfuscates its
  text with a per-font byte-shift and scrambled draw order; the script inflates each content stream,
  detects the shift, reconstructs reading order from the PDF text matrix, strips page furniture, and
  parses each question. ~259 extract cleanly; ~26 carry source defects and are tagged
  `needsReview: true` (shown with a **"⚠ review"** badge).
- **24** additional questions unique to the newer ExamTopics set (304 questions, numbered 1–304). Those
  live only in the image-based `试题答案评论` PDF, so they were recovered by OCR (poppler `pdftoppm`
  at 200 DPI → `tesseract`), which yields the **community-voted** correct answer per question. Each
  carries `source: "ExamTopics #N (community-voted answer)"` and a written explanation.
- **74** more from `Professional Machine Learning Engineer 339题 答案修正版.pdf`. That
  PDF has a clean text layer (plain `pdftotext` reads it), and being the best source in the repo it was
  also used to repair 33 of the defective records above. Q235 was subsequently repaired from the
  matching Q72 without changing either question id.
- **34** more from `Professional Machine Learning Engineer 375题 答案修正版.pdf` (see `REVIEW-375.md`).

Each record is
`{ id, question, options, answers, domain, explanation, needsReview, flags, source?, reviewNote? }`.

`domain` is the question's section of the official exam guide (1–6; see `lib/domains.ts`). It is a
judgment call that cannot be derived from the PDFs, so it is assigned per question and stored in the
JSON — `npm run validate` rejects any question without one, and prints how the bank's coverage of each
section compares to the section's real weight on the exam.

> **Regenerating:** `npm run extract` rebuilds **only the base 285** from the `解密` PDF, emits them with
> `domain: 0` (unclassified), and refuses to overwrite the committed union unless forced. Don't run it
> unless you intend to rebuild the union and re-classify (the OCR + merge pipeline is not committed — the
> JSON is the source of truth, and hand-editing it is the supported way to fix a question).

> **Accuracy note:** answers/explanations are community-sourced (exam-dump answers, community votes, and
> generated explanations for the 24 OCR questions). They can contain errors — always confirm against the
> official Google Cloud documentation.

## DSAI flashcards (`/dsai/flashcards`)

Anki-style spaced repetition over **1,813 cards** covering four MSc courses (COM6001, COM6002, COM6004,
COM6005). Show the front, reveal the back, then grade yourself **Again / Hard / Good / Easy** — each
button carries the interval it will actually schedule, because the label is the scheduler run four
times rather than a separate estimate.

The scheduler (`lib/srs.ts`) is SM-2 as Anki implements it: 1-minute and 10-minute learning steps, a
1-day graduating interval (4 days straight from Easy), an ease factor that moves ±0.15 per answer and
floors at 1.3, and lapses that drop a card back to relearning. Reviews are day-granular; learning
steps are minute-precise. Interval fuzz is seeded off the card id, so it is deterministic — the same
card always fuzzes the same way, and the button never disagrees with the click. Daily limits (20 new,
200 reviews) are counted against what you have already done today, so re-opening mid-day resumes.

Keyboard: **space** reveals, **1–4** grade.

### Card data

`data/cards.json` is generated by `npm run cards` from the CSVs in `../DSAI/`. Each file is one deck
named `COURSE_Unit.csv` (e.g. `COM6001_Lecture_1.csv`) with two columns, front and back; a header
row and a third Anki `Tags` column are optional. Course and unit come from the file name
(`Lecture_05` is normalised to `Lecture_5`). Drop another CSV into the folder and re-run — courses
and units are derived from the data, so no code changes. Inline `` `code` `` and `$LaTeX$` render
(KaTeX) on both cards and quiz questions.

Each card's `id` is a **content hash, not a row number**. Review state lives in `localStorage` keyed by
that id, so a positional id would renumber the whole deck the moment a new CSV landed and silently
wipe months of scheduling. The hash means adding, removing or reordering files leaves every other
card's history intact. The trade-off: editing a card's *Front* changes its id and resets that one
card's schedule — so `npm run cards` prints an id diff against the committed bank, and
`npm run validate:cards` fails on a card whose stored id no longer matches its own text.

## DSAI quiz (`/dsai/quiz`)

Multiple choice built from the `*.json` files in `../DSAI/` by `npm run mcq` →
`data/dsai-questions.json` (853 questions). Each source file is an array of
`{ question, options: [{ label, text, Explanation }], answers, hints, course, week }`; course and unit
are taken from the **file name**, so a question files under the same course/unit as its deck's
flashcards. Every option carries its own explanation, shown under the option once you check; the
hint can be revealed before answering. Filter by course or lecture. Questions and choices are shuffled. Ids are content hashes, like the cards. Keyboard: **A–D / 1–4** pick, **Enter**
checks, **h** hint, **← →** move.

## CCNA (`/ccna`)

**999 flashcards** and **40 pages of revision notes** — an exam guide, lab simulation and drag-and-drop companion guides, and one page per course section —
filed under the five domains of the v2.0 exam (from 3 February 2027). Cards are scheduled exactly like the
DSAI ones, with their own progress and daily limits. The 130 cards on topics v2.0 leaves out sit in a group
of their own, off until you pick it.

The notes index accepts an exact section (`Section 3` or `s03`), exam domain (`2.0`) or topic
(`4.7`). Bookmark the filtered page or use Back after reading a note to return to the same results.

- `npm run cards:ccna` builds `data/ccna-cards.json` and the pictures in `public/ccna-cards/` from the Anki
  package (814 cards) and `../Cisco-CCNA-200-301/v2-cards.json` (185 original cards). The extractor puts
  corrections and context above the original answer on 56 imported cards. IDs survive a change of
  section or domain. Keep authored prompts stable when correcting answers.
- `npm run notes:ccna` builds `data/ccna-notes.json` from `../Cisco-CCNA-200-301/revision-notes/*.html`.

The course's slides and Anki deck are not in the repo, and neither are the card pictures, which are slides
too. The built JSON is, so the app builds without them and shows a description in place of each picture. To
have the pictures there as well, copy `public/ccna-cards/` over, or run `npm run cards:ccna` next to the Anki
package.

The [coverage review](REVIEW-CCNA.md) lists sources, gaps and examples. The exam guide ends with three
troubleshooting cases.

### CCNA quiz (`/ccna/quiz`)

`data/ccna-questions.json` contains **1,204 multiple-choice questions** from the 2024 PDF, including
164 with multiple answers. IDs match the PDF. The 155 drag-and-drop tasks and 36 simulations have
no multiple-choice key. The five filters group questions by the closest v2.0 study domain. The
bank predates v2.0 and includes older topics. The displayed weights come from the v2.0 guide.

Grading uses the printed key, except for 61 formerly 100%-disputed items verified against Cisco docs and exhibits (59 corrected, 2 confirmed). **Needs review** marks 115 remaining questions where the leading community
vote differs and three with incomplete or contradictory instructions. Check an answer to see the
matching revision page, the source explanation where available and any review note. Edit the JSON
directly for corrections. Keep IDs and option labels stable so saved picks still work.

The 419 exhibits stay local. With Poppler's `pdftohtml` on PATH and the original
`../Cisco-CCNA-200-301/200-301-exam-dump.pdf` present, run `npm run exhibits:ccna` **before building**
to restore `public/ccna-quiz/`. Builds without those images offer 793 questions and keep saved
answers for hidden questions. Do not publish a Docker image containing the extracted exhibits.

## Develop

```bash
npm install
npm run dev             # http://localhost:3000
npm run build           # production build (Next.js standalone output)
npm start               # serve the production build
npm test                # unit tests (node:test, no test dependencies)
npm run validate        # integrity check of data/questions.json
npm run cards           # rebuild data/cards.json from ../DSAI/*.csv
npm run validate:cards  # integrity check of data/cards.json
npm run mcq             # rebuild data/dsai-questions.json from ../DSAI/*.json (validates as it goes)
npm run cards:ccna      # rebuild data/ccna-cards.json and its pictures from the Anki package and v2-cards.json
npm run exhibits:ccna   # restore CCNA quiz images from the local PDF (Poppler)
npm run notes:ccna      # rebuild data/ccna-notes.json from the CCNA revision pages
```

## Run with Docker

```bash
docker compose up --build       # http://localhost:3000
# or
docker build -t pmle-quiz .
docker run -p 3000:3000 pmle-quiz
```

The multi-stage `Dockerfile` produces a ~300 MB image using Next.js `output: "standalone"`; the data
JSON is already compiled into the bundle, so the PDF is not needed at runtime.

## Project layout

```
scripts/extract-questions.mjs   PDF -> data/questions.json (zero-dep, built-in zlib)
scripts/build-cards.mjs         DSAI CSVs -> data/cards.json (zero-dep)
scripts/build-mcq.mjs           DSAI JSON -> data/dsai-questions.json (zero-dep)
scripts/build-notes.mjs         revision pages (DSAI, or CCNA with `ccna`) -> data/*notes.json
scripts/extract-ccna-cards.mjs  Anki .apkg + v2-cards.json -> data/ccna-cards.json + public/ccna-cards/
scripts/extract-ccna-exhibits.mjs  CCNA PDF + data/ccna-questions.json -> public/ccna-quiz/
scripts/dsai-common.mjs         shared: DSAI dir, file name -> course/unit, content-hash ids
data/questions.json             PMLE question bank       (baked into the bundle)
data/cards.json                 DSAI flashcard deck      (baked into the bundle)
data/dsai-questions.json        DSAI multiple choice     (baked into the bundle)
lib/questions.ts                typed loader + Question type
lib/cards.ts                    Card and CardBank types, courses/units derived from the data
lib/mcq.ts                      typed loader + Mcq type for the DSAI quiz
lib/dsai.ts                     what the DSAI modes share: unit derivation, course labels
lib/deck.ts                     course/unit filter — pure, used by both DSAI modes
lib/rich.ts                     splits `code` and $math$ runs out of DSAI text
lib/srs.ts                      SM-2 scheduler — pure functions, no storage, no React
components/PracticeApp.tsx      quiz controller (nav, shuffle, localStorage)
components/QuestionCard.tsx     one question: options, check/reveal, explanation
components/FlashcardApp.tsx     flashcard controller (due queue, grading, localStorage); takes a deck
components/{Dsai,Ccna}CardsApp.tsx  one deck each: its JSON, names and storage key
components/Flashcard.tsx        one card: front, reveal, grade buttons
components/DsaiQuizApp.tsx      DSAI quiz controller (filter, order, localStorage)
components/McqCard.tsx          one DSAI question: hint, options, per-option explanations
components/RichText.tsx         renders `code` and KaTeX math inline
components/Notes*.tsx, NotePage.tsx  revision notes: index, page, contents list
components/Tile.tsx             the big pickable cards on /, /dsai and /ccna
components/ModeSwitch.tsx       home link and study mode switch for DSAI and CCNA
app/                            / (source picker), /pmle, /aif, /dsai/…, /ccna/…
```

Nothing leaves the browser and there are no accounts. Each mode has its own save file in
`localStorage`: the quiz stores position, answers and mode under `pmle-practice-v3`; the flashcards
store per-card scheduling, daily counts and limits under `msc-cards-srs-v1` (DSAI) and
`ccna-cards-srs-v1` (CCNA); the DSAI quiz stores
answers, order and filter under `dsai-mcq-v1`. The CCNA quiz uses `ccna-practice-v1`.
