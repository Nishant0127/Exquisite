import type { Metadata } from "next";
import { Imprima, Viaoda_Libre } from "next/font/google";
import "./globals.css";

const imprima = Imprima({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-imprima",
});

const viaoda = Viaoda_Libre({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-viaoda",
});

export const metadata: Metadata = {
  title: "ExQuisite Living",
  description: "Schedule your preliminary conversation with ExQuisite Living.",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta property="og:title" content="ExQuisite Living" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body className={`${imprima.variable} ${viaoda.variable} antialiased`}>{children}</body>
    </html>
  );
}
