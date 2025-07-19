
"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker, DropdownProps } from "react-day-picker"
import { format } from "date-fns"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  const [currentView, setCurrentView] = React.useState<'days' | 'months' | 'years'>('days');
  const [displayDate, setDisplayDate] = React.useState(props.month || new Date());
  
  const fromYear = props.fromYear || new Date().getFullYear() - 100;
  const toYear = props.toYear || new Date().getFullYear() + 10;
  
  // Create a 12-year grid for year selection
  const startOfGridYear = Math.floor(displayDate.getFullYear() / 12) * 12;
  const years = Array.from({ length: 12 }, (_, i) => startOfGridYear + i);

  const months = Array.from({ length: 12 }, (_, i) => {
    const monthDate = new Date(displayDate);
    monthDate.setMonth(i);
    return monthDate;
  });
  
  const handleYearSelect = (year: number) => {
    const newDisplayDate = new Date(displayDate);
    newDisplayDate.setFullYear(year);
    setDisplayDate(newDisplayDate);
    setCurrentView('months');
  };

  const handleMonthSelect = (month: Date) => {
    setDisplayDate(month);
    setCurrentView('days');
    if (props.onMonthChange) {
      props.onMonthChange(month);
    }
  }

  const handleCaptionClick = () => {
    if (currentView === 'days') {
      setCurrentView('years');
    } else {
      setCurrentView('days');
    }
  }

  const handlePrevClick = () => {
    let newDate;
    if (currentView === 'days') {
      newDate = new Date(displayDate.setMonth(displayDate.getMonth() - 1));
    } else if (currentView === 'months') {
      newDate = new Date(displayDate.setFullYear(displayDate.getFullYear() - 1));
    } else { // years
      newDate = new Date(displayDate.setFullYear(displayDate.getFullYear() - 12));
    }
    setDisplayDate(newDate);
    if(props.onMonthChange && currentView === 'days') props.onMonthChange(newDate);
  };

  const handleNextClick = () => {
    let newDate;
    if (currentView === 'days') {
      newDate = new Date(displayDate.setMonth(displayDate.getMonth() + 1));
    } else if (currentView === 'months') {
      newDate = new Date(displayDate.setFullYear(displayDate.getFullYear() + 1));
    } else { // years
      newDate = new Date(displayDate.setFullYear(displayDate.getFullYear() + 12));
    }
    setDisplayDate(newDate);
    if(props.onMonthChange && currentView === 'days') props.onMonthChange(newDate);
  };


  if (currentView === 'years') {
    return (
      <div className={cn("p-3 bg-background", className)}>
        <div className="flex justify-between items-center relative mb-4">
          <button onClick={handlePrevClick} className={cn(buttonVariants({ variant: 'ghost' }), 'h-8 w-8 p-0')}><ChevronLeft className="h-5 w-5" /></button>
          <h2 className="text-xl font-semibold lowercase">
            {startOfGridYear} - {startOfGridYear + 11}
          </h2>
          <button onClick={handleNextClick} className={cn(buttonVariants({ variant: 'ghost' }), 'h-8 w-8 p-0')}><ChevronRight className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {years.map((year) => (
            <button
              key={year}
              onClick={() => handleYearSelect(year)}
              className={cn(buttonVariants({ variant: 'ghost' }), 'h-16 text-base', {
                "bg-accent text-accent-foreground": year === displayDate.getFullYear()
              })}
            >
              {year}
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (currentView === 'months') {
    return (
      <div className={cn("p-3 bg-background", className)}>
        <div className="flex justify-between items-center relative mb-4">
          <button onClick={handlePrevClick} className={cn(buttonVariants({ variant: 'ghost' }), 'h-8 w-8 p-0')}><ChevronLeft className="h-5 w-5" /></button>
          <h2 className="text-xl font-semibold lowercase cursor-pointer" onClick={() => setCurrentView('years')}>
            {displayDate.getFullYear()}
          </h2>
          <button onClick={handleNextClick} className={cn(buttonVariants({ variant: 'ghost' }), 'h-8 w-8 p-0')}><ChevronRight className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {months.map((month) => (
            <button
              key={month.getMonth()}
              onClick={() => handleMonthSelect(month)}
              className={cn(buttonVariants({ variant: 'ghost' }), 'h-16 text-base lowercase', {
                "bg-accent text-accent-foreground": month.getMonth() === displayDate.getMonth()
              })}
            >
              {format(month, 'MMM')}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <DayPicker
      month={displayDate}
      onMonthChange={(month) => {
        setDisplayDate(month);
        if (props.onMonthChange) {
            props.onMonthChange(month);
        }
      }}
      showOutsideDays={showOutsideDays}
      className={cn("p-3 bg-background", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        caption: "flex justify-between items-center relative mb-4",
        nav: "space-x-1 flex items-center",
        nav_button: cn(
          buttonVariants({ variant: "ghost" }),
          "h-8 w-8 p-0"
        ),
        nav_button_previous: "absolute left-0",
        nav_button_next: "absolute right-0",
        table: "w-full border-collapse space-y-1",
        head_row: "flex",
        head_cell:
          "text-muted-foreground rounded-md w-10 font-normal text-sm",
        row: "flex w-full mt-2",
        cell: "h-10 w-10 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
        day: cn(
          buttonVariants({ variant: "ghost" }),
          "h-10 w-10 p-0 font-normal text-base aria-selected:opacity-100"
        ),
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
          <div className="flex justify-between items-center relative mb-4">
              <button onClick={handlePrevClick} className={cn(buttonVariants({ variant: 'ghost' }), 'h-8 w-8 p-0')}><ChevronLeft className="h-5 w-5" /></button>
            <button
              onClick={handleCaptionClick}
              className={cn(buttonVariants({ variant: 'ghost' }), 'h-auto text-xl lowercase px-4')}
            >
              {format(displayMonth, 'MMMM yyyy')}
            </button>
             <button onClick={handleNextClick} className={cn(buttonVariants({ variant: 'ghost' }), 'h-8 w-8 p-0')}><ChevronRight className="h-5 w-5" /></button>
          </div>
        ),
        ...props.components,
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
