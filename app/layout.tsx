import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/ui/themes";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/AppShell";
import { UpgradeDialogProvider } from "@/components/UpgradeDialog";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Headings only; the optical-size axis gives large headings a tighter, more characterful cut.
const bricolage = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://orbis-ruddy.vercel.app"),
  title: "Orbis — Collaborative Canvas and Docs",
  description:
    "Sketch diagrams and draft specs with your team in one workspace.",
  icons: {
    icon: "/orbis-icon.png",
    apple: "/orbis-apple-icon.png",
  },
  manifest: "/manifest.json",
  // Use the public Orbis URL for social image previews.
  openGraph: {
    title: "Orbis — Collaborative Canvas and Docs",
    description:
      "Sketch diagrams and draft specs with your team in one workspace.",
    images: [
      { url: "/social/orbis-og.png", width: 1200, height: 630, alt: "Orbis — Collaborative Canvas and Docs" },
    ],
  },
  twitter: { card: "summary_large_image", images: ["/social/orbis-og.png"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider
      localization={{
        signIn: { start: { title: "Sign in to Orbis", titleCombined: "Continue to Orbis" } },
      }}
      appearance={{
        theme: dark,
        variables: { colorPrimary: "oklch(0.74 0.16 55)" },
      }}
    >
      <html
        lang="en"
        suppressHydrationWarning
        className={`dark ${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}
      >
        <body className="min-h-full flex flex-col">
          <TooltipProvider>
            <UpgradeDialogProvider>
              <AppShell>{children}</AppShell>
            </UpgradeDialogProvider>
          </TooltipProvider>
          <Toaster richColors />
          <Analytics />
        </body>
      </html>
    </ClerkProvider>
  );
}
