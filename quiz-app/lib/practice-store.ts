export type Answers = Record<number, string[]>; // questionId -> selected labels

export type Persisted = {
  orderMode?: "sequential" | "shuffle";
  order: number[]; // indices into `questions` — the FULL bank, before domain filtering
  pos: number;
  answers: Answers;
  shuffleOpts?: boolean; // shuffle answer options within each question
  optSeed?: number; // seed for the option permutation
  domains?: number[]; // exam-guide sections to drill; empty = all of them
};

type QuizItem<ID> = { id: ID; options: { label: string }[]; answers: string[] };

// Saved picks use original labels. Keep incorrect answers, but discard impossible selections.
export function validAnswers<ID extends string | number>(saved: unknown, questions: QuizItem<ID>[]): Record<ID, string[]> {
  const answers = {} as Record<ID, string[]>;
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return answers;
  for (const q of questions) {
    const picks = (saved as Record<string, unknown>)[String(q.id)];
    if (!Array.isArray(picks) || !picks.length || picks.length !== q.answers.length) continue;
    if (new Set(picks).size === picks.length && picks.every((l) => q.options.some((o) => o.label === l)))
      answers[q.id] = picks;
  }
  return answers;
}

// Answers survive a bank expansion by id. A stale index order needs a fresh shuffle.
export function parsePractice(raw: string, questions: QuizItem<number>[], isDomain: (d: number) => boolean): Persisted | null {
  const bankSize = questions.length;
  try {
    const p = JSON.parse(raw) as Persisted;
    if (!p || typeof p !== "object" || Array.isArray(p)) return null;
    const order = Array.isArray(p.order) ? p.order : [];
    const fits =
      order.length === bankSize &&
      new Set(order).size === bankSize &&
      order.every((i) => Number.isInteger(i) && i >= 0 && i < bankSize);
    if (!fits) {
      delete p.orderMode;
      p.order = [];
    }
    p.pos = Number.isInteger(p.pos) && p.pos >= 0 ? p.pos : 0;

    p.answers = validAnswers(p.answers, questions);
    if (!Number.isSafeInteger(p.optSeed) || (p.optSeed ?? 0) <= 0) delete p.optSeed;

    // a stored filter naming a section that does not exist would hide questions forever
    p.domains = Array.isArray(p.domains) ? [...new Set(p.domains.filter(isDomain))] : [];
    return p;
  } catch {
    return null;
  }
}
