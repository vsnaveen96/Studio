
'use client';

import { useState } from 'react';
import type { Event } from '@/lib/types';
import { Calendar } from '@/components/ui/calendar';


type CalendarViewProps = {
    onEditEvent: (event: Event) => void;
    onDeleteEvent: (eventId: string) => void;
    onViewEvent: (event: Event) => void;
}

export default function CalendarView({ onEditEvent, onDeleteEvent, onViewEvent }: CalendarViewProps) {
    const [date, setDate] = useState<Date | undefined>(new Date());

    return (
        <div className="w-full max-w-md mx-auto py-8">
             <Calendar
                mode="single"
                selected={date}
                onSelect={setDate}
                className="rounded-md"
              />
        </div>
    )
}
