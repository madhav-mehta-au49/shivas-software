import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import Layout from "@/components/Layout";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Shiva's Saloon Management",
  description: "Manage customers, treatments, stock, expenses and reports",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={manrope.variable}>
      <body>
        <Layout>{children}</Layout>
      </body>
    </html>
  );
}