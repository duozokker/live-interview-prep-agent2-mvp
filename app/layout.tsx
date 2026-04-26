import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Live Interview Prep",
  description: "Gemini Live interview simulations with Agent2 feedback reports"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
