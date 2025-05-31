
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListChecks, FolderKanban, Users, Briefcase as CrmIcon, Home, LayoutDashboard } from "lucide-react"; // Added LayoutDashboard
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
  ceoCanAccess?: boolean; // To specifically allow CEO for items that also have role restrictions
}

const allPossibleNavItems: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, key: "dashboard", ceoOnly: true },
  { href: "/my-tasks", label: "My Tasks", icon: ListChecks, key: "my-tasks" },
  { href: "/groups", label: "Groups", icon: FolderKanban, key: "groups" },
  { href: "/crm", label: "CRM", icon: CrmIcon, key: "crm", allowedRoles: ['CRM Manager' as UserRole], ceoCanAccess: true },
  { href: "/admin/user-management", label: "Users", icon: Users, key: "user-management", ceoOnly: true },
];

// Desired order for the bottom navigation bar
const bottomNavPriorityOrder = ["dashboard", "my-tasks", "groups", "crm", "user-management"];


export function BottomNavigationBar() {
  const pathname = usePathname();
  const { currentUser } = useAuth();

  if (!currentUser) {
    return null; 
  }

  const isCEO = currentUser.email === CEO_EMAIL;

  const getVisibleNavItems = () => {
    let eligibleItems: NavItem[] = [];

    allPossibleNavItems.forEach(item => {
      if (item.ceoOnly) {
        if (isCEO) eligibleItems.push(item);
      } else if (item.allowedRoles) {
        if (currentUser.roles?.some(role => item.allowedRoles!.includes(role as UserRole))) {
          eligibleItems.push(item);
        }
        // If CEO can also access this role-restricted item
        if (item.ceoCanAccess && isCEO && !eligibleItems.find(ei => ei.key === item.key)) {
          eligibleItems.push(item);
        }
      } else { // Base items for everyone (if not ceoOnly or role-restricted)
        eligibleItems.push(item);
      }
    });
    
    // Deduplicate by key, respecting the original order in allPossibleNavItems as much as possible
    // before applying final priority sort.
     const uniqueEligibleItems = eligibleItems.reduce((acc, current) => {
        if (!acc.find(item => item.key === current.key)) {
            acc.push(current);
        }
        return acc;
    }, [] as NavItem[]);

    // Sort based on defined priority and then limit to 4
    uniqueEligibleItems.sort((a, b) => bottomNavPriorityOrder.indexOf(a.key) - bottomNavPriorityOrder.indexOf(b.key));
    
    return uniqueEligibleItems.slice(0, 4);
  };

  const navItems = getVisibleNavItems();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background shadow-md md:hidden">
      <div className="flex h-16 items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/my-tasks" && item.href !== "/admin/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 p-2 text-xs w-1/4", 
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
