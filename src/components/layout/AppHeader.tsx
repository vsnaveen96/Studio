
"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetClose, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet"; // Added SheetHeader, SheetTitle
import { Menu, LogOut, UserCircle, Settings, LayoutDashboard, ListChecks, FolderKanban, Users, Bell, Trash2, Megaphone, MailWarning, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { ref as dbRef, onValue, off, serverTimestamp } from "firebase/database";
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
import React, { useEffect, useState } from "react";
import type { UserNotification as AppUserNotification, User as AppUser } from "@/types"; // Renamed to avoid conflict
import { CreateAnnouncementDialog } from "@/components/admin/CreateAnnouncementDialog";
import { 
  dismissUserNotification, 
  markUserNotificationAsRead,
  dismissAllUserNotifications,
  dismissCeoNewUserRegistrationNotification,
  dismissAllCeoNewUserRegistrationNotifications
} from "@/lib/mock-data";

const CEO_EMAIL = "ceo@saraswate.com";

const baseNavItems = [
  { href: "/my-tasks", label: "My Tasks", icon: ListChecks },
  { href: "/groups", label: "Groups & Projects", icon: FolderKanban },
];

const adminNavItems = [
  { href: "/admin/user-management", label: "User Management", icon: Users },
];

interface CeoNewUserRegNotification {
  id: string;
  name: string;
  email: string;
  timestamp: number;
  userId: string;
}

// Combined notification type for easier handling in the UI
interface CombinedNotification extends AppUserNotification {
  isCeoNewUserReg?: boolean; // Flag to distinguish
}


function UserNav() {
  const { currentUser } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push("/login"); // Redirect to login after sign out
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
            <AvatarFallback>{currentUser.name ? currentUser.name.charAt(0).toUpperCase() : <UserCircle className="h-5 w-5"/>}</AvatarFallback>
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
  
  const [ceoNewUserRegNotifications, setCeoNewUserRegNotifications] = useState<CeoNewUserRegNotification[]>([]);
  const [userAnnouncements, setUserAnnouncements] = useState<AppUserNotification[]>([]);
  const [combinedNotifications, setCombinedNotifications] = useState<CombinedNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isAnnouncementDialogOpen, setIsAnnouncementDialogOpen] = useState(false);

  const isCEO = currentUser?.email === CEO_EMAIL;

  // Listener for CEO's new user registration notifications
  useEffect(() => {
    if (isCEO && currentUser) {
      const notificationsRef = dbRef(db, 'notifications/ceo_new_users');
      const listener = onValue(notificationsRef, (snapshot) => {
        const data = snapshot.val();
        const notificationsArray: CeoNewUserRegNotification[] = data 
          ? Object.keys(data).map(key => ({
              id: key, 
              ...(data[key] as Omit<CeoNewUserRegNotification, 'id'>) 
            })).sort((a, b) => b.timestamp - a.timestamp)
          : [];
        setCeoNewUserRegNotifications(notificationsArray);
      });
      return () => off(notificationsRef, 'value', listener);
    } else {
      setCeoNewUserRegNotifications([]);
    }
  }, [isCEO, currentUser]);

  // Listener for user-specific announcements
  useEffect(() => {
    if (currentUser) {
      const userNotificationsRef = dbRef(db, `user_notifications/${currentUser.id}`);
      const listener = onValue(userNotificationsRef, (snapshot) => {
        const data = snapshot.val();
        const announcementsArray: AppUserNotification[] = data 
          ? Object.keys(data).map(key => ({
              id: key,
              ...(data[key] as Omit<AppUserNotification, 'id'>)
            })).sort((a, b) => b.timestamp - a.timestamp)
          : [];
        setUserAnnouncements(announcementsArray);
      });
      return () => off(userNotificationsRef, 'value', listener);
    } else {
      setUserAnnouncements([]);
    }
  }, [currentUser]);

  // Combine and count notifications
  useEffect(() => {
    let allNotifications: CombinedNotification[] = [];
    let currentUnreadCount = 0;

    if (isCEO) {
      ceoNewUserRegNotifications.forEach(n => {
        allNotifications.push({
          id: n.id, 
          type: 'new_user_registration',
          title: "New User Registered",
          messageSnippet: `${n.name} (${n.email})`,
          timestamp: n.timestamp,
          isRead: false, 
          newUserId: n.userId,
          newUserEmail: n.email,
          newUserName: n.name,
          isCeoNewUserReg: true,
        });
        currentUnreadCount++; 
      });
    }

    userAnnouncements.forEach(a => {
      allNotifications.push({
        ...a,
        isCeoNewUserReg: false,
      });
      if (!a.isRead) {
        currentUnreadCount++;
      }
    });

    allNotifications.sort((a, b) => b.timestamp - a.timestamp);
    setCombinedNotifications(allNotifications);
    setUnreadCount(currentUnreadCount);

  }, [ceoNewUserRegNotifications, userAnnouncements, isCEO]);


  const handleDismissCeoNewUserReg = async (notificationId: string) => {
    try {
      await dismissCeoNewUserRegistrationNotification(notificationId); // notificationId here is the newUserId
      toast({ title: "Notification Dismissed" });
    } catch (error) {
      toast({ title: "Error", description: "Could not dismiss notification.", variant: "destructive"});
    }
  };

  const handleDismissAllCeoNewUserReg = async () => {
     try {
      await dismissAllCeoNewUserRegistrationNotifications();
      toast({ title: "All Clear"});
    } catch (error) {
      toast({ title: "Error", description: "Could not clear notifications.", variant: "destructive"});
    }
  };
  
  const handleMarkAnnouncementRead = async (notificationId: string) => {
    if (!currentUser) return;
    try {
      await markUserNotificationAsRead(currentUser.id, notificationId);
      // No toast, UI will update via listener
    } catch (error) {
      toast({ title: "Error", description: "Could not mark as read.", variant: "destructive"});
    }
  };

  const handleDismissAnnouncement = async (notificationId: string) => {
    if (!currentUser) return;
    try {
      await dismissUserNotification(currentUser.id, notificationId);
      toast({ title: "Announcement Dismissed"});
    } catch (error) {
      toast({ title: "Error", description: "Could not dismiss announcement.", variant: "destructive"});
    }
  };

  const handleDismissAllAnnouncements = async () => {
    if (!currentUser) return;
    try {
      await dismissAllUserNotifications(currentUser.id);
      toast({ title: "All Announcements Cleared"});
    } catch (error) {
      toast({ title: "Error", description: "Could not clear announcements.", variant: "destructive"});
    }
  };


  const getNavItems = () => {
    let items = [...baseNavItems];
    if (isCEO) {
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
        <SheetContent side="left" className="md:hidden p-0"> {/* Removed default padding */}
          <SheetHeader className="p-4 border-b">
             <SheetTitle>
                <AppLogo />
             </SheetTitle>
          </SheetHeader>
          <nav className="grid gap-6 text-lg font-medium p-4"> {/* Added padding here */}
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
        {isCEO && currentUser && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setIsAnnouncementDialogOpen(true)}>
                  <Megaphone className="h-5 w-5" />
                  <span className="sr-only">Send Announcement</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Send Announcement</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}

        {currentUser && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-9 w-9">
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <Badge variant="destructive" className="absolute -top-1 -right-1 h-4 w-4 min-w-min p-0 flex items-center justify-center text-xs rounded-full">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Badge>
                )}
                <span className="sr-only">Notifications</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 md:w-96">
              <DropdownMenuLabel>Notifications</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {combinedNotifications.length === 0 ? (
                <DropdownMenuItem disabled>No new notifications</DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuGroup className="max-h-72 overflow-y-auto">
                  {combinedNotifications.map(notification => (
                    <DropdownMenuItem 
                      key={notification.isCeoNewUserReg ? `ceo-${notification.id}` : `ann-${notification.id}`} 
                      className={cn(
                        "flex justify-between items-start pr-2 cursor-default focus:bg-accent/50 data-[highlighted]:bg-accent/50",
                        !notification.isRead && !notification.isCeoNewUserReg && "bg-primary/5"
                      )}
                      onSelect={(e) => e.preventDefault()} // Prevent closing on item click
                    >
                      <div className="flex-grow mr-2" onClick={!notification.isRead && !notification.isCeoNewUserReg && !notification.announcementId ? () => handleMarkAnnouncementRead(notification.id) : undefined}>
                        <p className="text-sm font-medium flex items-center">
                           {notification.type === 'announcement' && <Megaphone className="h-4 w-4 mr-1.5 text-primary" />}
                           {notification.type === 'new_user_registration' && <Users className="h-4 w-4 mr-1.5 text-green-600" />}
                          {notification.title}
                        </p>
                        <p className={cn(
                            "text-xs text-muted-foreground whitespace-pre-wrap", 
                            !notification.isRead && !notification.isCeoNewUserReg && "font-semibold text-foreground/80"
                          )}>
                          {notification.messageSnippet}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(notification.timestamp).toLocaleDateString()} {new Date(notification.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                      <div className="flex flex-col items-end space-y-1">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-6 w-6 text-muted-foreground hover:text-destructive" 
                                onClick={(e) => {
                                  e.stopPropagation(); 
                                  if (notification.isCeoNewUserReg && notification.newUserId) {
                                    handleDismissCeoNewUserReg(notification.newUserId);
                                  } else {
                                    handleDismissAnnouncement(notification.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="left"><p>Dismiss</p></TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        {!notification.isCeoNewUserReg && !notification.isRead && (
                           <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-green-600" onClick={(e) => {e.stopPropagation(); handleMarkAnnouncementRead(notification.id)}}>
                                  <CheckCircle2 className="h-3.5 w-3.5"/>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent side="left"><p>Mark as Read</p></TooltipContent>
                            </Tooltip>
                           </TooltipProvider>
                        )}
                      </div>
                    </DropdownMenuItem>
                  ))}
                  </DropdownMenuGroup>
                  {(isCEO && ceoNewUserRegNotifications.length > 0) || userAnnouncements.length > 0 ? (
                    <>
                      <DropdownMenuSeparator />
                        {isCEO && ceoNewUserRegNotifications.length > 0 && (
                            <DropdownMenuItem onClick={handleDismissAllCeoNewUserReg} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                                <Trash2 className="mr-2 h-4 w-4" /> All Clear
                            </DropdownMenuItem>
                        )}
                        {userAnnouncements.length > 0 && (
                            <DropdownMenuItem onClick={handleDismissAllAnnouncements} className="text-destructive focus:text-destructive focus:bg-destructive/10">
                                <Trash2 className="mr-2 h-4 w-4" /> All Clear (Announcements)
                            </DropdownMenuItem>
                        )}
                    </>
                  ) : null}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {currentUser ? <UserNav /> : (
          <Button asChild variant="outline">
            <Link href="/login">Login</Link>
          </Button>
        )}
      </div>
      {currentUser && isCEO && (
        <CreateAnnouncementDialog 
          isOpen={isAnnouncementDialogOpen} 
          onClose={() => setIsAnnouncementDialogOpen(false)}
          ceoUser={currentUser}
        />
      )}
    </header>
  );
}
