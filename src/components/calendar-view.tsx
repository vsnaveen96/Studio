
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

    const eventsByDate = useMemo(() => {
        const map = new Map<string, string[]>();
        if (eventsLoading || labelsLoading) return map;

        events.forEach(event => {
            const day = format(parseISO(event.date), 'yyyy-MM-dd');
            if (!map.has(day)) {
                map.set(day, []);
            }
            
            const eventLabels = event.labelIds?.map(id => labels.find(l => l.id === id)).filter(Boolean) as Label[] || [];
            
            if (eventLabels.length > 0) {
              const colors = eventLabels.map(l => l.color);
              const existingColors = map.get(day)!;
              colors.forEach(color => {
                  if (!existingColors.includes(color)) {
                      existingColors.push(color);
                  }
              });
            } else {
              // Add a default color if there are no labels
              const defaultColor = 'hsl(var(--primary))';
              const existingColors = map.get(day)!;
              if (!existingColors.includes(defaultColor)) {
                existingColors.push(defaultColor);
              }
            }
        });
        return map;
    }, [events, labels, eventsLoading, labelsLoading]);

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
                        appProps={{ events: eventsByDate }}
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
