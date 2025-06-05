
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ListChecks, FolderKanban, Users, Briefcase as CrmIcon, Home, LayoutDashboard, Receipt, IndianRupee, UserCheck } from "lucide-react";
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
  cgoOnly?: boolean; // Added for CGO dashboard
  ceoCanAccess?: boolean; // For items like CRM that CEO can access even if not primary role
}

const allPossibleNavItems: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, key: "dashboard", ceoOnly: true },
  { href: "/cgo/dashboard", label: "CGO Board", icon: UserCheck, key: "cgo-dashboard", cgoOnly: true },
  { href: "/my-tasks", label: "My Tasks", icon: ListChecks, key: "my-tasks" },
  { href: "/groups", label: "Groups", icon: FolderKanban, key: "groups" },
  { href: "/crm", label: "CRM", icon: CrmIcon, key: "crm", allowedRoles: ['CRM Manager' as UserRole], ceoCanAccess: true },
  { href: "/admin/user-management", label: "Users", icon: Users, key: "user-management", ceoOnly: true },
  { href: "/invoices", label: "Invoices", icon: Receipt, key: "invoices", ceoOnly: true },
  { href: "/financials", label: "Financials", icon: IndianRupee, key: "financials", ceoOnly: true },
];

// Desired order for the bottom navigation bar
const bottomNavPriorityOrder = ["dashboard", "cgo-dashboard", "my-tasks", "groups", "crm", "user-management", "invoices", "financials"];


export function BottomNavigationBar() {
  const pathname = usePathname();
  const { currentUser } = useAuth();

  if (!currentUser) {
    return null;
  }

  const isCEO = currentUser.email === CEO_EMAIL;
  const isCGO = currentUser.roles?.includes('CGO' as UserRole);

  const getVisibleNavItems = () => {
    let eligibleItems: NavItem[] = [];

    allPossibleNavItems.forEach(item => {
      if (item.ceoOnly) {
        if (isCEO) eligibleItems.push(item);
      } else if (item.cgoOnly) {
        if (isCGO || isCEO) eligibleItems.push(item); // CGO or CEO can see CGO dashboard
      } else if (item.allowedRoles) {
        // Check primary role
        if (currentUser.roles?.some(role => item.allowedRoles!.includes(role as UserRole))) {
          eligibleItems.push(item);
        }
        // Check if CEO can also access this (e.g., CRM)
        if (item.ceoCanAccess && isCEO && !eligibleItems.find(ei => ei.key === item.key)) {
          eligibleItems.push(item);
        }
      } else {
        eligibleItems.push(item); // Items with no specific role restrictions (like My Tasks, Groups)
      }
    });

     const uniqueEligibleItems = eligibleItems.reduce((acc, current) => {
        if (!acc.find(item => item.key === current.key)) {
            acc.push(current);
        }
        return acc;
    }, [] as NavItem[]);

    uniqueEligibleItems.sort((a, b) => bottomNavPriorityOrder.indexOf(a.key) - bottomNavPriorityOrder.indexOf(b.key));

    // Determine max items based on roles to avoid clutter
    let maxItems = 4; // Default for non-CEO/CGO
    if (isCEO) maxItems = 5;
    else if (isCGO) maxItems = 4; // CGO might also have 4 distinct items relevant to them

    return uniqueEligibleItems.slice(0, maxItems);
  };

  const navItems = getVisibleNavItems();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background shadow-md md:hidden">
      <div className="flex h-16 items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.key !== 'dashboard' && item.key !== 'my-tasks' && item.key !== 'cgo-dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-1 p-2 text-xs",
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
