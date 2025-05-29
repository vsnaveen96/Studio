
"use client";

import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Briefcase } from "lucide-react";
import Image from "next/image";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { Skeleton } from "./ui/skeleton";

export function AppLogo({ className }: { className?: string }) {
  const { settings, loadingSettings } = useSiteSettings();

  if (loadingSettings) {
    return (
      <div className={`flex items-center gap-2 text-lg font-semibold ${className}`}>
        <Skeleton className="h-6 w-6 rounded-sm" />
        <Skeleton className="h-5 w-32" />
      </div>
    );
  }

  return (
    <Link href="/my-tasks" className={`flex items-center gap-2 text-lg font-semibold ${className}`}>
      {settings?.logoUrl ? (
        <Image 
          src={settings.logoUrl} 
          alt={`${siteConfig.name} Logo`} 
          width={28} // Adjust width as needed
          height={28} // Adjust height as needed
          className="h-7 w-auto" // Maintain aspect ratio, control height
          priority // Good for LCP elements
        />
      ) : (
        <Briefcase className="h-6 w-6 text-primary" />
      )}
      <span>{siteConfig.name}</span>
    </Link>
  );
}
