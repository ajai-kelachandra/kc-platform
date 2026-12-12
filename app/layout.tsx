import { AppDialogs } from "@/components/ui/app-dialogs"
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KC and CO — Super Admin Control Center",
  description: "Enterprise Multi-Tenant Restaurant SaaS Platform Administration",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Google+Sans:ital,opsz,wght@0,17..18,400..700;1,17..18,400..700&family=Kedebideri:wght@400;500;600;700;800;900&family=Noto+Sans+Nabataean&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-[#f1f3f7] text-[#1e2229]">
        {children}
        <AppDialogs />
      </body>
    </html>
  );
}
