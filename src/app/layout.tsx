
import type { Metadata } from "next";
import { Inter } from "next/font/google"; 
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { SiteSettingsProvider } from "@/contexts/SiteSettingsContext"; // Added
import { Toaster } from "@/components/ui/toaster";
import { siteConfig } from "@/config/site";
import { TooltipProvider } from "@/components/ui/tooltip";

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans', 
});


export const metadata: Metadata = {
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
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
          <SiteSettingsProvider> {/* Added SiteSettingsProvider */}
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
