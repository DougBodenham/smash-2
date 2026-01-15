import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SMASH - TFP Quote Generator",
  description: "Quote PDF generator for The Furniture Practice",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <header className="bg-white border-b border-gray-200">
          <div className="w-full px-4 sm:px-6 lg:px-8 mx-auto" style={{ maxWidth: '1400px' }}>
            <div className="flex items-center h-14">
              <Link href="/" className="flex items-center">
                <Image
                  src="/FUTURE WORKS_LOGO_BLK.png"
                  alt="Future Works"
                  width={135}
                  height={36}
                  className="h-9 w-auto"
                  priority
                />
              </Link>
            </div>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
