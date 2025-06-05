
"use client";

import Link from "next/link";
import { Briefcase } from "lucide-react";
import Image from "next/image";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { Skeleton } from "./ui/skeleton";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth"; 
import type { UserRole } from "@/types";

const CEO_EMAIL = "ceo@saraswate.com";

export function AppLogo({ className }: { className?: string }) {
  const { settings, loadingSettings } = useSiteSettings();
  const { currentUser } = useAuth(); 

  let logoHref = "/my-tasks"; // Default redirect

  if (currentUser) {
    if (currentUser.email === CEO_EMAIL) {
      logoHref = "/admin/dashboard";
    } else if (currentUser.roles?.includes('CGO' as UserRole)) {
      logoHref = "/cgo/dashboard";
    }
  }


  return (
    <Link href={logoHref} className={cn("flex flex-col items-center gap-0", className)}> {/* Changed gap-0.5 to gap-0 */}
      {loadingSettings ? (
        <Skeleton className="h-7 w-7 rounded-sm" />
      ) : settings?.logoUrl ? (
        <Image 
          src={settings.logoUrl} 
          alt="Saraswate Logo" 
          width={28} 
          height={28} 
          className="h-7 w-auto"
          priority 
        />
      ) : (
        <Briefcase className="h-6 w-6 text-primary" />
      )}
      
      <span className="text-xs text-muted-foreground">Workspace</span>
    </Link>
  );
}
