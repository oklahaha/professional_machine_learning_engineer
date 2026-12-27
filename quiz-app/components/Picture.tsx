"use client";

import { useRef, useState } from "react";
import type { CardImage } from "@/lib/cards";

// A modal dialog sits above the transformed card and handles Escape and focus trapping natively.
export default function Picture({ image, exhibit = false }: { image: CardImage; exhibit?: boolean }) {
  const [missing, setMissing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [fit, setFit] = useState(true);

  if (missing) {
    return (
      <p className="mx-auto max-w-prose rounded-md border border-linestrong px-4 py-3 font-sans text-base leading-relaxed text-paperdim">
        Picture: {image.alt}
      </p>
    );
  }

  // Reserve height for the toolbar, then scale the picture and its masks together.
  const dialogWidth = fit
    ? `min(100%, calc((100dvh - 8rem) * ${image.width / image.height}))`
    : `max(160%, ${image.width}px)`;
  const maskedCanvas = (inLightbox: boolean) => (
    <div
      className={`relative mx-auto rounded-md bg-white p-1.5 [container-type:inline-size] ${inLightbox && !fit ? "" : "max-w-full"}`}
      style={{ width: inLightbox ? dialogWidth : image.width }}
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
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            dialog.current?.showModal();
          }}
          aria-label={exhibit ? "Zoom exhibit" : "Zoom picture"}
          className={`rounded-md border border-line bg-ink/85 px-2.5 py-1 font-display text-xs font-medium text-paperdim transition hover:border-signal hover:text-paper ${
            exhibit ? "ml-auto mt-2 block after:absolute after:inset-0" : "absolute right-2.5 top-2.5"
          }`}
        >
          {exhibit ? "Zoom exhibit" : "Zoom"}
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

      <dialog
        ref={dialog}
        aria-label={exhibit ? "Zoomed exhibit" : "Zoomed card picture"}
        onClose={() => setFit(true)}
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.close();
        }}
        className="m-auto max-h-none w-full max-w-none bg-transparent text-paper backdrop:bg-black/85"
      >
        <div className="mx-auto flex max-h-dvh max-w-5xl flex-col gap-3 p-4 sm:p-8">
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFit(!fit);
              }}
              className="btn-cyber btn-ghost px-4 py-2 text-sm"
            >
              {fit ? "Zoom in" : "Fit to screen"}
            </button>
            <button type="button" className="btn-cyber btn-ghost px-4 py-2 text-sm">
              Close (Esc)
            </button>
          </div>
          <div
            tabIndex={0}
            role="group"
            aria-label="Scrollable picture"
            onClick={(e) => e.stopPropagation()}
            className="overflow-auto overscroll-contain rounded-lg"
          >
            {maskedCanvas(true)}
          </div>
        </div>
      </dialog>
    </>
  );
}
