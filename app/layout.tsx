import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { GlobalModalProvider } from "@/components/shared/global-modal";

const inter = Inter({
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#50b747",
};

export const metadata: Metadata = {
  title: "manna ERP — Food For Life & Business Enterprise System",
  description: "manna ERP — Modern, Modular, Omnichannel Enterprise Operating System",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "manna ERP",
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.className}>
      <body className="min-h-screen bg-white antialiased selection:bg-brand-tint selection:text-brand-indigo">
        <GlobalModalProvider>
          {children}
        </GlobalModalProvider>
      </body>
    </html>
  );
}
