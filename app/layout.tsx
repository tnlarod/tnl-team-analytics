import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TNL Analytics — Competitive Intelligence",
  description: "Team-level analytics, scouting, and live draft intelligence for TNL Esports."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
