import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { DEFAULT_STYLE, STYLE_BOOT } from "@/components/StyleToggle";
import "./globals.css";

// Self-hosted (app/fonts/, Google Fonts latin subsets, OFL) rather than next/font/google:
// next/font/google downloads during `next build` and failed in Docker/Vercel.
// Dual-theme fonts: Inter (UI & body), EB Garamond (headings), JetBrains Mono (Claude dark),
// and Geist Mono (Resend).
const uiSans = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-trial-sans",
  weight: "400 600",
  display: "swap",
});

const headingSerif = localFont({
  src: "./fonts/eb-garamond-latin.woff2",
  variable: "--font-trial-serif",
  weight: "400 500",
  display: "swap",
});

const claudeMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  variable: "--font-trial-mono",
  weight: "400 500",
  display: "swap",
  preload: false,
});

const resendMono = localFont({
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
  themeColor: "#0c0c0e",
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
      className={`${uiSans.variable} ${headingSerif.variable} ${claudeMono.variable} ${resendMono.variable}`}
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
        {children}
      </body>
    </html>
  );
}
