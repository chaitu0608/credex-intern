import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Account } from "@/components/account";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Unstuck: a human in 60 seconds when your AI build breaks",
  description:
    "Stuck in Claude Code, Cursor, Lovable or Bolt? AI takes a first pass, then a real engineer joins you live.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-line">
          <nav className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="pulse-dot" aria-hidden />
              Unstuck
            </Link>
            <div className="flex items-center gap-4 text-sm text-muted">
              <Link href="/" className="hover:text-fg">Get help</Link>
              <Link href="/help" className="hover:text-fg">Help others</Link>
              <Link href="/fixes" className="hover:text-fg">Fixes</Link>
              <Account />
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">{children}</main>
      </body>
    </html>
  );
}
