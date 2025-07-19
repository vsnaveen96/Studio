
'use client';

import { useState, useMemo } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, set, getYear, getMonth } from 'date-fns';

export default function CalendarView() {
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
    const [displayDate, setDisplayDate] = useState<Date>(new Date());

    const fromYear = getYear(new Date()) - 70;
    const toYear = getYear(new Date()) + 10;
    
    const years = useMemo(() => {
        return Array.from({ length: toYear - fromYear + 1 }, (_, i) => fromYear + i);
    }, [fromYear, toYear]);

    const months = useMemo(() => {
        return Array.from({ length: 12 }, (_, i) => ({
            value: i,
            label: format(new Date(0, i), 'MMMM'),
        }));
    }, []);

    const handleMonthChange = (monthValue: string) => {
        const newDate = set(displayDate, { month: parseInt(monthValue, 10) });
        setDisplayDate(newDate);
    };

    const handleYearChange = (yearValue: string) => {
        const newDate = set(displayDate, { year: parseInt(yearValue, 10) });
        setDisplayDate(newDate);
    };

    return (
        <div className="w-full max-w-md mx-auto py-8 px-4 animate-content-slide-in">
             <div className="flex justify-between items-center mb-4 p-4 rounded-lg border">
                <div className="text-2xl font-bold text-foreground">
                    {format(displayDate, 'MMMM yyyy')}
                </div>
                <div className="flex gap-2">
                    <Select
                        value={getMonth(displayDate).toString()}
                        onValueChange={handleMonthChange}
                    >
                        <SelectTrigger className="w-[120px]">
                            <SelectValue placeholder="Month" />
                        </SelectTrigger>
                        <SelectContent>
                            {months.map(month => (
                                <SelectItem key={month.value} value={month.value.toString()}>
                                    {month.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                     <Select
                        value={getYear(displayDate).toString()}
                        onValueChange={handleYearChange}
                    >
                        <SelectTrigger className="w-[100px]">
                            <SelectValue placeholder="Year" />
                        </SelectTrigger>
                        <SelectContent>
                             {years.map(year => (
                                <SelectItem key={year} value={year.toString()}>
                                    {year}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <div className="rounded-md border">
                <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    month={displayDate}
                    onMonthChange={setDisplayDate}
                    className="p-0"
                    fromYear={fromYear}
                    toYear={toYear}
                    classNames={{
                        caption_label: 'hidden',
                        nav_button: 'h-8 w-8',
                        nav_button_previous: 'absolute left-2',
                        nav_button_next: 'absolute right-2',
                    }}
                 />
            </div>
        </div>
    )
}
