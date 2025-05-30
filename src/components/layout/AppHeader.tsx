
"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetClose, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"; 
import { Menu, LogOut, UserCircle, Settings, ListChecks, FolderKanban, Users, Bell, Trash2, Megaphone, MailWarning, CheckCircle2, Clock, Briefcase as CrmIcon, Edit2 } from "lucide-react";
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
import React, { useEffect, useState, useRef } from "react";
import type { UserNotification as AppUserNotification, User as AppUser, EnrichedTask, Project, Task } from "@/types";
import { CreateAnnouncementDialog } from "@/components/admin/CreateAnnouncementDialog";
import { NotificationViewDialog } from "@/components/notifications/NotificationViewDialog";
import {
  dismissUserNotification,
  markUserNotificationAsRead,
  dismissAllUserNotifications,
  dismissCeoNewUserRegistrationNotification,
  dismissAllCeoNewUserRegistrationNotifications,
  sendUserNotification, 
  getTasksByUserId,     
  getAllProjects,  
  recordLogout,     
} from "@/lib/mock-data";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { isPast, parseISO, startOfDay, isSameDay, addDays } from "date-fns"; 

const CEO_EMAIL = "ceo@saraswate.com";

const baseNavItems = [
  { href: "/my-tasks", label: "My Tasks", icon: ListChecks },
  { href: "/groups", label: "Groups & Projects", icon: FolderKanban },
];

const crmNavItem = { href: "/crm", label: "CRM", icon: CrmIcon };
const adminSettingsNavItem = { href: "/admin/settings", label: "Site Settings", icon: Settings };
const userManagementNavItem = { href: "/admin/user-management", label: "User Management", icon: Users };


interface CeoNewUserRegNotificationFromServer {
  name: string;
  email: string;
  timestamp: number;
  userId: string;
  newUserId?: string;
  newUserEmail?: string;
  newUserName?: string;
}

