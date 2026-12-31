import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";
import { ServiceWorkerRegistration } from "@/components/offline/ServiceWorkerRegistration";
import { InstallAppProvider } from "@/components/offline/InstallApp";
import { LanguageProvider } from "@/lib/i18n/LanguageProvider";
import { LanguageRefresh } from "@/lib/i18n/LanguageRefresh";
import { languageScript } from "@/lib/i18n";
import { themeColors, themeScript } from "@/lib/ui/theme";
import { worldScreenScript } from "@/lib/express/routes";

export const metadata: Metadata = {
  title: { default: "EZ Chinese", template: "%s | EZ Chinese" },
  description: "Private Chinese study from your textbook corpus.",
  appleWebApp: {
    capable: true,
    title: "EZ Chinese",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon-192.png" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: themeColors.light },
    { media: "(prefers-color-scheme: dark)", color: themeColors.dark },
  ],
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The inline script resolves data-theme before first paint, so the DOM wins.
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: worldScreenScript }} />
        <script dangerouslySetInnerHTML={{ __html: languageScript }} />
        {/* Manifest fetches need credentials even for same-origin deployment auth. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
      </head>
      <body>
        <LanguageProvider>
        <LanguageRefresh />
        <InstallAppProvider>
          <AppShell>
            <ServiceWorkerRegistration />
            {children}
          </AppShell>
        </InstallAppProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
