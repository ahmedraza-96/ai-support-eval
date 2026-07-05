import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono } from "next/font/google";
import Nav from "@/components/Nav";
import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
});

const mono = IBM_Plex_Mono({
  variable: "--font-mono",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NovaNet Evals — Agent Quality Console",
  description:
    "Evaluation console for the NovaNet support agent: golden-dataset runs, LLM-as-judge scores, and grounded chat.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable} h-full`}>
      <body
        className="min-h-screen antialiased"
        style={{ fontFamily: "var(--font-display), sans-serif" }}
      >
        <div className="atmosphere" />
        <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[rgba(10,13,19,0.82)] backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
            <a href="/" className="group flex items-baseline gap-2">
              <span className="text-[15px] font-bold tracking-tight">
                NOVANET<span className="text-[var(--accent)]">_</span>EVALS
              </span>
              <span className="cursor-blink text-[var(--accent)]">▊</span>
            </a>
            <Nav />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
        <footer className="mx-auto max-w-6xl px-6 pb-10">
          <p className="label-mono">
            agent: groq llama-3.3-70b · judge: gpt-oss-120b · retrieval: chroma + minilm
          </p>
        </footer>
      </body>
    </html>
  );
}
