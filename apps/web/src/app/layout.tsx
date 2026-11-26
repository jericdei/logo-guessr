import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { Backdrop } from "@/components/ui/Backdrop";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body" });

const TITLE = "logo-guessr: name that (half-erased) logo";
const DESCRIPTION = "A real-time multiplayer game: guess famous brands from logos with chunks rubbed out.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "logo-guessr",
    // No `url`: it would apply to every page, and Facebook sends clicks on a shared room
    // invite to og:url, i.e. the home page instead of the room.
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#07061a",
  // Android: shrink the layout when the keyboard opens so the chat input stays visible.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <Backdrop />
        {children}
      </body>
    </html>
  );
}
