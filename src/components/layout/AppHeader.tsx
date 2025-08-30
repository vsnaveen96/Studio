

"use client";

import { Button } from "@/components/ui/button";
import { Menu, LogOut, UserCircle, Settings, ListChecks, FolderKanban, Users, Bell, Trash2, Megaphone, MailWarning, CheckCircle2, Clock, Briefcase as CrmIcon, Edit2, AtSign, ArrowUpRightSquare, LayoutDashboard, Mail, Receipt, IndianRupee, UserCheck, BarChartBig, TrendingUp, Search, X as CloseIcon, Building, Users2, Loader2, MessageSquare } from "lucide-react";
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
import { Input } from "@/components/ui/input";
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
import type { UserNotification as AppUserNotification, User as AppUser, EnrichedTask, Project, Task, UserRole, SearchResultItem, Lead, TaskComment, LeadComment } from "@/types";
import { CreateAnnouncementDialog } from "@/components/admin/CreateAnnouncementDialog";
import { NotificationViewDialog } from "@/components/notifications/NotificationViewDialog";
import { SearchResultsDialog } from "@/components/search/SearchResultsDialog";
import {
  dismissUserNotification,
  markUserNotificationAsRead,
  markAllUserNotificationsAsRead,
  dismissAllUserNotifications,
  dismissCeoNewUserRegistrationNotification,
  dismissAllCeoNewUserRegistrationNotifications,
  sendUserNotification,
  getTasksByUserId,
  getAllProjects, 
  getTasksByProjectId,
  getLeads,
  getTaskComments, // Added
  getLeadComments, // Added
  getUsers,
} from "@/lib/mock-data";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { isPast, parseISO, startOfDay, isSameDay, addDays } from "date-fns";
import { useIsMobile } from "@/hooks/use-mobile";

const CEO_EMAIL = "ceo@saraswate.com";

interface NavItemSpec {
  href: string;
  label: string;
  icon: React.ElementType;
  key: string;
  roles?: UserRole[];
  ceoOnly?: boolean;
  cgoOnly?: boolean;
  crmAccess?: boolean;
  external?: boolean;
}

const allHeaderItems: NavItemSpec[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, key: "dashboard", ceoOnly: true },
  { href: "/cgo/dashboard", label: "CGO Board", icon: UserCheck, key: "cgo-dashboard", cgoOnly: true },
  { href: "/my-tasks", label: "My Tasks", icon: ListChecks, key: "my-tasks" },
  { href: "/groups", label: "Groups & Projects", icon: FolderKanban, key: "groups" },
  { href: "/crm", label: "CRM", icon: CrmIcon, key: "crm", crmAccess: true },
  { href: "/admin/user-management", label: "Users", icon: Users, key: "user-management", ceoOnly: true },
  { href: "/invoices", label: "Invoices", icon: Receipt, key: "invoices", ceoOnly: true },
  { href: "/financials", label: "Financials", icon: IndianRupee, key: "financials", ceoOnly: true },
];

const headerOrder: string[] = ["dashboard", "cgo-dashboard", "my-tasks", "groups", "crm", "user-management", "invoices", "financials"];


