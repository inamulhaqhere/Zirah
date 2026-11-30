import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

const MISSION =
  "To make cybersecurity education an experience of discovery, mastery and innovation, while building a community where people uplift one another.";

export const metadata: Metadata = {
  title: {
    default: "Zirah Academy",
    template: "%s · Zirah Academy",
  },
  description: MISSION,
  applicationName: "Zirah Academy",
  manifest: "/brand/site.webmanifest",
  icons: {
    icon: [
      { url: "/brand/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#D80018",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
