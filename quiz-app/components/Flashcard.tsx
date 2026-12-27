"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { Card, CardImage } from "@/lib/cards";
import { unitTitle } from "@/lib/deck";
import { courseLabel } from "@/lib/dsai";
import { splitCodeBlocks } from "@/lib/format";
import { GRADES, GRADE_LABEL, type CardState, type Grade } from "@/lib/srs";
import RichText from "./RichText";

type Props = {
  card: Card;
  state: CardState;
  queueLeft: number; // cards still in today's queue, including this one
  revealed: boolean;
  previews: Record<Grade, string>;
  onReveal: () => void;
  onGrade: (grade: Grade) => void;
  noteHref?: string; // optional link to the matching revision note page (shown on the answer side)
  noteLabel?: string;
};

/**
 * Where the card sits in its life. Deliberately not green/red: those mean "you got it right /
 * wrong" on the grade buttons below, and a card being new carries no such verdict.
 */
const PHASE_CHIP: Record<CardState["phase"], { label: string; tone: string }> = {
  new: { label: "New", tone: "border-iris/30 bg-iris/10 text-iris" },
  learning: { label: "Learning", tone: "border-amber/30 bg-amber/10 text-amber" },
  relearning: { label: "Relearning", tone: "border-amber/30 bg-amber/10 text-amber" },
  review: { label: "Review", tone: "border-linestrong bg-panel2/60 text-paperdim" },
};

/**
 * Again is a wrong answer and Good is a right one, so those two keep the app's green/red.
 * Hard and Easy are shadings either side and take the neutral accents.
 */
const GRADE_TONE: Record<Grade, string> = {
  1: "border-wrong/50 bg-wrong/10 text-wrong hover:bg-wrong/20",
  2: "border-amber/40 bg-amber/10 text-amber hover:bg-amber/20",
  3: "border-correct/50 bg-correct/10 text-correct hover:bg-correct/20",
  4: "border-iris/40 bg-iris/10 text-iris hover:bg-iris/20",
};

const EASE = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * A CCNA picture with percentage-positioned masks and a portaled tap-to-zoom lightbox
 * (rendered onto document.body so 3D card transforms and overflow-hidden never clip it,
 * while preserving all hidden masks so zooming on the Question side never reveals answers).
 */
