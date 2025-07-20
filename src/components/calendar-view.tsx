
'use client';

import { useState, useMemo } from 'react';
import { Calendar } from '@/components/ui/calendar';
import MonthYearPicker from '@/components/month-year-picker';
import EventList from '@/components/event-list';
import { Separator } from '@/components/ui/separator';
import { useEvents } from '@/hooks/use-events';
import { useLabels } from '@/hooks/use-labels';
import { format, parseISO, isSameDay } from 'date-fns';
import type { Event, Label } from '@/lib/types';

type CalendarViewProps = {
    onEditEvent: (event: Event) => void;
    onDeleteEvent: (eventId: string) => void;
    onViewEvent: (event: Event) => void;
}

export default function CalendarView({ onEditEvent, onDeleteEvent, onViewEvent }: CalendarViewProps) {
    const [date, setDate] = useState<Date | undefined>(new Date());
    const { events, loading: eventsLoading } = useEvents();
    const { labels, loading: labelsLoading } = useLabels();

    const datesWithEvents = useMemo(() => {
        if (eventsLoading) return new Set<Date>();
        
        const dateSet = new Set<Date>();
        events.forEach(event => {
            // Use start of day to avoid time zone issues with matching
            const eventDay = new Date(parseISO(event.date).setHours(0,0,0,0));
            dateSet.add(eventDay);
        });
        
        return dateSet;
    }, [events, eventsLoading]);

    const selectedDayEvents = useMemo(() => {
        if (!date || eventsLoading) return [];
        return events
            .filter(event => isSameDay(parseISO(event.date), date))
            .sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    }, [date, events, eventsLoading]);

    return (
        <div className="w-full max-w-md mx-auto py-8 px-4 animate-content-slide-in">
            <div className="flex flex-col gap-8">
                 <div className="space-y-4">
                    <MonthYearPicker
                        value={date || new Date()}
                        onChange={setDate}
                        fromYear={new Date().getFullYear() - 70}
                        toYear={new Date().getFullYear() + 10}
                    />
                    <Calendar
                        mode="single"
                        selected={date}
                        onSelect={setDate}
                        month={date}
                        onMonthChange={setDate}
                        className="p-0 border rounded-lg"
                        modifiers={{ hasEvent: Array.from(datesWithEvents) }}
                    />
                </div>

                {date && (selectedDayEvents.length > 0 || eventsLoading) && (
                    <>
                        <Separator />
                        <div>
                             <h2 className="text-xl font-semibold text-muted-foreground mb-2 px-4">
                                Events on {format(date, 'MMMM do')}
                            </h2>
                            {eventsLoading ? (
                                <div className="text-center text-muted-foreground py-4 px-4">
                                    <p>Loading events...</p>
                                </div>
                            ) : (
                                <EventList 
                                    events={selectedDayEvents} 
                                    labels={labels} 
                                    onDelete={onDeleteEvent} 
                                    onEdit={onEditEvent} 
                                    onView={onViewEvent} 
                                />
                            )}
                        </div>
                    </>
                )}
                
                {date && selectedDayEvents.length === 0 && !eventsLoading && (
                    <>
                        <Separator />
                        <div className="text-center text-muted-foreground py-4 px-4">
                            <p>No events scheduled for this day.</p>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}
