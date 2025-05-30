
"use client";

import Link from "next/link";
import { Briefcase } from "lucide-react";
import Image from "next/image";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { Skeleton } from "./ui/skeleton";
import { cn } from "@/lib/utils";
// Removed siteConfig import as it's not directly used for text display here anymore.

export function AppLogo({ className }: { className?: string }) {
  const { settings, loadingSettings } = useSiteSettings();

  return (
    <Link href="/my-tasks" className={cn("flex flex-col items-center gap-0.5", className)}>
      {loadingSettings ? (
        <Skeleton className="h-7 w-7 rounded-sm" />
      ) : settings?.logoUrl ? (
        <Image 
          src={settings.logoUrl} 
          alt="Saraswate Logo" // Static alt text
          width={28} 
          height={28} 
          className="h-7 w-auto" // Max height, width adjusts based on aspect ratio
          priority 
        />
      ) : (
        <Briefcase className="h-6 w-6 text-primary" />
      )}
      
      {/* "Workspace" tagline */}
      {loadingSettings ? (
        <Skeleton className="h-2.5 w-16 mt-0.5" /> 
      ) : (
        <span className="text-[10px] text-muted-foreground leading-none">Workspace</span>
      )}
    </Link>
  );
}
