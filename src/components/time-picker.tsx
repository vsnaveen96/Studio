
'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { format, parse } from 'date-fns';
import { cn } from '@/lib/utils';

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
  loop = true,
}: {
  items: string[];
  selectedValue: string;
  onSelect: (value: string) => void;
  loop?: boolean;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    axis: 'y',
    loop: loop,
    align: 'center',
    containScroll: 'trimSnaps',
  });

  const [activeIndex, setActiveIndex] = useState(0);

  const handleSelect = useCallback(() => {
    if (!emblaApi) return;
    const newIndex = emblaApi.selectedScrollSnap();
    onSelect(items[newIndex]);
  }, [emblaApi, onSelect, items]);
  
  const updateActiveIndex = useCallback(() => {
     if (!emblaApi) return;
     setActiveIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (emblaApi) {
      const initialIndex = items.findIndex((item) => item === selectedValue);
      if (initialIndex !== -1 && initialIndex !== emblaApi.selectedScrollSnap()) {
        emblaApi.scrollTo(initialIndex, true); // instant scroll
        setActiveIndex(initialIndex);
      }
      emblaApi.on('select', handleSelect);
      emblaApi.on('scroll', updateActiveIndex);
      emblaApi.on('resize', updateActiveIndex);

    }
    return () => {
      emblaApi?.off('select', handleSelect);
      emblaApi?.off('scroll', updateActiveIndex);
      emblaApi?.off('resize', updateActiveIndex);
    };
  }, [emblaApi, selectedValue, items, handleSelect, updateActiveIndex]);

  return (
    <div className="h-full overflow-hidden flex-1" ref={emblaRef}>
      <div className="flex h-full flex-col touch-none" style={{ transition: 'transform 0.2s ease-out' }}>
        {items.map((item, index) => (
          <div
            key={item}
            className={cn(
              'flex h-12 min-h-0 shrink-0 basis-full items-center justify-center text-lg font-light text-muted-foreground transition-all duration-200',
              {
                'text-foreground font-semibold': index === activeIndex,
              }
            )}
            onClick={() => emblaApi?.scrollTo(index)}
          >
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TimePicker({ value, onChange, date: propDate }: TimePickerProps) {
  const date = propDate || new Date();
  
  const parsedDate = useMemo(() => parse(value, 'HH:mm', date), [value, date]);
  
  const [hour, setHour] = useState(() => format(parsedDate, 'hh'));
  const [minute, setMinute] = useState(() => format(parsedDate, 'mm'));
  const [period, setPeriod] = useState(() => format(parsedDate, 'aa').toUpperCase());

  useEffect(() => {
    const newParsedDate = parse(value, 'HH:mm', date);
    setHour(format(newParsedDate, 'hh'));
    setMinute(format(newParsedDate, 'mm'));
    setPeriod(format(newParsedDate, 'aa').toUpperCase());
  }, [value, date]);

  const handleTimeChange = (newHour: string, newMinute: string, newPeriod: string) => {
    const timeString12hr = `${newHour}:${newMinute} ${newPeriod}`;
    const newDate = parse(timeString12hr, 'hh:mm aa', new Date());
    onChange(format(newDate, 'HH:mm'));
  };

  const handleHourChange = (newHour: string) => {
    setHour(newHour);
    handleTimeChange(newHour, minute, period);
  };
  
  const handleMinuteChange = (newMinute: string) => {
    setMinute(newMinute);
    handleTimeChange(hour, newMinute, period);
  };
  
  const handlePeriodChange = (newPeriod: string) => {
    setPeriod(newPeriod);
    handleTimeChange(hour, minute, newPeriod);
  };


  return (
    <div className="flex items-center justify-between rounded-md border bg-background p-0 h-10">
      <div className="h-full flex-1 relative flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 h-full w-full">
           <TimeColumn items={hours} selectedValue={hour} onSelect={handleHourChange} />
        </div>
      </div>
      <div className="text-xl font-semibold text-foreground self-center h-full flex items-center">:</div>
       <div className="h-full flex-1 relative flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 h-full w-full">
            <TimeColumn items={minutes} selectedValue={minute} onSelect={handleMinuteChange} />
        </div>
      </div>
      <div className="w-px bg-border h-full mx-1" />
      <div className="h-full flex-1 relative flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 h-full w-full">
          <TimeColumn items={ampm} selectedValue={period} onSelect={handlePeriodChange} loop={false} />
        </div>
      </div>
    </div>
  );
}
