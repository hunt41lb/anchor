// @/app/layout.tsx

import type { Metadata } from "next";
import "./globals.css";

import { Toaster } from "@/components/ui/sonner";
import { SessionProvider } from "next-auth/react";
import { ModeProvider } from "@/components/providers/mode-provider";
import { QueryProvider } from "@/components/providers/query-provider";

export const metadata: Metadata = {
  title: "Anchor",
  description: "Bookmark and organize your favorite links with Anchor.",
  icons: {
    icon: [
      {
        url: '/favicon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: [
      {
        url: '/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
    other: [
      {
        rel: 'icon',
        type: 'image/png',
        sizes: '192x192',
        url: '/icon-192.png',
      },
      {
        rel: 'icon',
        type: 'image/png',
        sizes: '512x512',
        url: '/icon-512.png',
      },
    ],
  },
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`antialiased font-sans min-h-screen`}>
        <SessionProvider>
          <QueryProvider>
            <ModeProvider
              attribute="class"
              defaultTheme="system"
              themes={['system', 'light', 'dark']}
              enableSystem
              disableTransitionOnChange
            >
              <main className="relative flex min-h-screen flex-col">
                {children}
              </main>
              <Toaster />
            </ModeProvider>
          </QueryProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
