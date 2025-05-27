
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";


export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/my-tasks");
  }, [router]);

  // Show a loading state while redirecting
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-10rem)] p-4">
        <Skeleton className="w-48 h-10 mb-6" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 w-full max-w-4xl">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
        </div>
    </div>
  );
}
