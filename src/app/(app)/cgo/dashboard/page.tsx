
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LayoutDashboard, UserCheck } from "lucide-react"; // UserCheck as a placeholder icon for CGO

const CEO_EMAIL = "ceo@saraswate.com"; // CEO can also access CGO dashboard

export default function CgoDashboardPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    if (!authLoading && currentUser) {
      const userIsCGO = currentUser.roles?.includes('CGO');
      const userIsCEO = currentUser.email === CEO_EMAIL;
      if (userIsCGO || userIsCEO) {
        setIsAuthorized(true);
      } else {
        toast({ title: "Access Denied", description: "You are not authorized to view this page.", variant: "destructive" });
        router.replace("/my-tasks");
      }
    } else if (!authLoading && !currentUser) {
      router.replace("/login");
    }
  }, [currentUser, authLoading, router, toast]);

  if (authLoading || !isAuthorized) {
    return (
      <div className="p-4 md:p-8">
        <div className="flex items-center space-x-3 mb-6">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-8 w-48" />
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-4 w-3/4 mt-1" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center space-x-3 mb-6">
        <UserCheck className="h-8 w-8 text-primary" />
        <h1 className="text-3xl font-bold tracking-tight">CGO Dashboard</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Welcome, CGO!</CardTitle>
          <CardDescription>
            This is your dashboard. Content and specific CGO functionalities will be added here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            CGO-specific metrics, reports, and tools will appear on this page.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