function Picture({ image }: { image: CardImage }) {
  const [missing, setMissing] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasZoomed = useRef(false);

  useEffect(() => {
    if (zoomed) {
      wasZoomed.current = true;
      closeRef.current?.focus();
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          setZoomed(false);
        } else if (e.key === "Tab") {
          // Only one focusable control inside the modal: keep Tab trapped on Close.
          e.preventDefault();
          closeRef.current?.focus();
        }
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    if (wasZoomed.current) {
      wasZoomed.current = false;
      triggerRef.current?.focus();
    }
  }, [zoomed]);

  if (missing) {
    return (
      <p className="mx-auto max-w-prose rounded-md border border-linestrong px-4 py-3 font-sans text-base leading-relaxed text-paperdim">
        Picture: {image.alt}
      </p>
    );
  }

  const maskedCanvas = (inLightbox: boolean) => (
    <div
      className="relative mx-auto max-w-full rounded-md bg-white p-1.5 [container-type:inline-size]"
      style={{ width: inLightbox ? Math.max(image.width, 960) : image.width }}
    >
      <div className="relative">
        <img
          src={image.src}
          alt={image.alt}
          width={image.width}
          height={image.height}
          onError={() => setMissing(true)}
          className="block h-auto w-full rounded-[4px]"
        />
        {image.masks?.map((m, i) => (
          <span
            key={i}
            aria-hidden
            className={`absolute flex items-center justify-center rounded-[3px] font-display font-semibold leading-none text-ink ${
              m.ask ? "bg-signal" : "bg-linestrong"
            }`}
            style={{
              left: `${m.x}%`,
              top: `${m.y}%`,
              width: `${m.w}%`,
              height: `${m.h}%`,
              fontSize: `min(1.1rem, ${(m.h * image.height) / image.width}cqw)`,
            }}
          >
            {m.ask && "?"}
          </span>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <div className="relative mx-auto max-w-full" style={{ width: image.width }}>
        {maskedCanvas(false)}
        <button
          ref={triggerRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setZoomed(true);
          }}
          aria-label="Zoom picture"
          className="absolute right-2.5 top-2.5 rounded-md border border-line bg-ink/85 px-2.5 py-1 font-display text-xs font-medium text-paperdim transition hover:border-signal hover:text-paper"
        >
          Zoom
        </button>
      </div>

      {image.width > 480 && (
        // aria-hidden: a screen reader has just read it as the picture's alt text.
        <p
          aria-hidden
          className={`mx-auto max-w-prose font-sans text-base leading-relaxed text-paperdim ${image.width > 900 ? "" : "sm:hidden"}`}
        >
          {image.alt}
        </p>
      )}

      {zoomed &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Zoomed card picture"
            onClick={(e) => {
              e.stopPropagation();
              setZoomed(false);
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/85 p-4 sm:p-8"
          >
            <div className="flex w-full max-w-5xl items-center justify-end">
              <button
                ref={closeRef}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomed(false);
                }}
                className="btn-cyber btn-ghost px-3.5 py-1.5 text-sm"
              >
                Close (Esc)
              </button>
            </div>
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82dvh] w-full max-w-5xl overflow-auto rounded-lg"
            >
              {maskedCanvas(true)}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/**
 * Card text, with any fenced listing kept as a <pre>. Its long lines wrap rather than scroll.
 */
function Body({ text, images, className }: { text: string; images?: CardImage[]; className: string }) {
  const segments = splitCodeBlocks(text);
  return (
    <div className="space-y-3 break-words">
      {segments.map((seg, i) =>
        seg.kind === "code" ? (
          <pre
            key={i}
            className="whitespace-pre-wrap rounded-md border border-line bg-ink/80 p-3 sm:p-4"
          >
            <code className="block font-mono text-[13px] leading-relaxed text-paperdim sm:text-sm">
              {seg.content}
            </code>
          </pre>
        ) : (
          <p key={i} className={className}>
            <RichText text={seg.content} />
          </p>
        ),
      )}
      {images?.map((image) => <Picture key={image.src} image={image} />)}
    </div>
  );
}

export default function Flashcard({
  card,
  state,
  queueLeft,
  revealed,
  previews,
  onReveal,
  onGrade,
  noteHref,
  noteLabel,
}: Props) {
  const phase = PHASE_CHIP[state.phase];
  const [peekFront, setPeekFront] = useState(false);
  const showBack = revealed && !peekFront;

  // When the last learning card is requeued as queue[0], `card.id` stays the same while `revealed`
  // resets to false — clear `peekFront` so the next reveal always flips to the answer face.
  useEffect(() => {
    if (!revealed) setPeekFront(false);
  }, [revealed]);

  const gradesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!revealed) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gradesRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [revealed]);

  function flip() {
    if (!revealed) onReveal();
    else setPeekFront((v) => !v);
  }

  function onSurfaceClick(e: React.MouseEvent) {
    if ((e.target as HTMLElement).closest("a, button, [role='dialog']")) return;
    flip();
  }

  const shortBack = card.back.length <= 80 && !card.back.includes("\n");

  const schedule =
    state.phase === "review"
      ? `${state.interval}-day interval, ease ${EASE.format(state.ease)}, ${state.lapses} ${
          state.lapses === 1 ? "lapse" : "lapses"
        }`
      : "Still on the short learning steps";

  const header = (side: "question" | "answer") => (
    <div className="hud-strip flex items-center gap-3 px-4 py-3 sm:px-6">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3">
        <span translate="no" className="font-display text-sm font-semibold text-signal">
          {courseLabel(card.course)}
        </span>
        <span className="hud-label min-w-0">
          {unitTitle(card.unit, side)}
          {card.topic && ` · ${card.topic}`}
        </span>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <span
          title={schedule}
          className={`rounded-[3px] border px-2 py-0.5 text-[13px] ${phase.tone}`}
        >
          {phase.label}
        </span>
        <span className="hud-label tabular-nums">
          {side === "question" ? `${queueLeft} left` : "Answer"}
        </span>
      </div>
    </div>
  );

  const face =
    "holo-card holo-solid col-start-1 row-start-1 flex flex-col overflow-hidden rounded-lg [backface-visibility:hidden]";

  return (
    <section className="animate-cell-in">
      <div className="[perspective:1600px]">
        <div
          onClick={onSurfaceClick}
          className="grid cursor-pointer rounded-lg transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d] motion-reduce:transition-none"
          style={{ transform: showBack ? "rotateY(180deg)" : "none" }}
        >
          <div
            className={`${face} ${showBack ? "pointer-events-none" : ""}`}
            aria-hidden={showBack}
            inert={showBack}
          >
            {header("question")}
            <div className="flex min-h-[16rem] flex-1 flex-col justify-center p-6 sm:min-h-[18rem] sm:p-10">
              <Body
                text={card.front}
                images={card.images?.front}
                className="whitespace-pre-line text-center font-display text-xl font-medium leading-snug tracking-tight text-paper [text-wrap:balance] sm:text-[26px]"
              />
            </div>
            <div className="border-t border-line px-4 py-2 text-center">
              <button
                type="button"
                onClick={flip}
                className="hud-label rounded px-2 py-0.5 transition hover:text-paper"
              >
                {revealed ? "Tap to flip back to answer" : "Tap the card or press space to flip"}
              </button>
            </div>
          </div>

          <div
            className={`${face} [transform:rotateY(180deg)] ${!showBack ? "pointer-events-none" : ""}`}
            aria-hidden={!showBack}
            inert={!showBack}
          >
            {header("answer")}
            <div className="flex min-h-[16rem] flex-1 flex-col justify-center p-6 sm:min-h-[18rem] sm:p-10">
              <Body
                text={card.back}
                images={card.images?.back}
                className={`whitespace-pre-line text-center text-paper ${
                  shortBack
                    ? "font-display text-xl font-medium leading-snug tracking-tight [text-wrap:balance] sm:text-[26px]"
                    : "font-sans text-[17px] leading-relaxed [text-wrap:pretty] sm:text-xl"
                }`}
              />
            </div>
            <div className="hud-label flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-line px-4 py-2 text-center">
              <button
                type="button"
                onClick={flip}
                className="rounded px-2 py-0.5 transition hover:text-paper"
              >
                {schedule}. Tap to see the question.
              </button>
              {noteHref && noteLabel && (
                <Link
                  href={noteHref}
                  className="font-display font-medium text-signal underline-offset-4 transition hover:underline"
                >
                  {noteLabel} →
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {revealed && (
        <div ref={gradesRef} className="animate-verdict-in mt-5 grid scroll-mb-4 grid-cols-2 gap-2 sm:grid-cols-4">
          {GRADES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => onGrade(g)}
              title={`Key ${g}`}
              className={`flex flex-col items-center gap-0.5 rounded-md border px-3 py-3 font-display transition hover:-translate-y-0.5 active:translate-y-0 ${GRADE_TONE[g]}`}
            >
              <span className="text-base font-semibold">{GRADE_LABEL[g]}</span>
              <span className="text-[13px] tabular-nums opacity-80">
                {previews[g]} · {g}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
