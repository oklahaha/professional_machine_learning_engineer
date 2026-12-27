"use client";

import { useEffect, useState } from "react";
import { isDue, type CardState, type Phase } from "@/lib/srs";

type Mode = "srs" | "quiz";
const PHASES = new Set<Phase>(["new", "learning", "review", "relearning"]);

/**
 * Tiny client progress badge rendered inside home/hub Tiles. Reads localStorage after hydration
 * so the server page stays static and never ships any question/card bank to `/`. Renders nothing
 * when the user has not started yet.
 */
export default function HomeProgress({
  storageKey,
  mode,
}: {
  storageKey: string;
  mode: Mode;
}) {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    function refresh() {
      setLabel(null);
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;

        if (mode === "srs") {
          const states = parsed.states as Record<string, unknown> | undefined;
          if (!states || typeof states !== "object" || Array.isArray(states)) return;
          const studied = Object.values(states).filter(
            (s): s is CardState =>
              !!s &&
              typeof s === "object" &&
              !Array.isArray(s) &&
              typeof (s as CardState).phase === "string" &&
              PHASES.has((s as CardState).phase) &&
              (s as CardState).phase !== "new" &&
              typeof (s as CardState).due === "number" &&
              Number.isFinite((s as CardState).due),
          );
          if (studied.length === 0) return;
          const now = Date.now();
          const due = studied.filter((s) => isDue(s, now)).length;
          setLabel(due > 0 ? `${due} due` : `${studied.length} studied`);
          return;
        }

        const answers = parsed.answers as Record<string, unknown> | undefined;
        if (!answers || typeof answers !== "object" || Array.isArray(answers)) return;
        const id = storageKey === "dsai-mcq-v1" ? /^[0-9a-f]{12}$/ : /^[1-9]\d*$/;
        const count = Object.entries(answers).filter(([key, picks]) =>
          id.test(key) && Array.isArray(picks) && picks.length > 0 &&
          new Set(picks).size === picks.length &&
          picks.every((l) => typeof l === "string" && /^[A-H]$/.test(l))
        ).length;
        if (count > 0) setLabel(`${count} answered`);
      } catch {
        /* ignore unavailable or corrupt storage */
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) refresh();
    }
    refresh();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
    };
  }, [storageKey, mode]);

  if (!label) return null;

  return (
    <span className="shrink-0 rounded-full border border-signal/35 bg-signal/10 px-2.5 py-0.5 font-display text-xs font-medium tabular-nums text-signal">
      {label}
    </span>
  );
}
