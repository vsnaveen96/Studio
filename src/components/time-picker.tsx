
'use client';

import React,  { useState, useEffect, useCallback, useMemo } from 'react';
import useEmblaCarousel, { UseEmblaCarouselType } from 'embla-carousel-react';
import { cn } from '@/lib/utils';

type TimePickerProps = {
  value: string;
  onChange: (value: string) => void;
};

const hours = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));

function TimeColumn({
  items,
  selectedValue,
  onSelect,
}: {
  items: string[];
  selectedValue: string;
  onSelect: (value: string) => void;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    axis: 'y',
    loop: true,
    align: 'center',
    containScroll: 'trimSnaps',
    dragFree: true,
  });

  const [activeIndex, setActiveIndex] = useState(0);

  const handleSelect = useCallback(() => {
    if (!emblaApi) return;
    const newIndex = emblaApi.selectedScrollSnap();
    setActiveIndex(newIndex);
    onSelect(items[newIndex]);
  }, [emblaApi, items, onSelect]);

  useEffect(() => {
    if (emblaApi) {
      emblaApi.on('select', handleSelect);
      const initialIndex = items.findIndex((item) => item === selectedValue);
      if(initialIndex !== -1) {
        emblaApi.scrollTo(initialIndex, true);
        setActiveIndex(initialIndex);
      }
    }
    return () => {
      emblaApi?.off('select', handleSelect);
    };
  }, [emblaApi, selectedValue, items, handleSelect]);

  return (
    <div className="h-40 overflow-hidden" ref={emblaRef}>
      <div className="flex h-full flex-col">
        {items.map((item, index) => (
          <div
            key={item}
            className={cn(
              'flex h-1/3 min-h-0 shrink-0 basis-1/3 items-center justify-center text-4xl font-light text-muted-foreground transition-all duration-300',
              {
                'text-foreground font-semibold scale-110': index === activeIndex,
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

export default function TimePicker({ value, onChange }: TimePickerProps) {
  const [hour, minute] = useMemo(() => value.split(':'), [value]);

  const handleHourChange = useCallback((newHour: string) => {
    onChange(`${newHour}:${minute}`);
  }, [minute, onChange]);

  const handleMinuteChange = useCallback((newMinute: string) => {
    onChange(`${hour}:${newMinute}`);
  }, [hour, onChange]);

  return (
    <div className="flex items-center justify-center rounded-md border bg-background p-2">
      <div className="flex-1">
        <TimeColumn items={hours} selectedValue={hour} onSelect={handleHourChange} />
      </div>
      <div className="px-2 text-4xl font-semibold text-foreground">:</div>
      <div className="flex-1">
        <TimeColumn items={minutes} selectedValue={minute} onSelect={handleMinuteChange} />
      </div>
    </div>
  );
}
