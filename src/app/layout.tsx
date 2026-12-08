import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RERRO — Industrial Safety & Emergency Response",
  description:
    "Industrial safety incident triage and emergency response decision support.",
  openGraph: {
    title: "RERRO — Industrial Safety Response",
    description:
      "Decision support for industrial safety incidents and emergency response.",
    url: "https://rerro-ai.vercel.app",
    siteName: "RERRO",
    type: "website",
  },
};

export default async function RootLayout({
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
