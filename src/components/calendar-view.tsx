
'use client';

import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { useEvents } from '@/hooks/use-events';
import { useLabels } from '@/hooks/use-labels';
import { Calendar } from '@/components/ui/calendar';
import EventItem from '@/components/event-item';
import type { Event } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type CalendarViewProps = {
    onEditEvent: (event: Event) => void;
    onDeleteEvent: (eventId: string) => void;
    onViewEvent: (event: Event) => void;
}

export default function CalendarView({ onEditEvent, onDeleteEvent, onViewEvent }: CalendarViewProps) {
    const { events, loading: eventsLoading } = useEvents();
    const { labels, loading: labelsLoading } = useLabels();
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

    const selectedDayEvents = events.filter(event => {
        if (!selectedDate) return false;
        const eventDate = parseISO(event.date);
        return format(eventDate, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd');
    }).sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

    const eventDays = events.map(e => parseISO(e.date));

    if (eventsLoading || labelsLoading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="windows-loader">
                <div className="wrapper"><span /><span /><span /><span /><span /></div>
                </div>
            </div>
        );
    }
    
    return (
        <div className="flex flex-col gap-4 h-full animate-content-slide-in p-4">
            <Card className="shrink-0">
                <CardContent className="p-0">
                    <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={setSelectedDate}
                        className="w-full"
                        modifiers={{ eventDays: eventDays }}
                        modifiersStyles={{
                            eventDays: { 
                                fontWeight: 'bold',
                                textDecoration: 'underline',
                                textDecorationColor: 'hsl(var(--accent))',
                                textUnderlineOffset: '2px',
                             }
                        }}
                    />
                </CardContent>
            </Card>

            <div className="flex-1 overflow-y-auto">
                <h2 className="text-xl font-semibold text-muted-foreground mb-2 px-4">
                    Events for {selectedDate ? format(selectedDate, 'MMMM d, yyyy') : '...'}
                </h2>
                {selectedDayEvents.length > 0 ? (
                    <div className="divide-y divide-border border-t border-b rounded-lg">
                        {selectedDayEvents.map(event => (
                            <EventItem 
                                key={event.id}
                                event={event} 
                                labels={labels} 
                                onDelete={onDeleteEvent} 
                                onEdit={onEditEvent}
                                onView={onViewEvent} 
                            />
                        ))}
                    </div>
                ) : (
                    <p className="text-center text-muted-foreground p-8">No events for this day.</p>
                )}
            </div>
        </div>
    )
}
