'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';

type PivotProps = {
  titles: string[];
  children: React.ReactNode;
};

export default function Pivot({ titles, children }: PivotProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const isClicking = useRef(false);
  const scrollTimeout = useRef<NodeJS.Timeout | null>(null);

  const handleScroll = useCallback(() => {
    if (isClicking.current) return;
    const scrollLeft = contentRef.current?.scrollLeft || 0;
    const width = contentRef.current?.clientWidth || 0;

    if (width > 0) {
      const newIndex = Math.round(scrollLeft / width);
      if (newIndex !== activeIndex) {
        setActiveIndex(newIndex);
      }
    }

    if (headerRef.current) {
      // Parallax effect - increased multiplier for a more pronounced effect
      headerRef.current.style.transform = `translateX(-${scrollLeft * 0.5}px)`;
    }
  }, [activeIndex]);

  const handleTitleClick = (index: number) => {
    isClicking.current = true;
    setActiveIndex(index);
    const contentEl = contentRef.current;
    if (contentEl) {
      contentEl.scrollTo({
        left: contentEl.clientWidth * index,
        behavior: 'smooth',
      });
    }

    if (scrollTimeout.current) {
        clearTimeout(scrollTimeout.current);
    }
    // A bit longer than typical smooth scroll to prevent scroll jank
    scrollTimeout.current = setTimeout(() => {
        isClicking.current = false;
    }, 600); 
  };

  useEffect(() => {
    const activeTitleEl = headerRef.current?.querySelector(`[data-index="${activeIndex}"]`) as HTMLElement;
    if (activeTitleEl) {
      activeTitleEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [activeIndex]);

  return (
    <div className="flex flex-col h-full w-full overflow-hidden">
      {/* Pivot Header */}
      <div className="overflow-x-auto whitespace-nowrap no-scrollbar pl-4">
        <div ref={headerRef} className="inline-block transition-transform duration-500 ease-out">
          {titles.map((title, index) => (
            <button
              key={title}
              data-index={index}
              onClick={() => handleTitleClick(index)}
              className={cn(
                'text-4xl font-light lowercase mr-6 pb-2 transition-all duration-300',
                activeIndex === index ? 'text-foreground font-semibold scale-110' : 'text-muted-foreground/60'
              )}
            >
              {title}
            </button>
          ))}
        </div>
      </div>

      {/* Pivot Content */}
      <div
        ref={contentRef}
        onScroll={handleScroll}
        className="flex-1 flex w-full overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar"
      >
        {React.Children.map(children, (child, index) => (
          <div key={index} className="w-full flex-shrink-0 snap-start overflow-y-auto no-scrollbar">
            {child}
          </div>
        ))}
      </div>
    </div>
  );
}
