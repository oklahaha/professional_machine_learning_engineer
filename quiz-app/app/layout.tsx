import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { DEFAULT_STYLE, STYLE_BOOT } from "@/components/StyleToggle";
import "./globals.css";

// Self-hosted (app/fonts/, the Google Fonts latin subset, OFL) rather than next/font/google: that
// one downloads the files during `next build`, and on Vercel and in Docker the download failed
// with "next/font/google queries have exactly one entry", failing the whole build. Space Grotesk
// and IBM Plex Sans are variable files; IBM Plex Mono ships one static file per weight.
const display = localFont({
  src: "./fonts/space-grotesk-latin.woff2",
  variable: "--font-display",
  weight: "500 700",
  display: "swap",
});

const sans = localFont({
  src: "./fonts/ibm-plex-sans-latin.woff2",
  variable: "--font-sans",
  weight: "400 600",
  display: "swap",
});

const mono = localFont({
  src: [
    { path: "./fonts/ibm-plex-mono-400-latin.woff2", weight: "400" },
    { path: "./fonts/ibm-plex-mono-500-latin.woff2", weight: "500" },
    { path: "./fonts/ibm-plex-mono-600-latin.woff2", weight: "600" },
  ],
  variable: "--font-mono",
  display: "swap",
});

// TEMPORARY (style trial, components/StyleToggle.tsx): faces for the Claude dark and Resend
// styles: sans, serif headings, and the JetBrains Mono / Geist Mono their code blocks name. Not
// preloaded, since each style needs only some of them.
const trialSans = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-trial-sans",
  weight: "400 600",
  display: "swap",
  preload: false,
});

const trialSerif = localFont({
  src: "./fonts/eb-garamond-latin.woff2",
  variable: "--font-trial-serif",
  weight: "400 500",
  display: "swap",
  preload: false,
});

const trialMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  variable: "--font-trial-mono",
  weight: "400 500",
  display: "swap",
  preload: false,
});

const trialGeistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-trial-geist-mono",
  weight: "400 500",
  display: "swap",
  preload: false,
});

// Each route names itself; this is the home page's title and the fallback.
export const metadata: Metadata = {
  title: "Study Console",
  description:
    "Practice the Google PMLE and AWS AIF-C01 exam banks, and study Cisco CCNA and the MSc in Data Science & AI with flashcards and notes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c0c0e", // Claude dark canvas (style trial)
  viewportFit: "cover", // lets the phone nav bars pad for the home indicator (env(safe-area-inset-*))
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${mono.variable} ${trialSans.variable} ${trialSerif.variable} ${trialMono.variable} ${trialGeistMono.variable}`}
      data-theme={DEFAULT_STYLE}
      suppressHydrationWarning // STYLE_BOOT may switch data-theme before React hydrates
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: STYLE_BOOT }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to Content
        </a>
        {/* Decorative space scene, pure CSS (see globals.css). Fixed behind every route. */}
        <div aria-hidden className="cosmos">
          <div className="cosmos-nebula" />
          <div className="cosmos-stars cosmos-stars--s" />
          <div className="cosmos-stars cosmos-stars--m" />
          <div className="cosmos-stars cosmos-stars--l" />
          <div className="cosmos-grid" />
          <div className="cosmos-scan" />
          <div className="cosmos-lines" />
        </div>
        {children}
        {/* Keeps the end of every page clear of the quizzes' fixed phone nav bar. */}
        <div aria-hidden className="h-28 sm:h-8" />
      </body>
    </html>
  );
}
