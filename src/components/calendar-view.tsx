
'use client';

import { useState } from 'react';
import DatePicker from '@/components/date-picker';

export default function CalendarView() {
    const [date, setDate] = useState(new Date());

    return (
        <div className="w-full max-w-xs mx-auto py-8 px-4 animate-content-slide-in">
            <div className="p-4 border rounded-lg">
                <DatePicker value={date} onChange={setDate} />
            </div>
        </div>
    )
}