function UserNav() {
  const { currentUser } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const handleLogoutClick = async () => {
    try {
      await signOut(auth);
      router.push("/login");
      toast({ title: "Logged Out", description: "You have been successfully logged out." });
    } catch (error) {
      toast({ title: "Logout Failed", description: "Could not log out. Please try again.", variant: "destructive" });
    }
  };

  if (!currentUser) return null;

  const canAccessCrm = currentUser.roles?.includes('CRM Manager' as UserRole) || currentUser.email === CEO_EMAIL;
  const isCEO = currentUser.email === CEO_EMAIL;
  const isCGO = currentUser.roles?.includes('CGO' as UserRole);

  const ceoDashboardLink = "/admin/dashboard";
  const cgoDashboardLink = "/cgo/dashboard";
  const userManagementLink = "/admin/user-management";
  const siteSettingsLink = "/admin/settings";
  const invoicesLink = "/invoices";
  const financialsLink = "/financials";
  const outlookUrl = "https://outlook.office.com/mail/";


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
        {isCEO && (
            <DropdownMenuItem asChild>
                <Link href={ceoDashboardLink}>
                    <LayoutDashboard className="mr-2 h-4 w-4" />
                    <span>CEO Dashboard</span>
                </Link>
            </DropdownMenuItem>
        )}
        {(isCGO || isCEO) && (
            <DropdownMenuItem asChild>
                <Link href={cgoDashboardLink}>
                    <UserCheck className="mr-2 h-4 w-4" />
                    <span>CGO Dashboard</span>
                </Link>
            </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserCircle className="mr-2 h-4 w-4" />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>
         {isCEO && (
           <DropdownMenuItem asChild>
            <Link href={userManagementLink}>
                <Users className="mr-2 h-4 w-4" />
                <span>Users</span>
            </Link>
           </DropdownMenuItem>
         )}
         {isCEO && (
            <DropdownMenuItem asChild>
              <Link href={invoicesLink}>
                <Receipt className="mr-2 h-4 w-4" />
                <span>Invoices</span>
              </Link>
            </DropdownMenuItem>
          )}
          {isCEO && (
            <DropdownMenuItem asChild>
              <Link href={financialsLink}>
                <IndianRupee className="mr-2 h-4 w-4" />
                <span>Financials</span>
              </Link>
            </DropdownMenuItem>
          )}
         {isCEO && (
           <DropdownMenuItem asChild>
            <Link href={siteSettingsLink}>
                <Settings className="mr-2 h-4 w-4" />
                <span>Settings</span>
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
         <DropdownMenuItem asChild>
            <a href={outlookUrl} target="_blank" rel="noopener noreferrer">
                <Mail className="mr-2 h-4 w-4" />
                <span>Outlook</span>
            </a>
        </DropdownMenuItem>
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
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const [ceoNewUserRegNotifications, setCeoNewUserRegNotifications] = useState<AppUserNotification[]>([]);
  const [userSpecificNotifications, setUserSpecificNotifications] = useState<AppUserNotification[]>([]);
  const [combinedNotifications, setCombinedNotifications] = useState<AppUserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isCreateAnnouncementDialogOpen, setIsCreateAnnouncementDialogOpen] = useState(false);
  const [isViewNotificationDialogOpen, setIsViewNotificationDialogOpen] = useState(false);
  const [viewingNotification, setViewingNotification] = useState<AppUserNotification | null>(null);
  const [isNotificationDropdownOpen, setIsNotificationDropdownOpen] = useState(false);

  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isSearchResultsOpen, setIsSearchResultsOpen] = useState(false);
  const [currentSearchResults, setCurrentSearchResults] = useState<SearchResultItem[]>([]);
  const [currentSearchQueryForDialog, setCurrentSearchQueryForDialog] = useState("");
  const [isLoadingSearch, setIsLoadingSearch] = useState(false);


  const prevUnreadCountRef = useRef(0);

  const isCEO = currentUser?.email === CEO_EMAIL;

  useEffect(() => {
    if (isSearchVisible && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchVisible]);

  useEffect(() => {
    if (isCEO && currentUser) {
      const notificationsRef = dbRef(db, 'notifications/ceo_new_users');
      const listener = onValue(notificationsRef, (snapshot) => {
        const data = snapshot.val();
        const notificationsArray: AppUserNotification[] = data
          ? Object.keys(data).map(key => {
              const serverData = data[key] as any;
              return {
                id: key,
                type: 'new_user_registration',
                title: "New User Registered",
                messageSnippet: `${serverData.newUserName || serverData.name || 'Unknown User'} (${serverData.newUserEmail || serverData.email || 'No email'}) has registered.`,
                timestamp: serverData.timestamp,
                isRead: false,
                newUserId: serverData.newUserId || serverData.userId,
                newUserEmail: serverData.newUserEmail || serverData.email,
                newUserName: serverData.newUserName || serverData.name,
                navigateTo: `/admin/user-management`,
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

    if (newBadgeUnreadCount > prevUnreadCountRef.current && siteSettings?.globalNotificationToneDataUri && !loadingSettings) {
      try {
        const audio = new Audio(siteSettings.globalNotificationToneDataUri);
        audio.play().catch(e => console.warn("Failed to play notification tone:", e));
      } catch (e) {
        console.warn("Error creating Audio object for notification tone:", e);
      }
    }

    setUnreadCount(newBadgeUnreadCount);
    prevUnreadCountRef.current = newBadgeUnreadCount;

  }, [ceoNewUserRegNotifications, userSpecificNotifications, isCEO, siteSettings, loadingSettings]);

   useEffect(() => {
    if (!currentUser || loadingSettings || siteSettings === null) return;
    
    const todayString = new Date().toDateString();
    const overdueCheckKey = `overdueCheckPerformed_${currentUser.id}_${todayString}`;

    if (sessionStorage.getItem(overdueCheckKey)) {
      return;
    }

    Promise.all([getTasksByUserId(currentUser.id), getAllProjects()])
      .then(([tasks, projects]) => {
        const today = startOfDay(new Date());
        
        tasks.forEach(task => {
          const projectForTask = projects.find(p => p.id === task.projectId);
          if (!projectForTask || !projectForTask.columns) return;

          const completedColumn = projectForTask.columns.find(col => col.name.toLowerCase() === 'completed');
          const completedColumnId = completedColumn ? completedColumn.id : null;

          if (task.dueDate && task.columnId !== completedColumnId) {
            try {
              const taskDueDate = startOfDay(parseISO(task.dueDate));
              if (isPast(taskDueDate) && !isSameDay(taskDueDate, today)) {
                const overdueTaskNotifKey = `overdueNotifSent_${task.id}_${todayString}`;
                if (!sessionStorage.getItem(overdueTaskNotifKey)) {
                  // The sendUserNotification function will now handle all permission checks internally.
                  sendUserNotification(currentUser.id, {
                    type: 'task_overdue',
                    title: "Task Overdue",
                    messageSnippet: `Task '${task.title}' in project '${projectForTask.name || 'Unknown Project'}' was due on ${new Date(task.dueDate!).toLocaleDateString()}.`,
                    entityId: task.id,
                    entityName: task.title,
                    navigateTo: `/projects/${projectForTask.id}${task.phaseId ? '/phases/' + task.phaseId : ''}`,
                  }).catch(console.error);
                  sessionStorage.setItem(overdueTaskNotifKey, 'true');
                }
              }

              const twoDaysFromNow = startOfDay(addDays(today, 2));
              if (isSameDay(taskDueDate, twoDaysFromNow)) {
                const dueSoonTaskNotifKey = `dueSoonNotifSent_${task.id}_${todayString}`;
                 if (!sessionStorage.getItem(dueSoonTaskNotifKey)) {
                   // The sendUserNotification function will now handle all permission checks internally.
                   sendUserNotification(currentUser.id, {
                      type: 'task_due_soon',
                      title: "Task Due Soon",
                      messageSnippet: `Task '${task.title}' in project '${projectForTask.name || 'Unknown Project'}' is due in 2 days (${new Date(task.dueDate!).toLocaleDateString()}).`,
                      entityId: task.id,
                      entityName: task.title,
                      navigateTo: `/projects/${projectForTask.id}${task.phaseId ? '/phases/' + task.phaseId : ''}`,
                    }).catch(console.error);
                   sessionStorage.setItem(dueSoonTaskNotifKey, 'true');
                 }
              }

            } catch(dateError) {
              console.warn(`Could not parse due date for task ${task.id} during global check: ${task.dueDate}`, dateError);
            }
          }
        });
        sessionStorage.setItem(overdueCheckKey, 'true');
      })
      .catch(error => {
        console.error("Error fetching data for overdue check:", error);
      });
  }, [currentUser, siteSettings, loadingSettings]);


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
  
  const handleMarkAllAsRead = async () => {
    if (!currentUser) return;
    try {
      await markAllUserNotificationsAsRead(currentUser.id);
      toast({ title: "All Marked as Read" });
    } catch (error) {
      toast({ title: "Error", description: "Could not mark all as read.", variant: "destructive" });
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
      const generalNotificationsToDismiss = combinedNotifications.filter(n => n.type !== 'new_user_registration');
      if (generalNotificationsToDismiss.length > 0) {
        await dismissAllUserNotifications(currentUser.id);
        toast({ title: "All General Notifications Cleared"});
      } else {
        toast({ title: "No General Notifications", description: "There are no general notifications to clear."});
      }
    } catch (error) {
      toast({ title: "Error", description: "Could not clear notifications.", variant: "destructive"});
    }
  };

  const handleViewNotification = (notification: AppUserNotification) => {
    if (notification.type !== 'new_user_registration') {
      if (!notification.isRead && currentUser ) {
        handleMarkUserNotificationAsRead(notification);
      }
    }
    setViewingNotification(notification);
    setIsViewNotificationDialogOpen(true);
  };

  const handleNotificationItemClick = (notification: AppUserNotification) => {
    if (notification.navigateTo && notification.navigateTo !== '#') {
        router.push(notification.navigateTo);
        setIsNotificationDropdownOpen(false);
    }
    handleViewNotification(notification);
  };

  const getNavItemsForHeader = () => {
    if (!currentUser) return [];

    const visibleItems: NavItemSpec[] = [];
    const isUserCEO = currentUser.email === CEO_EMAIL;
    const isUserCGO = currentUser.roles?.includes('CGO' as UserRole);
    const canUserAccessCrm = currentUser.roles?.includes('CRM Manager' as UserRole) || isUserCEO;

    for (const item of allHeaderItems) {
        if (item.ceoOnly) {
            if (isUserCEO) visibleItems.push(item);
        } else if (item.cgoOnly) {
            if (isUserCGO) visibleItems.push(item);
        } else if (item.crmAccess) {
            if (canUserAccessCrm) visibleItems.push(item);
        } else if (item.external) {
            visibleItems.push(item);
        }
         else {
            visibleItems.push(item);
        }
    }
    visibleItems.sort((a, b) => headerOrder.indexOf(a.key) - headerOrder.indexOf(b.key));
    return visibleItems;
  };


  const navItemsForHeader = getNavItemsForHeader();

  const getNotificationIcon = (type: AppUserNotification['type']) => {
    switch (type) {
      case 'announcement':
        return <Megaphone className="h-4 w-4 mr-1.5 text-primary" />;
      case 'new_user_registration':
        return <Users2 className="h-4 w-4 mr-1.5 text-green-600" />;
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
      case 'task_comment_mention':
      case 'lead_comment_mention':
        return <AtSign className="h-4 w-4 mr-1.5 text-teal-500" />;
      default:
        return <Bell className="h-4 w-4 mr-1.5 text-muted-foreground" />;
    }
  };

  const handleSearchIconClick = () => {
    setIsSearchVisible(true);
  };

  const handleCloseSearchInput = () => {
    setIsSearchVisible(false);
    setSearchQuery("");
  };

  const handleSearchSubmit = async () => {
    if (!searchQuery.trim()) {
      toast({ title: "Empty Search", description: "Please enter a search term.", variant: "default" });
      return;
    }

    setIsLoadingSearch(true);
    setCurrentSearchQueryForDialog(searchQuery);
    let allFoundResults: SearchResultItem[] = [];

    try {
      const queryLower = searchQuery.toLowerCase();

      // 1. Search Users
      const users = await getUsers();
      const userResults: SearchResultItem[] = users
        .filter(user =>
          user.name?.toLowerCase().includes(queryLower) ||
          user.email?.toLowerCase().includes(queryLower)
        )
        .map(user => ({
          id: user.id,
          type: 'user',
          title: user.name || "Unnamed User",
          description: user.email,
          href: `/admin/user-management`,
          icon: Users,
        }));
      allFoundResults = [...allFoundResults, ...userResults];

      // 2. Search Projects
      const allProjectsData = await getAllProjects();
      const projectResults: SearchResultItem[] = allProjectsData
        .filter(project =>
          project.name?.toLowerCase().includes(queryLower) ||
          project.description?.toLowerCase().includes(queryLower)
        )
        .map(project => ({
          id: project.id,
          type: 'project',
          title: project.name,
          description: project.description,
          href: `/projects/${project.id}`,
          icon: FolderKanban,
        }));
      allFoundResults = [...allFoundResults, ...projectResults];
      
      // 3. Search Tasks (and prepare data for task comments)
      let allTasks: EnrichedTask[] = [];
      const taskFetchPromises = allProjectsData.map(async (p) => {
        const projectTasks = await getTasksByProjectId(p.id);
        return projectTasks.map(task => ({
            ...task,
            projectName: p.name,
            projectColumns: p.columns,
            phaseName: task.phaseId ? p.phases?.find(phase => phase.id === task.phaseId)?.name : undefined,
        }));
      });
      const tasksByProjectArrays = await Promise.all(taskFetchPromises);
      tasksByProjectArrays.forEach(projectEnrichedTasks => allTasks.push(...projectEnrichedTasks));
      
      const taskResults: SearchResultItem[] = allTasks
        .filter(task =>
            task.title?.toLowerCase().includes(queryLower) ||
            task.description?.toLowerCase().includes(queryLower)
        )
        .map(task => ({
          id: task.id,
          type: 'task',
          title: task.title,
          description: task.description,
          href: `/projects/${task.projectId}${task.phaseId ? `/phases/${task.phaseId}` : ''}`,
          icon: ListChecks,
          project: {id: task.projectId, name: task.projectName || 'Unknown Project'},
          phase: task.phaseId && task.phaseName ? {id: task.phaseId, name: task.phaseName} : undefined,
        }));
      allFoundResults = [...allFoundResults, ...taskResults];

      // 4. Search Leads (and prepare data for lead comments)
      const allLeadsData = await getLeads();
      const leadResults: SearchResultItem[] = allLeadsData
        .filter(lead =>
          lead.clientName?.toLowerCase().includes(queryLower) ||
          lead.companyName?.toLowerCase().includes(queryLower) ||
          lead.email?.toLowerCase().includes(queryLower) ||
          lead.notes?.toLowerCase().includes(queryLower)
        )
        .map(lead => ({
          id: lead.id,
          type: 'lead',
          title: lead.clientName,
          description: lead.companyName || lead.email,
          href: `/crm`,
          icon: CrmIcon,
        }));
      allFoundResults = [...allFoundResults, ...leadResults];

      // 5. Search Task Comments
      const taskCommentPromises = allTasks.map(async (task) => {
        const comments = await getTaskComments(task.id);
        return comments
          .filter(comment => comment.text.toLowerCase().includes(queryLower))
          .map(comment => ({
            id: comment.id,
            type: 'comment' as 'comment',
            title: `Comment on: ${task.title}`,
            description: `By ${comment.userName}: ${comment.text.substring(0, 100)}${comment.text.length > 100 ? '...' : ''}`,
            href: `/projects/${task.projectId}${task.phaseId ? `/phases/${task.phaseId}` : ''}?openCommentsForTask=${task.id}`,
            icon: MessageSquare,
            parentEntity: {
              type: 'task' as 'task',
              name: task.title,
              project: task.projectName,
              phase: task.phaseName,
            },
            commenterName: comment.userName,
          } as SearchResultItem));
      });
      const taskCommentsResultsNested = await Promise.all(taskCommentPromises);
      const taskCommentsResults = taskCommentsResultsNested.flat();
      allFoundResults = [...allFoundResults, ...taskCommentsResults];

      // 6. Search Lead Comments
      const leadCommentPromises = allLeadsData.map(async (lead) => {
        const comments = await getLeadComments(lead.id);
        return comments
          .filter(comment => comment.text.toLowerCase().includes(queryLower))
          .map(comment => ({
            id: comment.id,
            type: 'comment' as 'comment',
            title: `Follow-up for: ${lead.clientName}`,
            description: `By ${comment.userName}: ${comment.text.substring(0, 100)}${comment.text.length > 100 ? '...' : ''}`,
            href: `/crm?openCommentsForLead=${lead.id}`,
            icon: MessageSquare,
            parentEntity: {
              type: 'lead' as 'lead',
              name: lead.clientName,
            },
            commenterName: comment.userName,
          } as SearchResultItem));
      });
      const leadCommentsResultsNested = await Promise.all(leadCommentPromises);
      const leadCommentsResults = leadCommentsResultsNested.flat();
      allFoundResults = [...allFoundResults, ...leadCommentsResults];
      
      setCurrentSearchResults(allFoundResults);
      
    } catch (error) {
      console.error("[AppHeader] Error during global search:", error);
      toast({ title: "Search Error", description: "Could not perform search.", variant: "destructive"});
      setCurrentSearchResults([]);
    } finally {
      setIsLoadingSearch(false);
      if (searchQuery.trim()) { 
        setIsSearchResultsOpen(true);
      }
      handleCloseSearchInput(); 
    }
  };


  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      handleSearchSubmit();
    } else if (event.key === 'Escape') {
      handleCloseSearchInput();
    }
  };

  return (
    <>
    <header className="sticky top-0 z-50 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6 shadow-sm">
      <nav className="hidden flex-col gap-6 font-medium md:flex md:flex-row md:items-center md:gap-4 lg:gap-5">
        <AppLogo />
        {currentUser && navItemsForHeader.map(item => {
          const isActive = pathname === item.href || (item.key !== 'dashboard' && item.key !== 'my-tasks' && item.key !== 'cgo-dashboard' && pathname.startsWith(item.href));
          const commonClassNames = cn(
              "transition-colors hover:text-foreground pb-0.5",
              isActive ? "text-foreground font-semibold border-b-2 border-primary" : "text-muted-foreground",
              "md:text-xs lg:text-sm"
          );

          if (item.external) {
            return (
              <a
                key={item.key}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className={commonClassNames}
              >
                {item.label}
              </a>
            );
          }
          return (
            <Link
              key={item.key}
              href={item.href}
              className={commonClassNames}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="md:hidden">
         <AppLogo />
      </div>

      <div className={cn(
          "ml-auto flex items-center gap-1 md:gap-2",
          isSearchVisible && isMobile && "w-full" 
        )}
      >
        {isCEO && currentUser && (
          <>
             {(!isSearchVisible || !isMobile) && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-9 w-9" onClick={handleSearchIconClick}>
                      <Search className="h-5 w-5" />
                      <span className="sr-only">Global Search</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Global Search</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            {isSearchVisible && (
              <div
                className={cn(
                  "flex items-center gap-1 p-1 border rounded-md bg-background shadow-sm animate-in fade-in-0 slide-in-from-right-5 duration-300",
                  isMobile && isSearchVisible ? "flex-grow w-full" : "max-w-[200px] xs:max-w-[220px] sm:w-auto sm:max-w-[250px] md:max-w-[300px]"
                )}
                data-search-area
              >
                <Input
                  ref={searchInputRef}
                  type="search"
                  placeholder="Search users, projects..."
                  className="h-8 border-0 focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none flex-grow text-sm"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  onBlur={(e) => { if(!searchQuery.trim() && !e.relatedTarget?.closest('[data-search-area]')) handleCloseSearchInput(); }}
                  disabled={isLoadingSearch}
                />
                <Button variant="ghost" size="icon" className="h-7 w-7 text-primary" onClick={handleSearchSubmit} data-search-area disabled={isLoadingSearch}>
                  {isLoadingSearch ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={handleCloseSearchInput} data-search-area disabled={isLoadingSearch}>
                  <CloseIcon className="h-4 w-4" />
                </Button>
              </div>
            )}
          </>
        )}


        {isCEO && currentUser && (!isSearchVisible || !isMobile) && (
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


        {currentUser && (!isSearchVisible || !isMobile) && (
          <DropdownMenu open={isNotificationDropdownOpen} onOpenChange={setIsNotificationDropdownOpen}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-9 w-9">
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <Badge variant="default" className="absolute -top-1 -right-1 h-4 w-4 min-w-min p-0 flex items-center justify-center text-xs rounded-full text-primary-foreground">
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
                      <div className="flex-grow mr-1">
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
                      <div className="flex items-center space-x-0 shrink-0">
                        {notification.navigateTo && notification.navigateTo !== '#' && (
                           <TooltipProvider>
                             <Tooltip>
                               <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-muted-foreground hover:text-primary"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      router.push(notification.navigateTo!);
                                      if (notification.type !== 'new_user_registration' && !notification.isRead && currentUser) {
                                        handleMarkUserNotificationRead(notification);
                                      }
                                      setIsNotificationDropdownOpen(false);
                                    }}
                                  >
                                    <ArrowUpRightSquare className="h-3.5 w-3.5" />
                                  </Button>
                               </TooltipTrigger>
                               <TooltipContent side="left"><p>Go to item</p></TooltipContent>
                             </Tooltip>
                           </TooltipProvider>
                        )}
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
                      </div>
                    </DropdownMenuItem>
                  ))}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <div className="p-1 flex flex-col gap-1">
                    {userSpecificNotifications.some(n => !n.isRead) && (
                       <DropdownMenuItem
                          onClick={handleMarkAllAsRead}
                          className="focus:bg-accent/80 justify-center text-xs"
                        >
                           <CheckCircle2 className="mr-2 h-4 w-4" /> Mark all as read
                        </DropdownMenuItem>
                    )}
                    {isCEO && ceoNewUserRegNotifications.length > 0 && (
                        <DropdownMenuItem
                          onClick={handleDismissAllCeoNewUserReg}
                          className="text-destructive focus:text-destructive focus:bg-destructive/10 justify-center text-xs"
                        >
                           Clear All New User Alerts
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
    {isCEO && currentUser && (
        <SearchResultsDialog
            isOpen={isSearchResultsOpen}
            onClose={() => setIsSearchResultsOpen(false)}
            searchQuery={currentSearchQueryForDialog}
            results={currentSearchResults}
        />
    )}
    </>
  );
}
