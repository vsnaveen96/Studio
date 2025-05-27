
"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetClose, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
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
import type { UserNotification as AppUserNotification, User as AppUser } from "@/types"; 
import { CreateAnnouncementDialog } from "@/components/admin/CreateAnnouncementDialog";
import { AnnouncementViewDialog } from "@/components/notifications/AnnouncementViewDialog";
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

interface CeoNewUserRegNotificationFromServer { // Type for data from server
  name: string;
  email: string;
  timestamp: number;
  userId: string;
}

// Combined notification type for easier handling in the UI
interface CombinedNotification extends AppUserNotification {
  isCeoNewUserReg?: boolean; 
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
  
  const [ceoNewUserRegNotifications, setCeoNewUserRegNotifications] = useState<CombinedNotification[]>([]);
  const [userAnnouncements, setUserAnnouncements] = useState<CombinedNotification[]>([]);
  const [combinedNotifications, setCombinedNotifications] = useState<CombinedNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isCreateAnnouncementDialogOpen, setIsCreateAnnouncementDialogOpen] = useState(false);
  const [isViewAnnouncementDialogOpen, setIsViewAnnouncementDialogOpen] = useState(false);
  const [viewingAnnouncement, setViewingAnnouncement] = useState<CombinedNotification | null>(null);


  const isCEO = currentUser?.email === CEO_EMAIL;

  useEffect(() => {
    if (isCEO && currentUser) {
      const notificationsRef = dbRef(db, 'notifications/ceo_new_users');
      const listener = onValue(notificationsRef, (snapshot) => {
        const data = snapshot.val();
        const notificationsArray: CombinedNotification[] = data 
          ? Object.keys(data).map(key => {
              const serverData = data[key] as CeoNewUserRegNotificationFromServer;
              return {
                id: key, // This is the newUserId
                type: 'new_user_registration',
                title: "New User Registered",
                messageSnippet: `${serverData.name} (${serverData.email})`,
                timestamp: serverData.timestamp,
                isRead: false, // New user notifications are always considered "unread" for the badge
                newUserId: serverData.userId,
                newUserEmail: serverData.email,
                newUserName: serverData.name,
                isCeoNewUserReg: true,
              } as CombinedNotification;
            }).sort((a, b) => b.timestamp - a.timestamp)
          : [];
        setCeoNewUserRegNotifications(notificationsArray);
      });
      return () => off(notificationsRef, 'value', listener);
    } else {
      setCeoNewUserRegNotifications([]);
    }
  }, [isCEO, currentUser]);

  useEffect(() => {
    if (currentUser) {
      const userNotificationsRef = dbRef(db, `user_notifications/${currentUser.id}`);
      const listener = onValue(userNotificationsRef, (snapshot) => {
        const data = snapshot.val();
        const announcementsArray: CombinedNotification[] = data 
          ? Object.keys(data).map(key => ({
              id: key,
              ...(data[key] as Omit<AppUserNotification, 'id'>),
              isCeoNewUserReg: false, 
            } as CombinedNotification )).sort((a, b) => b.timestamp - a.timestamp)
          : [];
        setUserAnnouncements(announcementsArray);
      });
      return () => off(userNotificationsRef, 'value', listener);
    } else {
      setUserAnnouncements([]);
    }
  }, [currentUser]);

  useEffect(() => {
    let allNotifications: CombinedNotification[] = [];
    let currentUnreadCount = 0;

    if (isCEO) {
      allNotifications = [...allNotifications, ...ceoNewUserRegNotifications];
      currentUnreadCount += ceoNewUserRegNotifications.length; // All CEO new user notifications count as unread for badge
    }

    allNotifications = [...allNotifications, ...userAnnouncements];
    userAnnouncements.forEach(a => {
      if (!a.isRead) {
        currentUnreadCount++;
      }
    });

    allNotifications.sort((a, b) => b.timestamp - a.timestamp);
    setCombinedNotifications(allNotifications);
    setUnreadCount(currentUnreadCount);

  }, [ceoNewUserRegNotifications, userAnnouncements, isCEO]);


  const handleDismissCeoNewUserReg = async (notificationId: string) => { // notificationId is newUserId here
    try {
      await dismissCeoNewUserRegistrationNotification(notificationId); 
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
  
  const handleMarkAnnouncementRead = async (notification: CombinedNotification) => {
    if (!currentUser || notification.isRead || notification.isCeoNewUserReg) return;
    try {
      await markUserNotificationAsRead(currentUser.id, notification.id);
      // UI will update via listener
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

  const handleViewAnnouncement = (notification: CombinedNotification) => {
    if (notification.type === 'announcement') {
      if (!notification.isRead && currentUser) {
        handleMarkAnnouncementRead(notification);
      }
      setViewingAnnouncement(notification);
      setIsViewAnnouncementDialogOpen(true);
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
    <>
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
        <SheetContent side="left" className="md:hidden p-0"> 
          <SheetHeader className="p-4 border-b">
             <SheetTitle>
                <AppLogo />
             </SheetTitle>
          </SheetHeader>
          <nav className="grid gap-6 text-lg font-medium p-4"> 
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
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setIsCreateAnnouncementDialogOpen(true)}>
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
                      key={notification.id} 
                      className={cn(
                        "flex justify-between items-start pr-2 cursor-pointer focus:bg-accent/50 data-[highlighted]:bg-accent/50",
                        !notification.isRead && !notification.isCeoNewUserReg && "bg-primary/5 font-medium" // Highlight unread announcements
                      )}
                      onSelect={(e) => {
                        e.preventDefault(); // Prevent closing on item click
                        if (notification.type === 'announcement') {
                          handleViewAnnouncement(notification);
                        }
                      }}
                    >
                      <div className="flex-grow mr-2">
                        <p className="text-sm font-medium flex items-center">
                           {notification.type === 'announcement' && <Megaphone className="h-4 w-4 mr-1.5 text-primary" />}
                           {notification.type === 'new_user_registration' && <Users className="h-4 w-4 mr-1.5 text-green-600" />}
                          {notification.title}
                        </p>
                        <p className={cn(
                            "text-xs text-muted-foreground whitespace-normal line-clamp-2",  // Allow wrap, limit to 2 lines
                            !notification.isRead && !notification.isCeoNewUserReg && "text-foreground/80"
                          )}>
                          {notification.messageSnippet}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(notification.timestamp).toLocaleDateString()} {new Date(notification.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <div className="flex flex-col items-end space-y-1 shrink-0">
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
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-green-600" onClick={(e) => {e.stopPropagation(); handleMarkAnnouncementRead(notification)}}>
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
                  <DropdownMenuSeparator />
                  <div className="p-1">
                    {isCEO && ceoNewUserRegNotifications.length > 0 && (
                        <DropdownMenuItem onClick={handleDismissAllCeoNewUserReg} className="text-destructive focus:text-destructive focus:bg-destructive/10 justify-center text-xs">
                            Clear All New User Alerts
                        </DropdownMenuItem>
                    )}
                    {userAnnouncements.length > 0 && (
                        <DropdownMenuItem onClick={handleDismissAllAnnouncements} className="text-destructive focus:text-destructive focus:bg-destructive/10 justify-center text-xs mt-1">
                            Clear All Announcements
                        </DropdownMenuItem>
                    )}
                  </div>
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
    </header>
    {currentUser && isCEO && (
      <CreateAnnouncementDialog 
        isOpen={isCreateAnnouncementDialogOpen} 
        onClose={() => setIsCreateAnnouncementDialogOpen(false)}
        ceoUser={currentUser}
      />
    )}
    {viewingAnnouncement && (
      <AnnouncementViewDialog
        isOpen={isViewAnnouncementDialogOpen}
        onClose={() => {
          setIsViewAnnouncementDialogOpen(false);
          setViewingAnnouncement(null);
        }}
        announcement={viewingAnnouncement}
      />
    )}
    </>
  );
}
