
"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetClose } from "@/components/ui/sheet"; // Added SheetClose
import { Menu, LogOut, UserCircle, Settings, LayoutDashboard, ListChecks, FolderKanban, Users, Bell, Trash2 } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { ref as dbRef, onValue, off, remove } from "firebase/database";
import { useRouter, usePathname } from "next/navigation";
import { AppLogo } from "@/components/AppLogo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import React, { useEffect, useState } from "react"; // Added React, useEffect, useState

const CEO_EMAIL = "ceo@saraswate.com";

const baseNavItems = [
  { href: "/my-tasks", label: "My Tasks", icon: ListChecks },
  { href: "/groups", label: "Groups & Projects", icon: FolderKanban },
];

const adminNavItems = [
  { href: "/admin/user-management", label: "User Management", icon: Users },
];

interface NewUserNotification {
  id: string;
  name: string;
  email: string;
  timestamp: number;
  userId: string;
}


function UserNav() {
  const { currentUser } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push("/login");
      toast({ title: "Logged Out", description: "You have been successfully logged out." });
    } catch (error) {
      toast({ title: "Logout Failed", description: "Could not log out. Please try again.", variant: "destructive" });
    }
  };

  if (!currentUser) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-10 w-10 rounded-full">
          <Avatar className="h-10 w-10">
            <AvatarImage 
              src={currentUser.avatarUrl || undefined} 
              alt={currentUser.name || "User"} 
              data-ai-hint={currentUser.dataAiHint || "person"}
            />
            <AvatarFallback>{currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{currentUser.name}</p>
            <p className="text-xs leading-none text-muted-foreground">
              {currentUser.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserCircle className="mr-2 h-4 w-4" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>
         {currentUser.email === CEO_EMAIL && (
           <DropdownMenuItem asChild>
            <Link href="/admin/user-management">
                <Users className="mr-2 h-4 w-4" />
                <span>User Management</span>
            </Link>
           </DropdownMenuItem>
         )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}


export function AppHeader() {
  const { currentUser } = useAuth();
  const pathname = usePathname();
  const { toast } = useToast();
  const [newUserNotifications, setNewUserNotifications] = useState<NewUserNotification[]>([]);

  const isCEO = currentUser?.email === CEO_EMAIL;

  useEffect(() => {
    if (isCEO) {
      const notificationsRef = dbRef(db, 'notifications/ceo_new_users');
      const listener = onValue(notificationsRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          const notificationsArray: NewUserNotification[] = Object.keys(data).map(key => ({
            id: key, 
            ...(data[key] as Omit<NewUserNotification, 'id'>) 
          })).sort((a, b) => b.timestamp - a.timestamp); 
          setNewUserNotifications(notificationsArray);
        } else {
          setNewUserNotifications([]);
        }
      });
      // Cleanup listener on component unmount
      return () => off(notificationsRef, 'value', listener);
    } else {
      setNewUserNotifications([]); // Clear notifications if not CEO or on logout
    }
  }, [isCEO]); // Rerun effect if isCEO changes

  const dismissUserNotification = async (notificationId: string) => {
    try {
      // notificationId is the user's UID in this context
      await remove(dbRef(db, `notifications/ceo_new_users/${notificationId}`));
      toast({ title: "Notification Dismissed", description: "The user registration notification has been dismissed." });
    } catch (error) {
      toast({ title: "Error", description: "Could not dismiss notification.", variant: "destructive"});
    }
  };

  const dismissAllUserNotifications = async () => {
    try {
      await remove(dbRef(db, 'notifications/ceo_new_users'));
      toast({ title: "All Notifications Dismissed", description: "All user registration notifications have been dismissed." });
    } catch (error) {
      toast({ title: "Error", description: "Could not dismiss all notifications.", variant: "destructive"});
    }
  };

  const getNavItems = () => {
    let items = [...baseNavItems];
    if (currentUser && currentUser.email === CEO_EMAIL) {
      items = [...items, ...adminNavItems];
    }
    return items;
  };
  
  const navItems = getNavItems();


  return (
    <header className="sticky top-0 z-50 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6 shadow-sm">
      <nav className="hidden flex-col gap-6 text-lg font-medium md:flex md:flex-row md:items-center md:gap-5 md:text-sm lg:gap-6">
        <AppLogo />
        {currentUser && navItems.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
                "transition-colors hover:text-foreground",
                pathname === item.href ? "text-foreground font-semibold" : "text-muted-foreground"
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <Sheet>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="shrink-0 md:hidden"
          >
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle navigation menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="md:hidden"> {/* Ensure mobile sheet closes on nav */}
          <nav className="grid gap-6 text-lg font-medium">
            <AppLogo className="mb-4"/>
            {currentUser && navItems.map(item => ( 
               <SheetClose asChild key={item.href}>
                 <Link
                  href={item.href}
                  className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 transition-all hover:text-primary",
                      pathname === item.href ? "bg-muted text-primary" : "text-muted-foreground"
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.label}
                </Link>
              </SheetClose>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
      <div className="ml-auto flex items-center gap-2">
        {currentUser && isCEO && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-9 w-9">
                <Bell className="h-5 w-5" />
                {newUserNotifications.length > 0 && (
                  <Badge variant="destructive" className="absolute -top-1 -right-1 h-4 w-4 min-w-min p-0 flex items-center justify-center text-xs rounded-full">
                    {newUserNotifications.length > 9 ? '9+' : newUserNotifications.length}
                  </Badge>
                )}
                <span className="sr-only">Notifications</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel>Notifications</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {newUserNotifications.length === 0 ? (
                <DropdownMenuItem disabled>No new notifications</DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuGroup className="max-h-60 overflow-y-auto">
                  {newUserNotifications.map(notification => (
                    <DropdownMenuItem key={notification.id} className="flex justify-between items-center pr-2">
                      <div>
                        <p className="text-sm font-medium">New User: {notification.name}</p>
                        <p className="text-xs text-muted-foreground">{notification.email}</p>
                      </div>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={(e) => {e.stopPropagation(); dismissUserNotification(notification.id)}}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="left">
                            <p>Dismiss</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </DropdownMenuItem>
                  ))}
                  </DropdownMenuGroup>
                  {newUserNotifications.length > 0 && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={dismissAllUserNotifications} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                        <Trash2 className="mr-2 h-4 w-4" /> All Clear
                      </DropdownMenuItem>
                    </>
                  )}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
         {currentUser && !isCEO && ( // Bell icon for non-CEO users (placeholder)
            <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => { toast({title: "Notifications", description: "No new notifications."}) }}>
                            <Bell className="h-5 w-5" />
                            <span className="sr-only">Notifications</span>
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>Notifications</p>
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
        )}
        {currentUser ? <UserNav /> : (
          <Button asChild variant="outline">
            <Link href="/login">Login</Link>
          </Button>
        )}
      </div>
    </header>
  );
}
