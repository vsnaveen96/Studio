
"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker, DropdownProps } from "react-day-picker"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  const [currentView, setCurrentView] = React.useState<'days' | 'months' | 'years'>('days');

  const handleYearChange = (year: number) => {
    if (props.onMonthChange) {
      const newMonth = new Date(props.month || new Date());
      newMonth.setFullYear(year);
      props.onMonthChange(newMonth);
    }
    setCurrentView('months');
  };

  const handleMonthSelect = (month: Date) => {
    if (props.onMonthChange) {
      props.onMonthChange(month);
    }
    setCurrentView('days');
  }

  const handleCaptionClick = () => {
    if (currentView === 'days') {
      setCurrentView('years');
    } else if (currentView === 'years') {
      setCurrentView('months');
    } else {
      setCurrentView('days');
    }
  }

  const currentMonth = props.month || new Date();
  const fromYear = props.fromYear || new Date().getFullYear() - 70;
  const toYear = props.toYear || new Date().getFullYear() + 10;
  const years = Array.from({ length: toYear - fromYear + 1 }, (_, i) => fromYear + i);
  const months = Array.from({ length: 12 }, (_, i) => {
    const monthDate = new Date(currentMonth);
    monthDate.setMonth(i);
    return monthDate;
  });

  return (
    <>
    {currentView === 'days' && (
      <DayPicker
        showOutsideDays={showOutsideDays}
        className={cn("p-0", className)}
        classNames={{
          months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
          month: "space-y-4",
          caption: "flex justify-center pt-1 relative items-center",
          caption_label: "text-lg font-medium",
          nav: "space-x-1 flex items-center",
          nav_button: cn(
            buttonVariants({ variant: "outline" }),
            "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100"
          ),
          nav_button_previous: "absolute left-1",
          nav_button_next: "absolute right-1",
          table: "w-full border-collapse space-y-1",
          head_row: "flex",
          head_cell:
            "text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]",
          row: "flex w-full mt-2",
          cell: "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
          day: cn(
            buttonVariants({ variant: "ghost" }),
            "h-9 w-9 p-0 font-normal text-base aria-selected:opacity-100"
          ),
          day_range_end: "day-range-end",
          day_selected:
            "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
          day_today: "bg-accent text-accent-foreground",
          day_outside:
            "day-outside text-muted-foreground opacity-50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground",
          day_disabled: "text-muted-foreground opacity-50",
          day_range_middle:
            "aria-selected:bg-accent aria-selected:text-accent-foreground",
          day_hidden: "invisible",
          ...classNames,
        }}
        components={{
          Caption: ({ displayMonth }) => (
            <div className="flex justify-center pt-1 relative items-center">
              <h2 className="text-lg font-medium">
                <button
                  onClick={handleCaptionClick}
                  className={cn(buttonVariants({ variant: 'ghost' }), 'h-auto font-semibold text-lg')}
                >
                  {new Date(displayMonth).toLocaleString('default', { month: 'long', year: 'numeric' })}
                </button>
              </h2>
              <div className="space-x-1 flex items-center absolute right-1">
                 <button onClick={() => props.onMonthChange?.(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))} className={cn(buttonVariants({ variant: 'outline' }), 'h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100')}><ChevronLeft className="h-4 w-4" /></button>
                 <button onClick={() => props.onMonthChange?.(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))} className={cn(buttonVariants({ variant: 'outline' }), 'h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100')}><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
          ),
          ...props.components,
        }}
        {...props}
      />
    )}

    {currentView === 'months' && (
      <div className="p-3">
        <div className="flex justify-center pt-1 relative items-center mb-4">
          <h2 className="text-lg font-medium">
             <button
                onClick={handleCaptionClick}
                className={cn(buttonVariants({ variant: 'ghost' }), 'h-auto font-semibold text-lg')}
              >
                {currentMonth.getFullYear()}
            </button>
          </h2>
          <div className="space-x-1 flex items-center absolute right-1">
              <button onClick={() => props.onMonthChange?.(new Date(currentMonth.setFullYear(currentMonth.getFullYear() - 1)))} className={cn(buttonVariants({ variant: 'outline' }), 'h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100')}><ChevronLeft className="h-4 w-4" /></button>
              <button onClick={() => props.onMonthChange?.(new Date(currentMonth.setFullYear(currentMonth.getFullYear() + 1)))} className={cn(buttonVariants({ variant: 'outline' }), 'h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100')}><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {months.map((month) => (
            <button
              key={month.getMonth()}
              onClick={() => handleMonthSelect(month)}
              className={cn(buttonVariants({ variant: 'ghost' }), 'w-full')}
            >
              {month.toLocaleString('default', { month: 'long' })}
            </button>
          ))}
        </div>
      </div>
    )}

    {currentView === 'years' && (
      <div className="p-3">
        <h2 className="text-lg text-center font-medium mb-4">
           <button
              onClick={handleCaptionClick}
              className={cn(buttonVariants({ variant: 'ghost' }), 'h-auto font-semibold text-lg')}
            >
              Select a Year
          </button>
        </h2>
        <ScrollArea className="h-64">
          <div className="grid grid-cols-3 gap-2 pr-4">
            {years.map((year) => (
              <button
                key={year}
                onClick={() => handleYearChange(year)}
                className={cn(buttonVariants({ variant: 'ghost' }), 'w-full', {
                  [cn(buttonVariants({ variant: 'default' }))]: year === currentMonth.getFullYear()
                })}
              >
                {year}
              </button>
            ))}
          </div>
        </ScrollArea>
      </div>
    )}
    </>
  )
}
Calendar.displayName = "Calendar"

export { Calendar }

    