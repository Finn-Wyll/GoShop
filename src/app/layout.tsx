import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const body = localFont({
  src: "../../node_modules/@fontsource-variable/sofia-sans/files/sofia-sans-latin-wght-normal.woff2",
  weight: "1 1000",
  variable: "--font-body",
  display: "swap",
});

const condensed = localFont({
  src: "../../node_modules/@fontsource-variable/sofia-sans-extra-condensed/files/sofia-sans-extra-condensed-latin-wght-normal.woff2",
  weight: "1 1000",
  variable: "--font-condensed",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GoShop: Find the Cheapest Store for Your Grocery List",
  description: "Type your grocery list and see what it costs at Checkers, Pick n Pay, Woolworths and SPAR.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9eeeb" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1512" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-ZA" className={`${body.variable} ${condensed.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
