
"use client";

import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Briefcase } from "lucide-react";
import Image from "next/image";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { Skeleton } from "./ui/skeleton";
import { cn } from "@/lib/utils";

export function AppLogo({ className }: { className?: string }) {
  const { settings, loadingSettings } = useSiteSettings();

  return (
    <Link href="/my-tasks" className={cn("flex flex-col items-center gap-1", className)}>
      {loadingSettings ? (
        <Skeleton className="h-7 w-7 rounded-sm" />
      ) : settings?.logoUrl ? (
        <Image 
          src={settings.logoUrl} 
          alt={`${siteConfig.name} Logo`} 
          width={28} 
          height={28} 
          className="h-7 w-auto" // Max height, width adjusts
          priority 
        />
      ) : (
        <Briefcase className="h-6 w-6 text-primary" />
      )}
      
      {loadingSettings ? (
        <Skeleton className="h-3 w-16 mt-0.5" />
      ) : (
        <span className="text-xs text-muted-foreground leading-tight">Workspace</span>
      )}
    </Link>
  );
}
