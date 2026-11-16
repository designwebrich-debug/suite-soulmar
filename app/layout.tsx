import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import { SoulmarProvider } from "@/context/soulmar-context";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Suite Soulmar · Centro Operativo Editorial",
  description: "Centro operativo confidencial de Soulmar para capturar ideas, producir y revisar contenido, programar piezas, organizar activos y documentar los resultados semanales.",
  icons: {
    icon: "/assets/logo-negro.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${dmSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-white text-black font-sans flex flex-col">
        <SoulmarProvider>
          {children}
        </SoulmarProvider>
      </body>
    </html>
  );
}
