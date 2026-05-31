import type { Metadata } from "next";
import { Chakra_Petch, JetBrains_Mono, Fraunces, Hanken_Grotesk, Special_Elite } from "next/font/google";
import "./globals.css";

// greynet (platform) — terminal noir
const chakra = Chakra_Petch({
  variable: "--font-chakra",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});
const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

// OmniCorp (target site) — clinical megacorp
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz", "SOFT", "WONK"],
});
const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

// The Syndicate — typewriter dossier
const specialElite = Special_Elite({
  variable: "--font-elite",
  subsets: ["latin"],
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "greynet // competitive scraping challenge",
  description:
    "Navigate the grey. Breach the defended targets, extract the most complete intelligence, top the board.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${chakra.variable} ${jetbrains.variable} ${fraunces.variable} ${hanken.variable} ${specialElite.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
