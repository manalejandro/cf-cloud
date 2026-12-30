import type { Metadata } from "next";
import "./globals.css";
import "./brand-theme.css";

export const metadata: Metadata = {
  title: "CF Cloud | Your private drive",
 icons: { icon: "/cfcloud-logo.svg" },
  description: "A private, multilingual file workspace on Cloudflare Workers.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
