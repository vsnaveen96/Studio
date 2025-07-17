'use client';

import { format, parseISO, isPast } from 'date-fns';
import { Bell, BellOff, Trash2, Edit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { Event } from '@/lib/types';
import { useCountdown } from '@/hooks/use-countdown';

type EventItemProps = {
  event: Event;
  onDelete: (id: string) => void;
  onUpdate: (event: Event) => void;
  onEdit: (event: Event) => void;
};

export default function EventItem({ event, onDelete, onUpdate, onEdit }: EventItemProps) {
  const handleToggleNotifications = (checked: boolean) => {
    onUpdate({ ...event, notifications: checked });
  };
  
  const targetDate = parseISO(event.date);
  const { days, hours, minutes, seconds } = useCountdown(targetDate);
  const hasHappened = isPast(targetDate);

  const countdownText = hasHappened
    ? 'Event has passed'
    : `${days}d ${hours}h ${minutes}m ${seconds}s`;


  return (
    <div className="flex items-center space-x-4 py-4">
      <div className="flex flex-col items-center justify-center w-20">
        <div className="text-sm font-bold uppercase text-primary">{format(parseISO(event.date), 'MMM')}</div>
        <div className="text-3xl font-bold">{format(parseISO(event.date), 'dd')}</div>
        <div className="text-sm text-muted-foreground font-semibold">{format(parseISO(event.date), 'p')}</div>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-lg font-semibold truncate">{event.title}</p>
        <p className="text-sm text-muted-foreground truncate">{event.description}</p>
        <p className="text-xs text-primary font-mono mt-1">{countdownText}</p>
      </div>
      <div className="flex items-center space-x-2">
        <div className="flex items-center">
            {event.notifications ? <Bell className="w-4 h-4 text-primary" /> : <BellOff className="w-4 h-4 text-muted-foreground"/>}
            <Switch
                id={`notifications-${event.id}`}
                checked={event.notifications}
                onCheckedChange={handleToggleNotifications}
                className="ml-2"
            />
        </div>
        <Button variant="ghost" size="icon" onClick={() => onEdit(event)}>
          <Edit className="h-5 w-5 text-muted-foreground hover:text-primary" />
          <span className="sr-only">Edit event</span>
        </Button>
        <Button variant="ghost" size="icon" onClick={() => onDelete(event.id)}>
          <Trash2 className="h-5 w-5 text-muted-foreground hover:text-destructive" />
          <span className="sr-only">Delete event</span>
        </Button>
      </div>
    </div>
  );
}
