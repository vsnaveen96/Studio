
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { FontSwitcher } from '@/components/font-switcher';

export default function SettingsPage() {
  const [isNavigating, setIsNavigating] = useState(false);

  if (isNavigating) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="windows-loader">
          <div className="wrapper">
            <span></span>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background text-foreground">
      <header className="flex items-center p-4 pt-8 border-b animate-content-slide-in opacity-0" style={{ animationFillMode: 'forwards', animationDelay: '0.1s' }}>
        <Link href="/" onClick={() => setIsNavigating(true)}>
          <Button variant="ghost" size="icon" className="mr-2">
            <ChevronLeft />
          </Button>
        </Link>
        <h1 className="text-4xl font-normal lowercase text-foreground/80">settings</h1>
      </header>

      <main className="flex-1 p-4 overflow-y-auto animate-content-slide-in opacity-0" style={{ animationFillMode: 'forwards', animationDelay: '0.2s' }}>
        <div className="max-w-2xl mx-auto space-y-8">
          <h2 className="text-xl font-semibold text-muted-foreground">Appearance</h2>
          <div className="space-y-4">
            <ThemeSwitcher />
            <FontSwitcher />
          </div>
        </div>
      </main>
    </div>
  );
}
