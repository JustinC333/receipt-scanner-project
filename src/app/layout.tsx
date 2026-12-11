import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Receipt Scanner",
  description: "Upload receipts and track your spending",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
          <Link href="/" className="text-sm font-semibold text-gray-900 hover:text-blue-600 transition-colors">
            Receipt Scanner
          </Link>
          <Link href="/dashboard" className="text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors">
            Dashboard
          </Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
