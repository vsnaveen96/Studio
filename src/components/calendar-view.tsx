
'use client';

import { useState, useMemo } from 'react';
import { format, parseISO, isSameDay } from 'date-fns';
import { useEvents } from '@/hooks/use-events';
import { useLabels } from '@/hooks/use-labels';
import { Calendar } from '@/components/ui/calendar';
import type { Event, Label } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';

type CalendarViewProps = {
    onViewEvent: (event: Event) => void;
}

const CalendarEventItem = ({ event, labels, onViewEvent }: { event: Event, labels: Label[], onViewEvent: (event: Event) => void }) => {
    const eventLabels = event.labelIds?.map(id => labels.find(l => l.id === id)).filter(Boolean) as Label[] || [];

    return (
        <div
            className="flex items-start gap-3 p-2 hover:bg-muted rounded-md cursor-pointer"
            onClick={() => onViewEvent(event)}
        >
            <div className="text-xs text-muted-foreground w-16 shrink-0 text-right">{format(parseISO(event.date), 'p')}</div>
            <div className="flex-1">
                <p className="font-semibold text-sm leading-tight">{event.title}</p>
                {eventLabels.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                        {eventLabels.map(label => (
                            <Badge key={label.id} style={{ backgroundColor: label.color, color: '#fff' }} className="text-[10px] h-4 px-1.5">
                                {label.name}
                            </Badge>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

const DayWithEvents = ({ day, events, labels, onViewEvent }: { day: Date, events: Event[], labels: Label[], onViewEvent: (event: Event) => void }) => {
    return (
        <Popover>
            <PopoverTrigger asChild>
                <div className="relative h-full w-full flex items-center justify-center cursor-pointer">
                    {day.getDate()}
                    <div className="absolute bottom-1 h-1 w-1 rounded-full bg-primary" />
                </div>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-2">
                <div className="space-y-2">
                    <h3 className="font-semibold px-2">{format(day, 'MMMM d, yyyy')}</h3>
                    <ScrollArea className="h-[200px]">
                        <div className="space-y-1">
                            {events.map(event => (
                                <CalendarEventItem key={event.id} event={event} labels={labels} onViewEvent={onViewEvent} />
                            ))}
                        </div>
                    </ScrollArea>
                </div>
            </PopoverContent>
        </Popover>
    )
}

export default function CalendarView({ onViewEvent }: CalendarViewProps) {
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
            acc[dayKey].sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
            return acc;
        }, {} as Record<string, Event[]>);
    }, [events]);

    const eventDays = useMemo(() => Object.keys(eventsByDay).map(dayStr => parseISO(dayStr)), [eventsByDay]);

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
                        components={{
                            Day: ({ date, displayMonth, ...props }) => {
                                const dayKey = format(date, 'yyyy-MM-dd');
                                const dayHasEvents = !!eventsByDay[dayKey];
                                
                                if (dayHasEvents && displayMonth) {
                                    return <DayWithEvents day={date} events={eventsByDay[dayKey]} labels={labels} onViewEvent={onViewEvent} />;
                                }
                                
                                const isSelected = selectedDate && isSameDay(date, selectedDate);

                                return <div className={cn('flex items-center justify-center h-full w-full', isSelected && 'text-primary-foreground')}>{date.getDate()}</div>;
                            }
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
                    <p className="text-sm mt-2">Click on a day with a dot to see its events.</p>
                </div>
            </div>
        </div>
    )
}
