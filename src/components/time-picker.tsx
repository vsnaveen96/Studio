
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { format, parse } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Button } from './ui/button';

type TimePickerProps = {
  value: string;
  onChange: (value: string) => void;
  date?: Date;
};

const hours = Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));
const ampm = ['AM', 'PM'];

function TimeColumn({
  items,
  selectedValue,
  onSelect,
  onClose,
}: {
  items: string[];
  selectedValue: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    axis: 'y',
    loop: true,
    align: 'center',
    containScroll: 'trimSnaps',
  });
  
  const [activeIndex, setActiveIndex] = useState(0);

  const handleSelect = useCallback(() => {
    if (!emblaApi) return;
    const newIndex = emblaApi.selectedScrollSnap();
    setActiveIndex(newIndex);
  }, [emblaApi]);

  const handleItemClick = (index: number) => {
    if (!emblaApi) return;
    emblaApi.scrollTo(index);
    onSelect(items[index]);
    onClose();
  };

  useEffect(() => {
    if (emblaApi) {
      emblaApi.on('select', handleSelect);
      const initialIndex = items.findIndex((item) => item === selectedValue);
      if (initialIndex !== -1) {
        emblaApi.scrollTo(initialIndex, true);
        setActiveIndex(initialIndex);
      }
    }
    return () => {
      emblaApi?.off('select', handleSelect);
    };
  }, [emblaApi, selectedValue, items, handleSelect]);
  
  return (
    <div className="h-48 overflow-hidden" ref={emblaRef}>
      <div className="flex h-full flex-col">
        {items.map((item, index) => (
          <div
            key={item}
            className={cn(
              'flex h-1/3 min-h-0 shrink-0 basis-1/3 items-center justify-center text-lg font-light text-muted-foreground transition-all duration-300 cursor-pointer',
              {
                'text-foreground font-semibold scale-110': index === activeIndex,
              }
            )}
            onClick={() => handleItemClick(index)}
          >
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function SegmentPopover({
  trigger,
  items,
  selectedValue,
  onSelect,
}: {
  trigger: React.ReactNode;
  items: string[];
  selectedValue: string;
  onSelect: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="w-24 p-0">
        <TimeColumn items={items} selectedValue={selectedValue} onSelect={onSelect} onClose={() => setIsOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

export default function TimePicker({ value, onChange, date: propDate }: TimePickerProps) {
  const date = propDate || new Date();
  const parsedDate = useMemo(() => parse(value, 'HH:mm', date), [value, date]);
  
  const hour12 = format(parsedDate, 'hh');
  const minute = format(parsedDate, 'mm');
  const period = format(parsedDate, 'aa');

  const handleTimeChange = (newHour: string, newMinute: string, newPeriod: string) => {
    const timeString12hr = `${newHour}:${newMinute} ${newPeriod}`;
    const newDate = parse(timeString12hr, 'hh:mm aa', new Date());
    onChange(format(newDate, 'HH:mm'));
  };

  const segmentClasses = "flex h-10 w-full items-center justify-center rounded-md text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm transition-colors hover:bg-accent";

  return (
    <div className="flex items-center justify-between rounded-md border bg-background p-0.5">
       <SegmentPopover
        trigger={<Button variant="ghost" className={cn(segmentClasses, "flex-1")}>{hour12}</Button>}
        items={hours}
        selectedValue={hour12}
        onSelect={(newHour) => handleTimeChange(newHour, minute, period)}
      />
      <div className="text-xl font-semibold text-foreground">:</div>
       <SegmentPopover
        trigger={<Button variant="ghost" className={cn(segmentClasses, "flex-1")}>{minute}</Button>}
        items={minutes}
        selectedValue={minute}
        onSelect={(newMinute) => handleTimeChange(hour12, newMinute, period)}
      />
      <div className="w-px bg-border h-6 mx-1" />
       <SegmentPopover
        trigger={<Button variant="ghost" className={cn(segmentClasses, "flex-1")}>{period}</Button>}
        items={ampm}
        selectedValue={period}
        onSelect={(newPeriod) => handleTimeChange(hour12, minute, newPeriod)}
      />
    </div>
  );
}