function UserNav() {
  const { currentUser } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const handleLogoutClick = async () => {
    if (currentUser) {
      await recordLogout(currentUser.id); 
    }
    try {
      await signOut(auth);
      router.push("/login");
      toast({ title: "Logged Out", description: "You have been successfully logged out." });
    } catch (error) {
      toast({ title: "Logout Failed", description: "Could not log out. Please try again.", variant: "destructive" });
    }
  };

  if (!currentUser) return null;

  const canAccessCrm = currentUser.roles?.includes('CRM Manager') || currentUser.email === CEO_EMAIL;
  const isCEO = currentUser.email === CEO_EMAIL;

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
         {isCEO && (
           <DropdownMenuItem asChild>
            <Link href={userManagementNavItem.href}>
                <userManagementNavItem.icon className="mr-2 h-4 w-4" />
                <span>{userManagementNavItem.label}</span>
            </Link>
           </DropdownMenuItem>
         )}
         {isCEO && ( 
           <DropdownMenuItem asChild>
            <Link href={adminSettingsNavItem.href}>
                <adminSettingsNavItem.icon className="mr-2 h-4 w-4" />
                <span>{adminSettingsNavItem.label}</span>
            </Link>
           </DropdownMenuItem>
         )}
         {canAccessCrm && (
            <DropdownMenuItem asChild>
              <Link href={crmNavItem.href}>
                <crmNavItem.icon className="mr-2 h-4 w-4" />
                <span>{crmNavItem.label}</span>
              </Link>
            </DropdownMenuItem>
         )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogoutClick}>
          <LogOut className="mr-2 h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppHeader() {
  const { currentUser } = useAuth();
  const { settings: siteSettings, loadingSettings } = useSiteSettings();
  const pathname = usePathname();
  const { toast } = useToast();
  const router = useRouter();

  const [ceoNewUserRegNotifications, setCeoNewUserRegNotifications] = useState<AppUserNotification[]>([]);
  const [userSpecificNotifications, setUserSpecificNotifications] = useState<AppUserNotification[]>([]);
  const [combinedNotifications, setCombinedNotifications] = useState<AppUserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isCreateAnnouncementDialogOpen, setIsCreateAnnouncementDialogOpen] = useState(false);
  const [isViewNotificationDialogOpen, setIsViewNotificationDialogOpen] = useState(false);
  const [viewingNotification, setViewingNotification] = useState<AppUserNotification | null>(null);
  
  const prevUnreadCountRef = useRef(0);

  const [userTasksForOverdueCheck, setUserTasksForOverdueCheck] = useState<Task[]>([]);
  const [allProjectsForOverdueCheck, setAllProjectsForOverdueCheck] = useState<Project[]>([]);
  const [isLoadingOverdueData, setIsLoadingOverdueData] = useState(false);


  const isCEO = currentUser?.email === CEO_EMAIL;
  

  useEffect(() => {
    if (isCEO && currentUser) {
      const notificationsRef = dbRef(db, 'notifications/ceo_new_users');
      const listener = onValue(notificationsRef, (snapshot) => {
        const data = snapshot.val();
        const notificationsArray: AppUserNotification[] = data
          ? Object.keys(data).map(key => {
              const serverData = data[key] as CeoNewUserRegNotificationFromServer;
              return {
                id: key, 
                type: 'new_user_registration',
                title: "New User Registered",
                messageSnippet: `${serverData.newUserName || serverData.name || 'Unknown User'} (${serverData.newUserEmail || serverData.email || 'No email'}) has registered.`,
                timestamp: serverData.timestamp,
                isRead: false, // For CEO new user reg, 'isRead' might not be stored in DB, so default to false for display
                newUserId: serverData.newUserId || serverData.userId, // Prefer newUserId if available
                newUserEmail: serverData.newUserEmail || serverData.email,
                newUserName: serverData.newUserName || serverData.name,
              } as AppUserNotification;
            }).sort((a, b) => b.timestamp - a.timestamp)
          : [];
        setCeoNewUserRegNotifications(notificationsArray);
      });
      return () => off(notificationsRef, 'value', listener);
    } else {
      setCeoNewUserRegNotifications([]); // Clear if not CEO or no currentUser
    }
  }, [isCEO, currentUser]);

  useEffect(() => {
    if (currentUser) {
      const userNotificationsRef = dbRef(db, `user_notifications/${currentUser.id}`);
      const listener = onValue(userNotificationsRef, (snapshot) => {
        const data = snapshot.val();
        const notificationsArray: AppUserNotification[] = data
          ? Object.keys(data).map(key => ({
              id: key,
              ...(data[key] as Omit<AppUserNotification, 'id'>),
            } as AppUserNotification )).sort((a, b) => b.timestamp - a.timestamp)
          : [];
        setUserSpecificNotifications(notificationsArray);
      });
      return () => off(userNotificationsRef, 'value', listener);
    } else {
      setUserSpecificNotifications([]); // Clear if no currentUser
    }
  }, [currentUser]);

  useEffect(() => {
    let allNotifications: AppUserNotification[] = [];
    let currentTotalUnread = 0;

    if (isCEO) {
      allNotifications = [...allNotifications, ...ceoNewUserRegNotifications];
      currentTotalUnread += ceoNewUserRegNotifications.length; // All new user reg notifications are considered unread for the badge
    }

    allNotifications = [...allNotifications, ...userSpecificNotifications];
    userSpecificNotifications.forEach(a => {
      if (!a.isRead) {
        currentTotalUnread++;
      }
    });

    allNotifications.sort((a, b) => b.timestamp - a.timestamp);
    setCombinedNotifications(allNotifications);
    
    // Limit badge display to 99
    const newBadgeUnreadCount = currentTotalUnread > 99 ? 99 : currentTotalUnread;

    // Play sound only if new unread notifications have arrived
    if (newBadgeUnreadCount > prevUnreadCountRef.current && siteSettings?.globalNotificationToneDataUri && !loadingSettings) {
      try {
        const audio = new Audio(siteSettings.globalNotificationToneDataUri);
        audio.play().catch(e => console.warn("Failed to play notification tone:", e));
      } catch (e) {
        console.warn("Error creating Audio object for notification tone:", e);
      }
    }
    
    setUnreadCount(newBadgeUnreadCount);
    prevUnreadCountRef.current = newBadgeUnreadCount; // Update previous count

  }, [ceoNewUserRegNotifications, userSpecificNotifications, isCEO, siteSettings, loadingSettings]);

  // Overdue task notification logic
  useEffect(() => {
    if (!currentUser || loadingSettings || siteSettings === null) return;

    // Check if current user should receive task_overdue notifications based on settings
    const taskOverdueSetting = siteSettings.notificationSettings?.find(s => s.type === 'task_overdue');
    const canReceiveOverdue = taskOverdueSetting?.allowedRoles.some(role => currentUser.roles?.includes(role));
    
    if (!canReceiveOverdue) {
      return;
    }

    const todayString = new Date().toDateString();
    const overdueCheckKey = `overdueCheckPerformed_${currentUser.id}_${todayString}`;

    if (sessionStorage.getItem(overdueCheckKey)) {
      // console.log("Overdue check already performed today for user:", currentUser.id);
      return;
    }
    
    setIsLoadingOverdueData(true);
    Promise.all([getTasksByUserId(currentUser.id), getAllProjects()])
      .then(([tasks, projects]) => {
        setUserTasksForOverdueCheck(tasks); // Not strictly needed if processing here directly
        setAllProjectsForOverdueCheck(projects); // Not strictly needed if processing here directly

        const today = startOfDay(new Date());

        tasks.forEach(task => {
          const projectForTask = projects.find(p => p.id === task.projectId);
          if (!projectForTask || !projectForTask.columns) return;

          const completedColumn = projectForTask.columns.find(col => col.name.toLowerCase() === 'completed');
          const completedColumnId = completedColumn ? completedColumn.id : null;

          if (task.dueDate && task.columnId !== completedColumnId) {
            try {
              const taskDueDate = startOfDay(parseISO(task.dueDate));
              if (isPast(taskDueDate) && !isSameDay(taskDueDate, today)) { // Task is overdue and not due today
                // Send notification only if this specific overdue task notification hasn't been sent today
                const overdueTaskNotifKey = `overdueNotifSent_${task.id}_${todayString}`;
                if (!sessionStorage.getItem(overdueTaskNotifKey)) {
                  sendUserNotification(currentUser.id, {
                    type: 'task_overdue',
                    title: "Task Overdue",
                    messageSnippet: `Task '${task.title}' in project '${projectForTask.name || 'Unknown Project'}' was due on ${new Date(task.dueDate!).toLocaleDateString()}.`,
                    entityId: task.id,
                    entityName: task.title,
                    navigateTo: `/projects/${projectForTask.id}`,
                  }).catch(console.error);
                  sessionStorage.setItem(overdueTaskNotifKey, 'true');
                }
              }
            } catch (dateError) {
              console.warn(`Could not parse due date for task ${task.id} during global check: ${task.dueDate}`, dateError);
            }
          }
        });
        sessionStorage.setItem(overdueCheckKey, 'true'); // Mark general check as done for the day
      })
      .catch(error => {
        console.error("Error fetching data for overdue check:", error);
      })
      .finally(() => {
        setIsLoadingOverdueData(false);
      });

  }, [currentUser, siteSettings, loadingSettings, toast]);


  const handleDismissCeoNewUserReg = async (notificationIdOrUserId: string) => {
    if (!currentUser || !isCEO) return;
    try {
      // For new_user_registration, notificationId is often the newUserId itself
      await dismissCeoNewUserRegistrationNotification(notificationIdOrUserId);
      toast({ title: "Notification Dismissed" });
    } catch (error) {
      toast({ title: "Error", description: "Could not dismiss notification.", variant: "destructive"});
    }
  };

  const handleDismissAllCeoNewUserReg = async () => {
     if (!currentUser || !isCEO) return;
     try {
      await dismissAllCeoNewUserRegistrationNotifications();
      toast({ title: "All Clear"});
    } catch (error) {
      toast({ title: "Error", description: "Could not clear notifications.", variant: "destructive"});
    }
  };

  const handleMarkUserNotificationRead = async (notification: AppUserNotification) => {
    if (!currentUser || notification.isRead || notification.type === 'new_user_registration') return;
    try {
      await markUserNotificationAsRead(currentUser.id, notification.id);
      // Toast not needed here as UI will update and unread count will change
    } catch (error) {
      toast({ title: "Error", description: "Could not mark as read.", variant: "destructive"});
    }
  };

  const handleDismissUserNotification = async (notificationId: string) => {
    if (!currentUser) return;
    try {
      await dismissUserNotification(currentUser.id, notificationId);
      toast({ title: "Notification Dismissed"});
    } catch (error) {
      toast({ title: "Error", description: "Could not dismiss notification.", variant: "destructive"});
    }
  };

  const handleDismissAllUserSpecificNotifications = async () => {
    if (!currentUser) return;
    try {
      // Filter out new_user_registration from combined to get only dismissable general notifications
      const generalNotificationsToDismiss = combinedNotifications.filter(n => n.type !== 'new_user_registration');
      if (generalNotificationsToDismiss.length > 0) {
        await dismissAllUserNotifications(currentUser.id); // This function should handle only user_notifications path
        toast({ title: "All General Notifications Cleared"});
      } else {
        toast({ title: "No General Notifications", description: "There are no general notifications to clear."});
      }
    } catch (error) {
      toast({ title: "Error", description: "Could not clear notifications.", variant: "destructive"});
    }
  };

  const handleViewNotification = (notification: AppUserNotification) => {
    // Mark general notifications as read when viewed
    if (notification.type !== 'new_user_registration') {
      if (!notification.isRead && currentUser ) {
        handleMarkUserNotificationRead(notification);
      }
    }
    setViewingNotification(notification);
    setIsViewNotificationDialogOpen(true);
  };

  // Action when the notification item itself is clicked
  const handleNotificationItemClick = (notification: AppUserNotification) => {
    handleViewNotification(notification); // Open the view dialog first

    // Then navigate if a path is provided and it's not a new_user_registration type (which has no direct nav target)
    if (notification.navigateTo && notification.navigateTo !== '#' && notification.type !== 'new_user_registration') {
      router.push(notification.navigateTo);
    }
  };

  const getNavItems = () => {
    let items = [...baseNavItems];
    const canAccessCrmForNav = currentUser && (currentUser.roles?.includes('CRM Manager') || currentUser.email === CEO_EMAIL);
    
    if (isCEO) {
        if (!items.some(item => item.href === userManagementNavItem.href)) {
            items.push(userManagementNavItem);
        }
        // Site Settings is only in dropdown for CEO, not main nav
    }
    if (canAccessCrmForNav) {
        if (!items.some(item => item.href === crmNavItem.href)) {
            items.push(crmNavItem);
        }
    }
    return items;
  };

  const navItems = getNavItems();

  const getNotificationIcon = (type: AppUserNotification['type']) => {
    switch (type) {
      case 'announcement':
        return <Megaphone className="h-4 w-4 mr-1.5 text-primary" />;
      case 'new_user_registration':
        return <Users className="h-4 w-4 mr-1.5 text-green-600" />; // Green for new user
      case 'project_assignment':
        return <MailWarning className="h-4 w-4 mr-1.5 text-blue-500" />;
      case 'task_assignment':
        return <Edit2 className="h-4 w-4 mr-1.5 text-purple-500" />;
      case 'task_update':
        return <ListChecks className="h-4 w-4 mr-1.5 text-orange-500" />;
      case 'task_overdue':
        return <ListChecks className="h-4 w-4 mr-1.5 text-red-500" />;
      case 'task_due_soon':
        return <Clock className="h-4 w-4 mr-1.5 text-yellow-500" />;
      default:
        return <Bell className="h-4 w-4 mr-1.5 text-muted-foreground" />;
    }
  };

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
      <div className="ml-auto flex flex-wrap items-center gap-2"> {/* Added flex-wrap */}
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
                      key={notification.id + (notification.type === 'new_user_registration' && notification.newUserId ? notification.newUserId : '')} // Ensure key uniqueness
                      className={cn(
                        "flex justify-between items-start pr-2 cursor-pointer focus:bg-accent/50 data-[highlighted]:bg-accent/50",
                        !notification.isRead && notification.type !== 'new_user_registration' && "bg-primary/5 font-medium"
                      )}
                      onSelect={(e) => {
                        e.preventDefault(); 
                        handleNotificationItemClick(notification);
                      }}
                    >
                      <div className="flex-grow mr-2">
                        <p className="text-sm font-medium flex items-center">
                           {getNotificationIcon(notification.type)}
                          {notification.title}
                        </p>
                        <p className={cn(
                            "text-xs text-muted-foreground whitespace-normal line-clamp-2",
                            !notification.isRead && notification.type !== 'new_user_registration' && "text-foreground/80"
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
                                  if (notification.type === 'new_user_registration' && notification.newUserId) {
                                    handleDismissCeoNewUserReg(notification.newUserId);
                                  } else {
                                    handleDismissUserNotification(notification.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent side="left"><p>Dismiss</p></TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        {notification.type !== 'new_user_registration' && !notification.isRead && (
                           <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-green-600" onClick={(e) => {e.stopPropagation(); handleMarkUserNotificationRead(notification)}}>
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
                  <div className="p-1 flex flex-col gap-1">
                    {isCEO && ceoNewUserRegNotifications.length > 0 && (
                        <DropdownMenuItem
                          onClick={handleDismissAllCeoNewUserReg}
                          className="text-destructive focus:text-destructive focus:bg-destructive/10 justify-center text-xs"
                        >
                           All Clear
                        </DropdownMenuItem>
                    )}
                    {userSpecificNotifications.length > 0 && (
                        <DropdownMenuItem
                          onClick={handleDismissAllUserSpecificNotifications}
                          className="text-destructive focus:text-destructive focus:bg-destructive/10 justify-center text-xs"
                        >
                            Clear All General Notifications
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
    {viewingNotification && (
      <NotificationViewDialog
        isOpen={isViewNotificationDialogOpen}
        onClose={() => {
          setIsViewNotificationDialogOpen(false);
          setViewingNotification(null);
        }}
        notification={viewingNotification}
      />
    )}
    </>
  );
}
