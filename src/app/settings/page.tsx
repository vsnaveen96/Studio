
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ArrowUp, ArrowDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { FontSwitcher } from '@/components/font-switcher';
import { usePageOrder } from '@/hooks/use-page-order';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export default function SettingsPage() {
  const [isNavigating, setIsNavigating] = useState(false);
  const { pageOrder, movePageUp, movePageDown, loading } = usePageOrder();

  if (isNavigating || loading) {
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
          <div>
            <h2 className="text-xl font-semibold text-muted-foreground mb-4">Appearance</h2>
            <div className="space-y-4">
              <ThemeSwitcher />
              <FontSwitcher />
            </div>
          </div>
          <div>
            <h2 className="text-xl font-semibold text-muted-foreground mb-4">Page Order</h2>
            <Card>
              <CardContent className="p-0">
                <ul className="divide-y divide-border">
                  {pageOrder.map((page, index) => (
                    <li key={page} className="flex items-center justify-between p-4">
                      <span className="text-lg font-medium capitalize">{page}</span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => movePageUp(index)}
                          disabled={index === 0}
                        >
                          <ArrowUp className="h-5 w-5" />
                          <span className="sr-only">Move up</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => movePageDown(index)}
                          disabled={index === pageOrder.length - 1}
                        >
                          <ArrowDown className="h-5 w-5" />
                          <span className="sr-only">Move down</span>
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
