
"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetClose, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Menu, LogOut, UserCircle, Settings, LayoutDashboard, ListChecks, FolderKanban, Users, Bell, Trash2, Megaphone, MailWarning, CheckCircle2, Clock, Briefcase as CrmIcon, Edit2 } from "lucide-react";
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
  sendUserNotification, // Import sendUserNotification
  getTasksByUserId,     // Import for fetching tasks
  getAllProjects,       // Import for fetching projects
} from "@/lib/mock-data";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { isPast, parseISO, startOfDay, isSameDay } from "date-fns"; // Import date-fns functions

const CEO_EMAIL = "ceo@saraswate.com";

const baseNavItems = [
  { href: "/my-tasks", label: "My Tasks", icon: ListChecks },
  { href: "/groups", label: "Groups & Projects", icon: FolderKanban },
];

const crmNavItem = { href: "/crm", label: "CRM", icon: CrmIcon };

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

  const canAccessCrm = currentUser.email === CEO_EMAIL || currentUser.roles?.includes('CRM Manager');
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
            <Link href="/admin/user-management">
                <Users className="mr-2 h-4 w-4" />
                <span>User Management</span>
            </Link>
           </DropdownMenuItem>
         )}
         {isCEO && ( 
           <DropdownMenuItem asChild>
            <Link href="/admin/settings">
                <Settings className="mr-2 h-4 w-4" />
                <span>Site Settings</span>
            </Link>
           </DropdownMenuItem>
         )}
         {canAccessCrm && (
            <DropdownMenuItem asChild>
              <Link href="/crm">
                <CrmIcon className="mr-2 h-4 w-4" />
                <span>CRM</span>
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

  // State for overdue task notifications
  const [userTasksForOverdueCheck, setUserTasksForOverdueCheck] = useState<Task[]>([]);
  const [allProjectsForOverdueCheck, setAllProjectsForOverdueCheck] = useState<Project[]>([]);
  const [isLoadingOverdueData, setIsLoadingOverdueData] = useState(false);


  const isCEO = currentUser?.email === CEO_EMAIL;
  const canAccessCrm = currentUser?.email === CEO_EMAIL || currentUser?.roles?.includes('CRM Manager');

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
                messageSnippet: `${serverData.newUserName || serverData.name || 'Unknown User'} (${serverData.newUserEmail || serverData.email || 'No email'})`,
                timestamp: serverData.timestamp,
                isRead: false, 
                newUserId: serverData.newUserId || serverData.userId,
                newUserEmail: serverData.newUserEmail || serverData.email,
                newUserName: serverData.newUserName || serverData.name,
              } as AppUserNotification;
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
      setUserSpecificNotifications([]);
    }
  }, [currentUser]);

  useEffect(() => {
    let allNotifications: AppUserNotification[] = [];
    let currentTotalUnread = 0;

    if (isCEO) {
      allNotifications = [...allNotifications, ...ceoNewUserRegNotifications];
      currentTotalUnread += ceoNewUserRegNotifications.length; 
    }

    allNotifications = [...allNotifications, ...userSpecificNotifications];
    userSpecificNotifications.forEach(a => {
      if (!a.isRead) {
        currentTotalUnread++;
      }
    });

    allNotifications.sort((a, b) => b.timestamp - a.timestamp);
    setCombinedNotifications(allNotifications);
    
    const newBadgeUnreadCount = currentTotalUnread > 99 ? 99 : currentTotalUnread;

    if (newBadgeUnreadCount > prevUnreadCountRef.current && siteSettings?.globalNotificationToneDataUri) {
      try {
        const audio = new Audio(siteSettings.globalNotificationToneDataUri);
        audio.play().catch(e => console.warn("Failed to play notification tone:", e));
      } catch (e) {
        console.warn("Error creating Audio object for notification tone:", e);
      }
    }
    
    setUnreadCount(newBadgeUnreadCount);
    prevUnreadCountRef.current = newBadgeUnreadCount;

  }, [ceoNewUserRegNotifications, userSpecificNotifications, isCEO, siteSettings]);

  // Effect to fetch data for overdue task checks
  useEffect(() => {
    if (currentUser && (currentUser.roles?.includes('CEO') || currentUser.roles?.includes('CTO'))) {
      setIsLoadingOverdueData(true);
      Promise.all([
        getTasksByUserId(currentUser.id),
        getAllProjects()
      ]).then(([tasks, projects]) => {
        setUserTasksForOverdueCheck(tasks);
        setAllProjectsForOverdueCheck(projects);
      }).catch(error => {
        console.error("Error fetching data for overdue check:", error);
        toast({ title: "Error", description: "Could not load data for overdue task checks.", variant: "destructive"});
      }).finally(() => {
        setIsLoadingOverdueData(false);
      });
    } else {
      setUserTasksForOverdueCheck([]);
      setAllProjectsForOverdueCheck([]);
    }
  }, [currentUser, toast]);

  // Effect to check for overdue tasks
  useEffect(() => {
    if (!currentUser || loadingSettings || isLoadingOverdueData || (!userTasksForOverdueCheck.length && !allProjectsForOverdueCheck.length)) {
      return;
    }

    const canReceiveOverdue = currentUser.roles?.includes('CEO') || currentUser.roles?.includes('CTO');
    const canReceiveDueSoon = currentUser.roles?.includes('CTO');

    if (!canReceiveOverdue && !canReceiveDueSoon) {
        return;
    }

    const todayString = new Date().toDateString();
    const overdueCheckKey = `overdueCheckPerformed_${currentUser.id}_${todayString}`;

    if (sessionStorage.getItem(overdueCheckKey)) {
      // console.log("Overdue check already performed today for this session.");
      return;
    }

    // console.log("Performing overdue task check...");
    const today = startOfDay(new Date());

    userTasksForOverdueCheck.forEach(task => {
      const project = allProjectsForOverdueCheck.find(p => p.id === task.projectId);
      if (!project || !project.columns) return;

      const completedColumn = project.columns.find(col => col.name.toLowerCase() === 'completed');
      const completedColumnId = completedColumn ? completedColumn.id : null;

      if (task.dueDate && task.columnId !== completedColumnId) {
        try {
          const taskDueDate = startOfDay(parseISO(task.dueDate));

          // Overdue check
          if (canReceiveOverdue && isPast(taskDueDate) && !isSameDay(taskDueDate, today)) {
            sendUserNotification(currentUser.id, {
              type: 'task_overdue',
              title: "Task Overdue",
              messageSnippet: `Task '${task.title}' in project '${project.name || 'Unknown Project'}' was due on ${new Date(task.dueDate!).toLocaleDateString()}.`,
              entityId: task.id,
              entityName: task.title,
              navigateTo: `/projects/${project.id}`,
            }).catch(console.error);
          }
        } catch (dateError) {
          console.warn(`Could not parse due date for task ${task.id} during global check: ${task.dueDate}`, dateError);
        }
      }
    });

    sessionStorage.setItem(overdueCheckKey, 'true');
    // console.log("Overdue task check completed and marked for today's session.");

  }, [userTasksForOverdueCheck, allProjectsForOverdueCheck, currentUser, siteSettings, loadingSettings, isLoadingOverdueData, toast]);


  const handleDismissCeoNewUserReg = async (notificationIdOrUserId: string) => {
    if (!currentUser || !isCEO) return;
    try {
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
      await dismissAllUserNotifications(currentUser.id);
      toast({ title: "All General Notifications Cleared"});
    } catch (error) {
      toast({ title: "Error", description: "Could not clear notifications.", variant: "destructive"});
    }
  };

  const handleViewNotification = (notification: AppUserNotification) => {
    if (notification.type !== 'new_user_registration') {
      if (!notification.isRead && currentUser ) {
        handleMarkUserNotificationRead(notification);
      }
    }
    setViewingNotification(notification);
    setIsViewNotificationDialogOpen(true);
  };

  const handleNotificationItemClick = (notification: AppUserNotification) => {
    handleViewNotification(notification);

    if (notification.navigateTo && notification.navigateTo !== '#' && notification.type !== 'new_user_registration') {
      router.push(notification.navigateTo);
    }
  };

  const getNavItems = () => {
    let items = [...baseNavItems];
    if (isCEO) {
      if (!items.some(item => item.href === "/admin/user-management")) {
        items.push({ href: "/admin/user-management", label: "User Management", icon: Users });
      }
       if (!items.some(item => item.href === "/admin/settings")) { // Ensure settings link is added if CEO
        items.push({ href: "/admin/settings", label: "Site Settings", icon: Settings });
      }
    }
    if (canAccessCrm) {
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
        return <Users className="h-4 w-4 mr-1.5 text-green-600" />;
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
                      key={notification.id + (notification.type === 'new_user_registration' && notification.newUserId ? notification.newUserId : '')} 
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
