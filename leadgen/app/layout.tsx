import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hanish Lead Generation",
  description: "Find businesses without a website and email each caller a clean list.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a1a3f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
