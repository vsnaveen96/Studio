
import type { Metadata } from "next";
import { Inter } from "next/font/google"; 
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { SiteSettingsProvider } from "@/contexts/SiteSettingsContext";
import { Toaster } from "@/components/ui/toaster";
import { siteConfig } from "@/config/site";
import { TooltipProvider } from "@/components/ui/tooltip";

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans', 
});


export const metadata: Metadata = {
  title: {
    default: siteConfig.name, // Will now be "Saraswate"
    template: `%s | ${siteConfig.name}`, // e.g., "My Tasks | Saraswate"
  },
  description: siteConfig.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <AuthProvider>
          <SiteSettingsProvider>
            <TooltipProvider>
              {children}
            </TooltipProvider>
            <Toaster />
          </SiteSettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
