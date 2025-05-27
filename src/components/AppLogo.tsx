
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Briefcase } from "lucide-react"; // Using a generic business icon

export function AppLogo({ className }: { className?: string }) {
  return (
    <Link href="/my-tasks" className={`flex items-center gap-2 text-lg font-semibold ${className}`}>
      <Briefcase className="h-6 w-6 text-primary" />
      <span>{siteConfig.name}</span>
    </Link>
  );
}
