# CCNA 200-301 deck: design

Approved 2026-12-26.

## Intent

A CCNA deck beside DSAI in the Study Console, for passing CCNA 200-301 v1.1: flashcards from the
Flackbox Anki deck and one revision page per course section. The quiz waits for the exam dump.

## Goals

- `/ccna` hub with **Flashcards** and **Notes**, reached from a tile on the home page.
- **Flashcards:** all 814 cards in their original wording, with their own saved progress and daily
  limits. A cloze card shows a gap on the front and the answer on the back. Pictures are shown, and
  the cards that hide part of a picture hide it on the front and show it on the back.
- **Notes:** 37 pages, sections 03–39, in the DSAI format: Traditional Chinese with English terms
  and commands, exam points, common mistakes, worked examples, a self-test and a cheat sheet.
  Network diagrams become text diagrams.
- Sections are grouped under the six exam domains, where DSAI has its courses. Moving a section to
  another domain must not reset any card's schedule.

## Non-goals

- No quiz, and no placeholder for it, until the dump arrives.
- The `Cisco-CCNA-200-301/PDF` folder is not used.
- Source files (the `.apkg` and the slides) stay out of git, like the PMLE and AIF-C01 dumps.

## Approaches

1. **Reuse the DSAI screens with a second set of data (chosen).** This is how AIF-C01 reuses the PMLE quiz.
2. Copy the screens into CCNA versions. Every later fix would be made twice.
3. Add CCNA to `DSAI/` as a fifth course. It would share the MSc review queue and daily limits.

## Calls made while building

- Card ids are Anki's own note ids, not content hashes: they survive a new release of the deck, an
  edited card and a section changing domain.
- The domain of each section is a judgment call; the slides do not state one.
- Pictures get alt text, and picture-only answers get a text answer, for screen readers.

## Change of 2026-12-27: exam v2.0

Approved 2026-12-27. The exam will be taken in v2.0, which starts on 3 February 2027; v1.1 ends the day
before, so the deck switches over instead of keeping both versions.

- Sections are filed under v2.0's five domains. Cards and pages on topics it leaves out move to
  "Extra (not in v2.0)", off until picked. No card's schedule is reset.
- The notes gain what the slides lack: troubleshooting for IPv4, IPv6, clients, DHCP and static routes;
  OSPFv3; VRRP status; edge ports and PoE; packet captures; DNS records; SCP and SFTP; storm control and RA
  guard; RF behaviour; running commands with Ansible; agentic AI and prompts. Sources: the `PDF` folder for
  OSPFv3 and wireless, Cisco's documentation for the rest.
- A guide page lists all 29 topics, their weight and where to study each.
- 85 flashcards are written here for topics the Anki deck lacks, and marked "added for v2.0". The deck's own
  814 keep their wording.
- The card pictures stay out of git, like the slides they are. A build without them shows their alt text.
- The quiz still waits for the exam dump.
