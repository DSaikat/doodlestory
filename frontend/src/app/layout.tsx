import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Doodle Tales",
  description: "Draw a line, watch a story come alive.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
