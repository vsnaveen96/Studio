
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListChecks, FolderKanban, Users, Briefcase as CrmIcon, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import type { User, UserRole } from "@/types";
import { useAuth } from "@/hooks/useAuth";

const CEO_EMAIL = "ceo@saraswate.com";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  key: string;
  allowedRoles?: UserRole[];
  ceoOnly?: boolean;
}

const baseNavItems: NavItem[] = [
  { href: "/my-tasks", label: "My Tasks", icon: ListChecks, key: "my-tasks" },
  { href: "/groups", label: "Groups", icon: FolderKanban, key: "groups" },
];

const crmNavItem: NavItem = { 
  href: "/crm", 
  label: "CRM", 
  icon: CrmIcon, 
  key: "crm",
  allowedRoles: ['CRM Manager' as UserRole] 
};

const userManagementNavItem: NavItem = { 
  href: "/admin/user-management", 
  label: "Users", 
  icon: Users, 
  key: "user-management", 
  ceoOnly: true 
};


export function BottomNavigationBar() {
  const pathname = usePathname();
  const { currentUser } = useAuth();

  if (!currentUser) {
    return null; // Don't show if not logged in
  }

  const isCEO = currentUser.email === CEO_EMAIL;

  const getVisibleNavItems = () => {
    let items: NavItem[] = [...baseNavItems];
    
    const canAccessCrm = currentUser.roles?.includes('CRM Manager' as UserRole) || isCEO;

    if (canAccessCrm) {
      if (!items.some(item => item.key === crmNavItem.key)) {
        items.push(crmNavItem);
      }
    }
    if (isCEO) {
      if (!items.some(item => item.key === userManagementNavItem.key)) {
        items.push(userManagementNavItem);
      }
    }
    // Ensure a consistent order or sort as needed, e.g., by key
    // For simplicity, keeping the pushed order or limiting to 4-5 items for bottom nav
    // Example: Limit to 4 most relevant items for bottom nav
    const priorityOrder = ["my-tasks", "groups", "crm", "user-management"];
    items.sort((a,b) => priorityOrder.indexOf(a.key) - priorityOrder.indexOf(b.key));
    return items.slice(0, 4); // Show max 4 items
  };

  const navItems = getVisibleNavItems();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background shadow-md md:hidden">
      <div className="flex h-16 items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/my-tasks" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 p-2 text-xs w-1/4", // Ensure equal width
                isActive ? "text-primary font-medium" : "text-muted-foreground hover:text-primary"
              )}
            >
              <Icon className={cn("h-5 w-5 mb-0.5", isActive ? "text-primary" : "text-muted-foreground")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
