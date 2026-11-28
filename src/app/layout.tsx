import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WardWatch | Civic action, made visible",
  description: "A clearer path from community voice to civic action.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
      data-scroll-behavior="smooth"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
