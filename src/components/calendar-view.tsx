
'use client';

import { useState } from 'react';
import { Calendar } from '@/components/ui/calendar';
import MonthYearPicker from '@/components/month-year-picker';

export default function CalendarView() {
    const [date, setDate] = useState(new Date());

    return (
        <div className="w-full max-w-xs mx-auto py-8 px-4 animate-content-slide-in">
             <div className="p-4 border rounded-lg space-y-4">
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
                    className="p-0"
                />
            </div>
        </div>
    )
}
