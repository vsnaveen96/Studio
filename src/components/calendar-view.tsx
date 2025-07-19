
'use client';

import { useState, useMemo }from 'react';
import { format, parseISO, isSameDay, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { useEvents } from '@/hooks/use-events';
import { useLabels } from '@/hooks/use-labels';
import { Calendar } from '@/components/ui/calendar';
import type { Event } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

type CalendarViewProps = {
    onEditEvent: (event: Event) => void;
    onDeleteEvent: (eventId: string) => void;
    onViewEvent: (event: Event) => void;
}

export default function CalendarView({ onEditEvent, onDeleteEvent, onViewEvent }: CalendarViewProps) {
    const { events, loading: eventsLoading } = useEvents();
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [currentMonth, setCurrentMonth] = useState(new Date());

    const eventsByDay = useMemo(() => {
        const map = new Map<string, boolean>();
        events.forEach(event => {
            const day = format(parseISO(event.date), 'yyyy-MM-dd');
            if (!map.has(day)) {
                map.set(day, true);
            }
        });
        return map;
    }, [events]);

    const loading = eventsLoading;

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
                <TabsContent value="monthly" className="mt-4">
                     <Card>
                        <CardContent className="flex justify-center p-0">
                           <Calendar
                                mode="single"
                                selected={selectedDate}
                                onSelect={(day) => day && setSelectedDate(day)}
                                month={currentMonth}
                                onMonthChange={setCurrentMonth}
                                className="p-0"
                                fromYear={new Date().getFullYear() - 70}
                                toYear={new Date().getFullYear() + 10}
                                components={{
                                    DayContent: ({ date }) => {
                                        const dayKey = format(date, 'yyyy-MM-dd');
                                        const hasEvents = eventsByDay.has(dayKey);
                                        return (
                                            <div className="relative w-full h-full flex items-center justify-center">
                                                {date.getDate()}
                                                {hasEvents && (
                                                    <div className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-primary" />
                                                )}
                                            </div>
                                        );
                                    }
                                }}
                            />
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="daily" className="mt-4">
                     <div className="flex flex-col gap-4">
                        <h2 className="text-xl font-semibold text-center text-muted-foreground">{format(selectedDate, 'MMMM do, yyyy')}</h2>
                        <div className="text-center text-muted-foreground p-8">
                            Content to be added.
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    )
}
