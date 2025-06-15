
"use client";

import React from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area"; // ScrollArea is used
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge"; // Badge is imported
import { Briefcase, FolderKanban, ListChecks, User as UserIconLucide, MessageSquare } from "lucide-react";
import type { SearchResultItem } from "@/types";
import { cn } from "@/lib/utils";

interface SearchResultsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  searchQuery: string;
  results: SearchResultItem[];
}

export function SearchResultsDialog({
  isOpen,
  onClose,
  searchQuery,
  results,
}: SearchResultsDialogProps) {
  const getIconForType = (type: SearchResultItem['type']) => {
    switch (type) {
      case 'user':
        return UserIconLucide;
      case 'project':
        return FolderKanban;
      case 'task':
        return ListChecks;
      case 'lead':
        return Briefcase;
      case 'comment':
        return MessageSquare;
      default:
        return Briefcase; 
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="flex flex-col max-h-[85vh] sm:max-w-2xl overflow-hidden"> {/* DialogContent uses default padding (p-6) */}
        <DialogHeader className="shrink-0"> {/* Header padding comes from DialogContent's default */}
          <DialogTitle className="text-xl">
            Search Results for: "<span className="text-primary">{searchQuery}</span>"
          </DialogTitle>
          <DialogDescription>
            Found {results.length} item(s) matching your query.
          </DialogDescription>
        </DialogHeader>

        {/* Apply overflow-y-auto and min-h-0 directly to ScrollArea for robust flex scrolling */}
        <ScrollArea className="flex-1 min-h-0 overflow-y-auto"> 
          <div className="space-y-3"> {/* No extra padding here, DialogContent handles it */}
            {results.length === 0 ? (
              <p className="text-center text-muted-foreground py-10">
                No results found. Try a different search term.
              </p>
            ) : (
              results.map((item) => {
                const Icon = getIconForType(item.type);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    passHref
                    legacyBehavior 
                  >
                    <a
                      onClick={onClose} 
                      className="block p-3 rounded-md border bg-card hover:bg-muted/50 transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    >
                      <div className="flex items-start gap-3">
                        <Icon className="h-5 w-5 mt-1 text-primary shrink-0" />
                        <div className="flex-grow min-w-0">
                          <p className="text-sm font-medium text-foreground truncate" title={item.title}>
                            {item.title}
                          </p>
                          {item.description && (
                            <p className="text-xs text-muted-foreground truncate" title={item.description}>
                              {item.description}
                            </p>
                          )}
                          {item.type === 'task' && item.project && (
                             <p className="text-xs text-muted-foreground truncate">
                                In Project: <span className="text-primary/90">{item.project.name}</span>
                                {item.phase && <span className="text-primary/90"> &gt; {item.phase.name}</span>}
                             </p>
                          )}
                          {item.type === 'comment' && item.parentEntity && (
                            <p className="text-xs text-muted-foreground truncate">
                              {item.parentEntity.type === 'task' ? 'In Task: ' : 'For Lead: '}
                              <span className="text-primary/90">{item.parentEntity.name}</span>
                              {item.parentEntity.type === 'task' && item.parentEntity.project && (
                                <span className="text-primary/80"> (Project: {item.parentEntity.project}
                                {item.parentEntity.phase && ` > ${item.parentEntity.phase}`})</span>
                              )}
                            </p>
                          )}
                        </div>
                        <Badge variant="outline" className="text-xs capitalize shrink-0">{item.type}</Badge>
                      </div>
                    </a>
                  </Link>
                );
              })
            )}
          </div>
        </ScrollArea>

        <DialogFooter className="shrink-0"> {/* Footer padding comes from DialogContent's default */}
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
