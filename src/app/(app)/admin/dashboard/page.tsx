
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LayoutDashboard, Users, FolderKanban, Briefcase, Settings, Megaphone, UserPlus, ArrowRight } from "lucide-react";
import { getUsers, getAllProjects, getLeads } from "@/lib/mock-data";
import type { User, Project, Lead } from "@/types";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, type Unsubscribe } from "firebase/database";
import { CreateAnnouncementDialog } from "@/components/admin/CreateAnnouncementDialog";

const CEO_EMAIL = "ceo@saraswate.com";

interface DashboardStat {
  title: string;
  value: string | number;
  icon: React.ElementType;
  href?: string;
  description?: string;
  action?: React.ReactNode;
}

export default function CeoDashboardPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [stats, setStats] = useState<DashboardStat[]>([]);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [newUserRegCount, setNewUserRegCount] = useState(0);
  const [isCreateAnnouncementDialogOpen, setIsCreateAnnouncementDialogOpen] = useState(false);


  useEffect(() => {
    if (!authLoading && (!currentUser || currentUser.email !== CEO_EMAIL)) {
      toast({ title: "Access Denied", description: "You are not authorized to view this page.", variant: "destructive" });
      router.replace("/my-tasks");
    }
  }, [currentUser, authLoading, router, toast]);

  useEffect(() => {
    if (currentUser && currentUser.email === CEO_EMAIL) {
      const fetchDashboardData = async () => {
        setIsLoadingStats(true);
        try {
          const [users, projects, leads] = await Promise.all([
            getUsers(),
            getAllProjects(),
            getLeads(),
          ]);

          const activeLeads = leads.filter(lead =>
            !['Customer', 'Dropped'].includes(lead.status)
          ).length;

          const dashboardStats: DashboardStat[] = [
            { title: "Total Users", value: users.length, icon: Users, href: "/admin/user-management", description: "Manage all registered users." },
            { title: "Total Projects", value: projects.length, icon: FolderKanban, href: "/groups", description: "View all project groups." },
            { title: "Active Leads", value: activeLeads, icon: Briefcase, href: "/crm", description: "Track and manage active leads." },
            { title: "Site Settings", value: "Configure", icon: Settings, href: "/admin/settings", description: "Manage global application settings." },
          ];
          setStats(dashboardStats);
        } catch (error) {
          console.error("Error fetching dashboard stats:", error);
          toast({ title: "Error", description: "Could not load dashboard data.", variant: "destructive" });
        } finally {
          setIsLoadingStats(false);
        }
      };
      fetchDashboardData();

      const newUserRegRef = dbRef(db, 'notifications/ceo_new_users');
      const unsubscribe: Unsubscribe = onValue(newUserRegRef, (snapshot) => {
        if (snapshot.exists()) {
          setNewUserRegCount(Object.keys(snapshot.val()).length);
        } else {
          setNewUserRegCount(0);
        }
      });
      return () => unsubscribe();
    }
  }, [currentUser, toast]);


  if (authLoading || (!currentUser && !authLoading)) {
    return (
      <div className="p-4 md:p-8">
        <div className="flex items-center space-x-3 mb-6">
          <LayoutDashboard className="h-8 w-8 text-primary" />
          <Skeleton className="h-8 w-48" />
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-6 w-6 rounded-sm" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-10 w-1/2" />
                <Skeleton className="h-4 w-full mt-1" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!currentUser || currentUser.email !== CEO_EMAIL) {
     // This case should ideally be handled by the redirect in the first useEffect
    return (
        <div className="flex items-center justify-center min-h-[calc(100vh-10rem)]">
           <p>Access Denied.</p>
        </div>
    );
  }


  const specialStats: DashboardStat[] = [
      {
        title: "New User Registrations",
        value: newUserRegCount,
        icon: UserPlus,
        href: "/admin/user-management",
        description: newUserRegCount > 0 ? "Review new sign-ups." : "No new user registrations.",
      },
      {
        title: "Create Announcement",
        value: "Send Now",
        icon: Megaphone,
        description: "Broadcast a message to users.",
        action: <Button size="sm" onClick={() => setIsCreateAnnouncementDialogOpen(true)} className="mt-1 w-full sm:w-auto">
                    <Megaphone className="mr-2 h-4 w-4" /> Send Announcement
                 </Button>
      }
  ];


  return (
    <>
      <div className="p-4 md:p-8">
        <div className="flex items-center space-x-3 mb-8">
          <LayoutDashboard className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">CEO Dashboard</h1>
        </div>

        {isLoadingStats ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Card key={`skel-stat-${i}`}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-6 w-6 rounded-sm" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-10 w-1/2" />
                  <Skeleton className="h-4 w-full mt-1" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {stats.map((stat) => (
              <Card key={stat.title} className="hover:shadow-lg transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                  <stat.icon className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stat.value}</div>
                  {stat.description && <p className="text-xs text-muted-foreground pt-1">{stat.description}</p>}
                   {stat.href && (
                    <Button variant="link" asChild className="px-0 pt-2 h-auto text-xs">
                        <Link href={stat.href}>
                            View Details <ArrowRight className="ml-1 h-3 w-3" />
                        </Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
             {specialStats.map((stat) => (
              <Card key={stat.title} className="hover:shadow-lg transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                  <stat.icon className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    {stat.title !== "Create Announcement" && <div className="text-2xl font-bold">{stat.value}</div>}
                    {stat.description && <p className="text-xs text-muted-foreground pt-1">{stat.description}</p>}
                    {stat.action ? stat.action : (
                        stat.href && (
                            <Button variant="link" asChild className="px-0 pt-2 h-auto text-xs">
                                <Link href={stat.href}>
                                    View Details <ArrowRight className="ml-1 h-3 w-3" />
                                </Link>
                            </Button>
                        )
                    )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
      {currentUser && isCreateAnnouncementDialogOpen && (
        <CreateAnnouncementDialog
          isOpen={isCreateAnnouncementDialogOpen}
          onClose={() => setIsCreateAnnouncementDialogOpen(false)}
          ceoUser={currentUser}
        />
      )}
    </>
  );
}
