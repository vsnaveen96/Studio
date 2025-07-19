
'use client';

import { useState, useMemo } from 'react';
import { format, parseISO, isSameDay } from 'date-fns';
import { useEvents } from '@/hooks/use-events';
import { Calendar } from '@/components/ui/calendar';
import type { Event } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';

type CalendarViewProps = {
    onViewEvent: (event: Event) => void;
}

export default function CalendarView({ onViewEvent }: CalendarViewProps) {
    const { events, loading: eventsLoading } = useEvents();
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

    const eventDays = useMemo(() => Object.keys(eventsByDay).map(dayStr => parseISO(dayStr)), [eventsByDay]);

    if (eventsLoading) {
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
                <CardContent className="p-0 flex justify-center">
                    <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={setSelectedDate}
                        className="w-full max-w-sm"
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

            <div className="flex-1 flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                    <h2 className="text-xl font-semibold">
                        {selectedDate ? format(selectedDate, 'MMMM d, yyyy') : '...'}
                    </h2>
                     <p>
                        {
                            selectedDate && eventsByDay[format(selectedDate, 'yyyy-MM-dd')]
                                ? `You have ${eventsByDay[format(selectedDate, 'yyyy-MM-dd')].length} event(s) today.`
                                : 'No events scheduled for this day.'
                        }
                    </p>
                    <p className="text-sm mt-2">Select a day to see event details.</p>
                </div>
            </div>
        </div>
    )
}
