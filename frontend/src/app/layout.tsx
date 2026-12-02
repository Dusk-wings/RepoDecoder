import type { Metadata } from "next";
import {
  Geist,
  Geist_Mono,
  Roboto_Slab,
  DM_Sans,
  Noto_Serif,
} from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/themeProvider";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-sans" });

const notoSerifHeading = Noto_Serif({
  subsets: ["latin"],
  variable: "--font-heading",
});

const robotoSlab = Roboto_Slab({
  subsets: ["latin"],
  variable: "--font-serif",
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RepoDecoder",
  description:
    "RepoDecoder allows you to input any GitHub repository URL to chunk, embed, and interact with the codebase. Built with a Retrieval-Augmented Generation (RAG) chat system, it also provides non-AI repo insights like dependency extraction and structural analysis.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        geistSans.variable,
        geistMono.variable,
        robotoSlab.variable,
        "font-sans",
        dmSans.variable,
        notoSerifHeading.variable,
      )}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
