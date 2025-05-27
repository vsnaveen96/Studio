
"use client";

import { useRouter } from "next/navigation";
import type { ComponentType, ReactElement } from "react";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/ui/skeleton";


export function withAuth<P extends object>(WrappedComponent: ComponentType<P>): ComponentType<P> {
  const AuthComponent = (props: P): ReactElement | null => {
    const { currentUser, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
      if (!loading && !currentUser) {
        router.replace("/login");
      }
    }, [currentUser, loading, router]);

    if (loading || !currentUser) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4">
          <Skeleton className="w-32 h-8 mb-4" />
          <Skeleton className="w-full max-w-md h-64" />
        </div>
      );
    }

    return <WrappedComponent {...props} />;
  };
  AuthComponent.displayName = `WithAuth(${WrappedComponent.displayName || WrappedComponent.name || 'Component'})`;
  return AuthComponent;
}
