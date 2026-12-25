import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { MobileBottomNav } from "@/components/MobileBottomNav";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "MobilitiQ — Platform Simulasi & Ekosistem Kendaraan Listrik",
  description:
    "Hitung biaya BBM & perawatan, jelajahi katalog EV, simulasikan konsumsi kWh, bandingkan biaya operasional, dan temukan rute ke SPKLU/SPBKLU terdekat.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full">
      <body className="flex min-h-full w-full max-w-full flex-col overflow-x-clip bg-[#f8fafc] text-slate-900 antialiased">
        <AuthProvider>
          <Navbar />
          <main className="w-full max-w-full flex-1 overflow-x-clip">{children}</main>
          <Footer />
          <MobileBottomNav />
        </AuthProvider>
      </body>
    </html>
  );
}

