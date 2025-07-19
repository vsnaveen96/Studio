
'use client';

import { useState, useMemo } from 'react';
import { Calendar } from '@/components/ui/calendar';
import MonthYearPicker from '@/components/month-year-picker';
import { useEvents } from '@/hooks/use-events';
import { useLabels } from '@/hooks/use-labels';
import { format, parseISO } from 'date-fns';

export default function CalendarView() {
    const [date, setDate] = useState(new Date());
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
            
            const eventLabels = event.labelIds?.map(id => labels.find(l => l.id === id)).filter(Boolean) || [];
            const colors = eventLabels.map(l => l.color);

            const existingColors = map.get(day)!;
            colors.forEach(color => {
                if (!existingColors.includes(color)) {
                    existingColors.push(color);
                }
            })
        });
        return map;
    }, [events, labels, eventsLoading, labelsLoading]);

    return (
        <div className="w-full max-w-xs mx-auto py-8 px-4 animate-content-slide-in">
             <div className="space-y-4">
                <MonthYearPicker
                    value={date}
                    onChange={setDate}
                    fromYear={new Date().getFullYear() - 70}
                    toYear={new Date().getFullYear() + 10}
                />
                <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(d) => d && setDate(d)}
                    month={date}
                    onMonthChange={setDate}
                    className="p-0 border rounded-lg"
                    events={eventsByDate}
                />
            </div>
        </div>
    )
}
