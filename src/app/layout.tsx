import type { Metadata } from "next";
import { headers } from "next/headers";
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
  const nonce = (await headers()).get("x-nonce");

  return (
    <html lang="en" style={{ colorScheme: "dark" }}>
      <body className="antialiased" nonce={nonce ?? undefined}>
        {children}
      </body>
    </html>
  );
}
