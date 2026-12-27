"use client";

import { useEffect, useRef, useState } from "react";
import type { Heading } from "@/lib/notes";

/*
 * Interactive islands for the revision notes. The page itself (NotePage.tsx) is a server component
 * that prerenders the HTML, math and code; these islands add scroll-tracking contents, copyable
 * CLI blocks, self-test expand/collapse all, keyboard access to wide containers, and back-to-top.
 */

export function NotesToc({ headings, variant }: { headings: Heading[]; variant: "rail" | "inline" }) {
  const [active, setActive] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (variant !== "rail") return;
    const els = headings.map((h) => document.getElementById(h.id)).filter((e): e is HTMLElement => !!e);
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.3;
      let current: string | null = null;
      for (const el of els) {
        if (el.getBoundingClientRect().top > line) break;
        current = el.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [headings, variant]);

  const list = (
    <ol className="flex flex-col gap-0.5">
      {headings.map((h) => (
        <li key={h.id}>
          <a
            href={`#${h.id}`}
            onClick={() => {
              if (variant === "inline" && detailsRef.current) detailsRef.current.open = false;
            }}
            aria-current={active === h.id ? "location" : undefined}
            className="block [overflow-wrap:anywhere] rounded-[4px] px-2.5 py-1.5 text-[14px] leading-snug text-mist transition hover:bg-signal/10 hover:text-paper aria-[current=location]:bg-signal/10 aria-[current=location]:text-signal"
          >
            {h.text}
          </a>
        </li>
      ))}
    </ol>
  );

  if (variant === "inline")
    return (
      <details ref={detailsRef} className="group mt-6 rounded-md border border-line bg-panel2/70 px-4 py-3 xl:hidden">
        <summary className="cursor-pointer font-display text-sm font-medium text-paperdim">
          Contents · {headings.length} sections
        </summary>
        <nav aria-label="Contents" className="mt-2">
          {list}
        </nav>
      </details>
    );

  return (
    <nav aria-label="Contents" className="holo rounded-lg p-4">
      <h2 className="hud-label mb-2 px-2.5">On This Page</h2>
      {list}
    </nav>
  );
}

/**
 * Enhances prerendered note prose in the browser:
 * 1. Marks overflowing code blocks, table wrappers and formulas keyboard-focusable.
 * 2. Adds a subtle Copy button to each `.pre-wrap` code/CLI block.
 * 3. Adds a "Reveal all / Hide all" toggle above self-test `<details class="q">` blocks.
 */
export function NotesCodeScroll() {
  useEffect(() => {
    const blocks = [...document.querySelectorAll<HTMLElement>(".notes-prose :is(pre, .table-wrap, .katex-display)")];
    const inline = [...document.querySelectorAll<HTMLElement>(".notes-prose .katex")].filter(
      (k) => !k.closest(".katex-display, pre, table"),
    );

    let frame = 0;
    const mark = () => {
      frame = 0;
      for (const k of inline) {
        const block =
          k.parentElement!.closest<HTMLElement>("p, li, td, th, dd, div, summary, h2, h3, h4") ?? k.parentElement!;
        const cs = getComputedStyle(block);
        const line = block.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const wide = k.classList.contains("katex-wide")
          ? k.scrollWidth > k.clientWidth + 1
          : k.getBoundingClientRect().width > line + 1;
        k.classList.toggle("katex-wide", wide);
        if (wide) k.tabIndex = 0;
        else k.removeAttribute("tabindex");
      }
      for (const el of blocks) {
        const isCode = el.tagName === "PRE";
        if (el.scrollWidth > el.clientWidth + 1) {
          el.tabIndex = 0;
          if (isCode) {
            el.setAttribute("role", "group");
            el.setAttribute("aria-label", "Code listing");
          }
        } else {
          el.removeAttribute("tabindex");
          if (isCode) {
            el.removeAttribute("role");
            el.removeAttribute("aria-label");
          }
        }
      }
    };
    const onResize = () => {
      if (!frame) frame = requestAnimationFrame(mark);
    };
    mark();
    window.addEventListener("resize", onResize);

    // Re-measure whenever any collapsed <details> opens/closes (math/code inside self-test answers).
    const allDetails = [...document.querySelectorAll<HTMLDetailsElement>(".notes-prose details")];
    for (const d of allDetails) d.addEventListener("toggle", onResize);

    // Copy buttons for code / CLI blocks (skip blocks inside <summary> to avoid nested buttons).
    const cleanups: (() => void)[] = [
      () => {
        for (const d of allDetails) d.removeEventListener("toggle", onResize);
      },
    ];
    const preWraps = [...document.querySelectorAll<HTMLElement>(".notes-prose .pre-wrap")];
    for (const wrap of preWraps) {
      if (wrap.closest("summary") || wrap.querySelector(".notes-copy-btn")) continue;
      const code = wrap.querySelector("code");
      if (!code) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "notes-copy-btn";
      btn.textContent = "Copy";
      btn.setAttribute("aria-label", "Copy code block");
      let timer: number | undefined;
      const onClick = async () => {
        const text = code.innerText;
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = "Copied";
          btn.dataset.copied = "true";
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            btn.textContent = "Copy";
            delete btn.dataset.copied;
          }, 1600);
        } catch {
          delete btn.dataset.copied;
          btn.textContent = "Failed";
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            btn.textContent = "Copy";
          }, 1600);
        }
      };
      btn.addEventListener("click", onClick);
      wrap.appendChild(btn);
      cleanups.push(() => {
        window.clearTimeout(timer);
        btn.removeEventListener("click", onClick);
        btn.remove();
      });
    }

    // Reveal all / Hide all toggle for self-test questions.
    const qs = [...document.querySelectorAll<HTMLDetailsElement>(".notes-prose details.q")];
    if (qs.length >= 2 && !document.querySelector(".notes-selftest-bar")) {
      const bar = document.createElement("div");
      bar.className = "notes-selftest-bar";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "notes-selftest-btn";
      const syncLabel = () => {
        const allOpen = qs.every((d) => d.open);
        btn.textContent = allOpen ? "Hide all answers" : "Reveal all answers";
        btn.setAttribute("aria-pressed", String(allOpen));
      };
      syncLabel();
      const onToggleClick = () => {
        const next = !qs.every((d) => d.open);
        for (const d of qs) d.open = next;
        syncLabel();
      };
      btn.addEventListener("click", onToggleClick);
      for (const d of qs) d.addEventListener("toggle", syncLabel);
      bar.appendChild(btn);
      qs[0].parentElement?.insertBefore(bar, qs[0]);
      cleanups.push(() => {
        btn.removeEventListener("click", onToggleClick);
        for (const d of qs) d.removeEventListener("toggle", syncLabel);
        bar.remove();
      });
    }

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      for (const fn of cleanups) fn();
    };
  }, []);

  return null;
}

/** Floating back-to-top pill that appears once the reader scrolls well into a long note. */
export function NotesBackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      setVisible(window.scrollY > 520);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      }}
      aria-label="Back to top"
      className="holo fixed bottom-5 right-5 z-20 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-display text-xs font-medium text-paperdim transition hover:border-signal hover:text-paper"
    >
      <span aria-hidden>↑</span>
      <span>Top</span>
    </button>
  );
}
