import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const body = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
});

import {
  baseMetadata,
  buildOpenGraph,
  buildTwitterCard,
} from "@/lib/og-metadata";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  ...baseMetadata(),
  title: {
    default: SITE.title,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  openGraph: buildOpenGraph({
    title: SITE.title,
    description: SITE.description,
    path: "/",
    imagePath: "/opengraph-image",
  }),
  twitter: buildTwitterCard(SITE.title, SITE.description, "/opengraph-image"),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${body.variable} ${display.variable} min-h-screen font-sans antialiased`}
      >
        <ThemeProvider>
          {children}
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
