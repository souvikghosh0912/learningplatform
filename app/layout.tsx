import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Socratic — Learn by being asked",
  description:
    "An AI study tutor that teaches by asking. Step-by-step explanations, live visualizations, code previews, and web search.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
