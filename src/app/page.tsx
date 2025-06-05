
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";
import type { UserRole } from "@/types";

const CEO_EMAIL = "ceo@saraswate.com";

export default function HomePage() {
  const { currentUser, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (currentUser) {
        const isCEO = currentUser.email === CEO_EMAIL;
        const isCGO = currentUser.roles?.includes('CGO' as UserRole);

        if (isCEO) {
          router.replace("/admin/dashboard");
        } else if (isCGO) {
          router.replace("/cgo/dashboard");
        } else {
          router.replace("/my-tasks");
        }
      } else {
        router.replace("/login");
      }
    }
  }, [currentUser, loading, router]);

  return (
    <div className="flex h-screen items-center justify-center">
      <div className="space-y-4 text-center">
        <Skeleton className="h-12 w-48 mx-auto" />
        <Skeleton className="h-8 w-64 mx-auto" />
        <Skeleton className="h-32 w-full max-w-md mx-auto" />
      </div>
    </div>
  );
}
