
'use client';

import { format, parseISO, isPast } from 'date-fns';
import { Trash2, Edit, Bell, AlarmClock, Cake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Event } from '@/lib/types';
import { useCountdown } from '@/hooks/use-countdown';
import { useLabels } from '@/hooks/use-labels';
import { Badge } from '@/components/ui/badge';

type EventItemProps = {
  event: Event;
  onDelete: (id: string) => void;
  onEdit: (event: Event) => void;
  onView: (event: Event) => void;
};

export default function EventItem({ event, onDelete, onEdit, onView }: EventItemProps) {
  const targetDate = parseISO(event.date);
  const { days, hours, minutes, seconds } = useCountdown(targetDate);
  const { labels, getLabelById } = useLabels();
  const hasHappened = isPast(targetDate);

  const countdownText = hasHappened
    ? 'Event has passed'
    : `${days}d ${hours}h ${minutes}m ${seconds}s`;

  const repeatText = event.repeat === 'about'
    ? `Every ${event.repeatAbout} min`
    : event.repeat

  const eventLabels = event.labelIds?.map(id => getLabelById(id)).filter(Boolean);

  return (
    <div className="flex items-center space-x-4 py-3 group">
       <div 
        className="flex-1 min-w-0 flex items-center space-x-4 cursor-pointer"
        onClick={() => onView(event)}
      >
        <div className="flex flex-col items-center justify-center w-20">
          <div className="text-sm font-bold uppercase text-primary">{format(parseISO(event.date), 'MMM')}</div>
          <div className="text-3xl font-bold">{format(parseISO(event.date), 'dd')}</div>
          <div className="text-sm text-muted-foreground font-semibold">{format(parseISO(event.date), 'p')}</div>
        </div>
        <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
                <p className="text-lg font-semibold truncate">{event.title}</p>
                {event.isBirthday && <Cake className="h-4 w-4 text-muted-foreground" />}
                {event.reminderEnabled && <Bell className="h-4 w-4 text-muted-foreground" />}
                {event.alarm && <AlarmClock className="h-4 w-4 text-muted-foreground" />}
                {eventLabels?.map(label => label && (
                  <Badge
                    key={label.id}
                    variant="secondary"
                    className="h-5 text-xs"
                    style={{ backgroundColor: label.color, color: '#fff' }}
                  >
                    {label.name}
                  </Badge>
                ))}
            </div>
          {event.repeat !== 'none' && (
            <p className="text-sm text-muted-foreground capitalize">{repeatText}</p>
          )}
          <p className="text-xs text-primary font-mono mt-1">{countdownText}</p>
        </div>
      </div>
      <div className="flex items-center space-x-2">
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
