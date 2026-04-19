import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/lib/session";
import { SettingsProvider } from "@/lib/settings";

export const metadata: Metadata = {
  title: "TwinMind — Live Suggestions",
  description: "Always-on AI meeting copilot",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg text-ink">
        <SettingsProvider>
          <SessionProvider>{children}</SessionProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}
