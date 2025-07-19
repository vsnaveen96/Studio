
'use client';

import { useState, useMemo } from 'react';
import { format, parseISO, isSameDay } from 'date-fns';
import { useEvents } from '@/hooks/use-events';
import { useLabels } from '@/hooks/use-labels';
import { Calendar } from '@/components/ui/calendar';
import type { Event } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import EventList from './event-list';

type CalendarViewProps = {
    onViewEvent: (event: Event) => void;
    onEditEvent: (event: Event) => void;
    onDeleteEvent: (eventId: string) => void;
}

export default function CalendarView({ onViewEvent, onEditEvent, onDeleteEvent }: CalendarViewProps) {
    const { events, loading: eventsLoading } = useEvents();
    const { labels, loading: labelsLoading } = useLabels();
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());

    const eventsByDay = useMemo(() => {
        return events.reduce((acc, event) => {
            const dayKey = format(parseISO(event.date), 'yyyy-MM-dd');
            if (!acc[dayKey]) {
                acc[dayKey] = [];
            }
            acc[dayKey].push(event);
            return acc;
        }, {} as Record<string, Event[]>);
    }, [events]);

    const eventsForSelectedDay = useMemo(() => {
        if (!selectedDate) return [];
        return events.filter(event => isSameDay(parseISO(event.date), selectedDate))
                     .sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    }, [events, selectedDate]);

    const eventDays = useMemo(() => Object.keys(eventsByDay).map(dayStr => parseISO(dayStr)), [eventsByDay]);
    
    const loading = eventsLoading || labelsLoading;

    if (loading) {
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
            <div className="flex justify-center">
                <Card className="max-w-md w-full">
                    <CardContent className="p-0">
                        <Calendar
                            mode="single"
                            selected={selectedDate}
                            onSelect={setSelectedDate}
                            className="p-3 mx-auto"
                            captionLayout="dropdown-buttons"
                            fromYear={new Date().getFullYear() - 70}
                            toYear={new Date().getFullYear() + 10}
                            modifiers={{ eventDays: eventDays }}
                            modifiersClassNames={{
                                eventDays: 'day-with-event'
                            }}
                        />
                    </CardContent>
                </Card>
            </div>
            
            <div className="flex-1 overflow-y-auto pb-16">
                 <h2 className="text-xl font-semibold text-muted-foreground mb-2 px-4">
                    {selectedDate ? format(selectedDate, 'MMMM d, yyyy') : 'Select a date'}
                </h2>
                <EventList
                    events={eventsForSelectedDay}
                    labels={labels}
                    onDelete={onDeleteEvent}
                    onEdit={onEditEvent}
                    onView={onViewEvent}
                />
            </div>
        </div>
    )
}
