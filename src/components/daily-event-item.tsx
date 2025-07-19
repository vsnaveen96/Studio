
'use client';

import { format, parseISO } from 'date-fns';
import { CheckCircle2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Event } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useState } from 'react';

type DailyEventItemProps = {
  event: Event;
  onView: (event: Event) => void;
  onDelete?: (id: string) => void;
  showDate?: boolean;
};

export default function DailyEventItem({ event, onView, onDelete, showDate = false }: DailyEventItemProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click
    if (onDelete) {
        setIsDeleting(true);
        // Add a delay for the animation to be seen
        setTimeout(() => {
            onDelete(event.id);
        }, 300);
    }
  };
  
  const targetDate = parseISO(event.date);

  return (
    <div 
      className={cn(
        "relative overflow-hidden transition-all duration-300", 
        isDeleting ? 'translate-x-full opacity-0' : 'translate-x-0 opacity-100'
      )}
    >
       <div 
        onClick={() => onView(event)} 
        className="flex items-center p-4 bg-card rounded-lg cursor-pointer w-full group"
       >
            <CheckCircle2 className="h-6 w-6 text-muted-foreground group-hover:text-primary transition-colors" />
            <div className="flex-1 ml-4">
                <p className="font-semibold text-foreground">{event.title}</p>
            </div>
            <div className="text-right text-muted-foreground text-sm">
                {showDate ? (
                  <>
                    <div>{format(targetDate, 'do MMM')}</div>
                    <div>{format(targetDate, 'p')}</div>
                  </>
                ) : (
                  format(targetDate, 'p')
                )}
            </div>
       </div>
       {onDelete && (
         <div className="absolute top-0 right-0 h-full flex items-center">
            <Button
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                className="h-full rounded-l-none rounded-r-lg -translate-x-full group-hover:translate-x-0 transition-transform"
            >
                <Trash2 className="h-4 w-4" />
                <span className="ml-2">Delete</span>
            </Button>
         </div>
       )}
    </div>
  );
}
