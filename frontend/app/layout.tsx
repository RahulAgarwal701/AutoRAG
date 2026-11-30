import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ThemeProvider, themeInitScript } from "@/components/theme/theme-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AutoRAG — AI agents grounded in your documents", template: "%s · AutoRAG" },
  description: "Upload your documents and ship a citation-backed AI assistant through an API or an embeddable chat widget.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
