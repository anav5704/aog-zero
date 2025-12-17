import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "../app/globals.css";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import { AuthKitProvider } from '@workos-inc/authkit-nextjs/components';
import { Toaster } from "sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Honeywell AOG Zero",
  description: "Honeywell AOG Zero",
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
       <AuthKitProvider>
        <Toaster richColors position="bottom-right" />
        <Navbar />
        <div className="app-container">
          <Sidebar />
          <main className="content">{children}</main>
        </div> 
        </AuthKitProvider> 

      </body>
    </html>
  );
}


