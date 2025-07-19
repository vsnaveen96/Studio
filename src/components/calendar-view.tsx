
'use client';

import { useState, useMemo, useEffect } from 'react';
import { format, parseISO, isSameDay, startOfMonth, endOfMonth, isWithinInterval, getMonth, getYear } from 'date-fns';
import { useEvents } from '@/hooks/use-events';
import { useLabels } from '@/hooks/use-labels';
import { Calendar } from '@/components/ui/calendar';
import type { Event } from '@/lib/types';
import EventList from './event-list';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import DailyEventItem from './daily-event-item';

type CalendarViewProps = {
    onViewEvent: (event: Event) => void;
    onEditEvent: (event: Event) => void;
    onDeleteEvent: (eventId: string) => void;
}

export default function CalendarView({ onViewEvent, onEditEvent, onDeleteEvent }: CalendarViewProps) {
    const { events, loading: eventsLoading } = useEvents();
    const { labels, loading: labelsLoading } = useLabels();
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [month, setMonth] = useState(new Date());

    useEffect(() => {
        setSelectedDate(month);
    }, [month]);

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
        return events.filter(event => isSameDay(parseISO(event.date), selectedDate))
                     .sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    }, [events, selectedDate]);
    
    const eventsForCurrentMonth = useMemo(() => {
        const start = startOfMonth(month);
        const end = endOfMonth(month);
        return events.filter(event => {
            const eventDate = parseISO(event.date);
            return isWithinInterval(eventDate, { start, end });
        }).sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    }, [events, month]);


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
       <div className="flex flex-col gap-4 h-full animate-content-slide-in p-4 w-full max-w-md mx-auto">
            <Tabs defaultValue="monthly" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="monthly">Monthly</TabsTrigger>
                    <TabsTrigger value="daily">Daily</TabsTrigger>
                </TabsList>
                <TabsContent value="monthly">
                    <div className="flex flex-col gap-4 pt-4">
                        <Calendar
                            mode="single"
                            selected={selectedDate}
                            onSelect={(day) => day && setSelectedDate(day)}
                            month={month}
                            onMonthChange={setMonth}
                            className="p-3"
                            captionLayout="dropdown-buttons"
                            fromYear={new Date().getFullYear() - 70}
                            toYear={new Date().getFullYear() + 10}
                            modifiers={{ eventDays: eventDays }}
                            modifiersClassNames={{
                                eventDays: 'day-with-event'
                            }}
                        />
                        <div>
                            <h2 className="text-xl font-semibold text-muted-foreground mb-2">This month</h2>
                             <div className="space-y-2">
                                {eventsForCurrentMonth.length > 0 ? (
                                    eventsForCurrentMonth.map(event => (
                                       <DailyEventItem 
                                            key={event.id} 
                                            event={event} 
                                            onView={onViewEvent} 
                                            showDate
                                        />
                                    ))
                                ) : (
                                    <p className="text-muted-foreground text-center py-4">No events this month.</p>
                                )}
                            </div>
                        </div>
                    </div>
                </TabsContent>
                <TabsContent value="daily">
                    <div className="flex flex-col gap-4 pt-4">
                        <h2 className="text-2xl font-bold text-foreground">{format(selectedDate, "do MMMM yyyy")}</h2>
                        <div className="space-y-2">
                            {eventsForSelectedDay.length > 0 ? (
                                eventsForSelectedDay.map(event => (
                                   <DailyEventItem 
                                        key={event.id} 
                                        event={event} 
                                        onView={onViewEvent} 
                                        onDelete={onDeleteEvent}
                                    />
                                ))
                            ) : (
                                <p className="text-muted-foreground text-center py-8">No events for this day.</p>
                            )}
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    )
}
