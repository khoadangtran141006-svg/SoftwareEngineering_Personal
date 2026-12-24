import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteChrome from "@/components/layout/SiteChrome";
import PwaRegister from "@/components/PwaRegister";
import CustomerOrderWatcher from "@/components/CustomerOrderWatcher";

export const metadata: Metadata = {
  title: "Bi Kaffee",
  applicationName: "Bi Kaffee",
  description: "Đặt món và quản lý quán Bi Kaffee.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Bi Kaffee", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icons/bi-kaffee.svg", type: "image/svg+xml" }, { url: "/icons/bi-kaffee-192.png", sizes: "192x192", type: "image/png" }], apple: "/icons/bi-kaffee-180.png" },
};

export const viewport: Viewport = { themeColor: "#111111", width: "device-width", initialScale: 1 };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className="h-full antialiased"
    >
      <body className="min-h-full bg-[#111111]">
        <PwaRegister />
        <CustomerOrderWatcher />
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
