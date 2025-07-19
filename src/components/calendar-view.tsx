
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
    onEditEvent: (event: Event) => void;
    onDeleteEvent: (eventId: string) => void;
    onViewEvent: (event: Event) => void;
}

export default function CalendarView({ onEditEvent, onDeleteEvent, onViewEvent }: CalendarViewProps) {
    const { events, loading: eventsLoading } = useEvents();
    const { labels, loading: labelsLoading } = useLabels();
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [currentMonth, setCurrentMonth] = useState(new Date());


    const eventsForSelectedDay = useMemo(() => {
        return events
            .filter(event => isSameDay(parseISO(event.date), selectedDate))
            .sort((a, b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    }, [events, selectedDate]);
    
    const eventsByDay = useMemo(() => {
        const map = new Map<string, Event[]>();
        events.forEach(event => {
            const day = format(parseISO(event.date), 'yyyy-MM-dd');
            if (!map.has(day)) {
                map.set(day, []);
            }
            map.get(day)?.push(event);
        });
        return map;
    }, [events]);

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
       <div className="flex flex-col gap-4 h-full animate-content-slide-in p-4 w-full max-w-md mx-auto">
            <Card>
                <CardContent className="flex justify-center p-0">
                    <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(day) => day && setSelectedDate(day)}
                        month={currentMonth}
                        onMonthChange={setCurrentMonth}
                        className="p-0"
                        captionLayout="buttons"
                        fromYear={new Date().getFullYear() - 70}
                        toYear={new Date().getFullYear() + 10}
                        components={{
                            DayContent: ({ date }) => {
                                const dayKey = format(date, 'yyyy-MM-dd');
                                const dayEvents = eventsByDay.get(dayKey);
                                return (
                                    <div className="relative w-full h-full flex items-center justify-center">
                                        {date.getDate()}
                                        {dayEvents && dayEvents.length > 0 && (
                                            <div className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-primary" />
                                        )}
                                    </div>
                                );
                            }
                        }}
                    />
                </CardContent>
            </Card>
            
            <div className="flex-1 overflow-y-auto">
                 <h2 className="text-xl font-semibold text-muted-foreground mb-2 px-4">{format(selectedDate, 'MMMM do, yyyy')}</h2>
                <EventList 
                    events={eventsForSelectedDay}
                    labels={labels}
                    onDelete={onDeleteEvent}
                    onEdit={onEditEvent}
                    onView={onViewEvent}
                />
                 {eventsForSelectedDay.length === 0 && (
                     <p className="text-center text-muted-foreground p-8">No events scheduled for this day.</p>
                 )}
            </div>
        </div>
    )
}
