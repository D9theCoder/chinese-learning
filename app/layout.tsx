import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";
import { ServiceWorkerRegistration } from "@/components/offline/ServiceWorkerRegistration";
import { InstallAppProvider } from "@/components/offline/InstallApp";

export const metadata: Metadata = {
  title: { default: "Chinese learning", template: "%s | Chinese learning" },
  description: "Private Chinese study from your textbook corpus.",
  appleWebApp: {
    capable: true,
    title: "Chinese learning",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
  icons: { apple: "/icons/icon-192.png" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#123f44",
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Manifest fetches need credentials even for same-origin deployment auth. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
      </head>
      <body>
        <InstallAppProvider>
          <AppShell>
            <ServiceWorkerRegistration />
            {children}
          </AppShell>
        </InstallAppProvider>
      </body>
    </html>
  );
}
