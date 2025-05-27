
"use client";
import type { ReactNode } from "react";
import { withAuth } from "@/components/auth/withAuth";
import { AppHeader } from "@/components/layout/AppHeader";

function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col">
      <AppHeader />
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8 bg-background">
        {children}
      </main>
    </div>
  );
}

export default withAuth(AppLayout);
