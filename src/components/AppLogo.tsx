
"use client";

import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Briefcase } from "lucide-react";
import Image from "next/image";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { Skeleton } from "./ui/skeleton";

export function AppLogo({ className }: { className?: string }) {
  const { settings, loadingSettings } = useSiteSettings();

  return (
    <Link href="/my-tasks" className={`flex items-center gap-2 ${className}`}>
      {loadingSettings ? (
        <Skeleton className="h-7 w-7 rounded-sm" />
      ) : settings?.logoUrl ? (
        <Image 
          src={settings.logoUrl} 
          alt={`${siteConfig.name} Logo`} 
          width={28} 
          height={28} 
          className="h-7 w-auto"
          priority 
        />
      ) : (
        <Briefcase className="h-6 w-6 text-primary" />
      )}
      <div className="flex flex-col">
        {loadingSettings ? (
          <>
            <Skeleton className="h-5 w-20 mb-0.5" />
            <Skeleton className="h-3 w-16" />
          </>
        ) : (
          <>
            <span className="text-lg font-semibold leading-tight">{siteConfig.name}</span> 
            <span className="text-xs text-muted-foreground -mt-0.5 leading-tight">Workspace</span>
          </>
        )}
      </div>
    </Link>
  );
}
