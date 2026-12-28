import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "cf-cloud | Your private drive",
  description: "A private, multilingual file workspace on Cloudflare Workers.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
