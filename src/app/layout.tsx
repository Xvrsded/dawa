import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "./contexts/AuthContext";
import { GlobalTimeoutOverlay } from "./components/GlobalTimeoutOverlay";
import ToastProvider from "./components/ToastProvider";
import PwaUpdater from "./components/PwaUpdater";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Le kasira - POS",
  description: "Management and Cashier Dashboard",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      {
        url: "/images/icons/le-kasira-192.png",
        type: "image/png",
        sizes: "192x192",
      },
      {
        url: "/images/icons/kasira_color.ico",
        type: "image/x-icon",
      },
    ],
    shortcut: "/images/icons/kasira_color.ico",
    apple: "/images/icons/kasira_color.ico",
  },
};

// Mengatasi Layar Zoom
export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false as const,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="/css/sticky-table.css" />
      </head>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ToastProvider>
          <AuthProvider>
            {children}
            <GlobalTimeoutOverlay />
            <PwaUpdater />
          </AuthProvider>
        </ToastProvider>
        <Script src="/js/sticky-table.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
