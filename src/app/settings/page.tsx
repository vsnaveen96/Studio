
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeSwitcher } from '@/components/theme-switcher';
import { FontSwitcher } from '@/components/font-switcher';
import { usePageOrder } from '@/hooks/use-page-order';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import SortablePageList from '@/components/sortable-page-list';


export default function SettingsPage() {
  const [isNavigating, setIsNavigating] = useState(false);
  const { pageOrder, setPageOrder, loading } = usePageOrder();
  const [isPageOrderOpen, setPageOrderOpen] = useState(false);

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
          <Collapsible open={isPageOrderOpen} onOpenChange={setPageOrderOpen}>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-muted-foreground">Page Order</h2>
               <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="w-9 p-0">
                  <ChevronsUpDown className="h-4 w-4" />
                  <span className="sr-only">Toggle</span>
                </Button>
              </CollapsibleTrigger>
            </div>
             <CollapsibleContent className="space-y-2 mt-4">
              <Card>
                <CardContent className="p-0">
                  <SortablePageList items={pageOrder} onReorder={setPageOrder} />
                </CardContent>
              </Card>
            </CollapsibleContent>
          </Collapsible>
        </div>
      </main>
    </div>
  );
}
