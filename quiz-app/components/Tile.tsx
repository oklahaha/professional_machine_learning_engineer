import type { ReactNode } from "react";
import Link from "next/link";

type Props = {
  href: string;
  glyph: string;
  title: string;
  subtitle: string; // one plain line under the title: what kind of source or mode this is
  blurb: string;
  stats: { label: string; value: number | string }[];
  action: string; // the button's words: what opening the tile does
  badge?: ReactNode; // optional live progress pill (e.g. "12 due")
};

/** A big pickable card: the source chooser on `/` and the mode chooser on `/dsai` and `/ccna`. */
export default function Tile({ href, glyph, title, subtitle, blurb, stats, action, badge }: Props) {
  return (
    <Link
      href={href}
      className="holo-card lift group animate-cell-in flex flex-col min-w-0 rounded-lg p-4 focus-visible:border-signal sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="neon-glyph mt-1 hidden text-xl sm:block">
          {glyph}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <h2 className="font-display text-[1.4rem] leading-tight text-paper sm:text-[28px]">
              {title}
            </h2>
            {badge}
          </div>
          <p className="hud-label mt-1">{subtitle}</p>
        </div>
        <span aria-hidden className="text-xl text-signal sm:hidden">→</span>
      </div>

      <p className="mt-2 flex-1 text-sm leading-relaxed text-paperdim sm:mt-4 sm:text-base">{blurb}</p>

      <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 sm:mt-5 sm:gap-x-7">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-row-reverse items-baseline gap-1 sm:flex-col-reverse sm:gap-0">
            <dt className="hud-label">{s.label}</dt>
            <dd className="hud-figure text-sm text-signal sm:text-2xl">{s.value}</dd>
          </div>
        ))}
      </dl>

      <span className="mt-4 hidden items-center gap-2 self-start text-sm font-medium text-signal group-hover:underline sm:flex">
        {action}
        <span aria-hidden className="transition-transform group-hover:translate-x-1">
          →
        </span>
      </span>
    </Link>
  );
}
