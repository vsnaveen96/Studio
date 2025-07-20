
'use client';

import { useState, useMemo, Fragment } from 'react';
import { isThisWeek, isToday, isTomorrow, parseISO } from 'date-fns';
import EventList from '@/components/event-list';
import Pivot from '@/components/pivot';
import { useEvents } from '@/hooks/use-events';
import { usePageOrder } from '@/hooks/use-page-order';
import type { Event } from '@/lib/types';
import { useLabels } from '@/hooks/use-labels';

type SchedulePageContentProps = {
    onEditEvent: (event: Event) => void;
    onDeleteEvent: (eventId: string) => void;
    onViewEvent: (event: Event) => void;
}

export default function SchedulePageContent({ onEditEvent, onDeleteEvent, onViewEvent }: SchedulePageContentProps) {
  const { events, loading: eventsLoading } = useEvents();
  const { labels, loading: labelsLoading } = useLabels();
  const { pageOrder, loading: orderLoading } = usePageOrder();
  const [isNavigating, setIsNavigating] = useState(false);

  const pivotTitles = useMemo(() => pageOrder.map(p => {
    if (p === "b'day / Anniversary") return "b'day / Anniversary";
    return p;
  }), [pageOrder]);

  const filteredEvents = useMemo(() => {
    const weekStartsOn = 1; // Monday
    const pendingEvents = events.filter(e => !e.isCompleted);
    const completedEvents = events.filter(e => e.isCompleted).sort((a,b) => parseISO(b.date).getTime() - parseISO(a.date).getTime());

    const daily = pendingEvents.filter((e) => e.repeat === 'daily').sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    const weekly = pendingEvents.filter((e) => e.repeat === 'weekly').sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    const monthly = pendingEvents.filter((e) => e.repeat === 'monthly').sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    const yearly = pendingEvents.filter((e) => e.repeat === 'yearly').sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    
    const birthdayEvents = pendingEvents.filter(e => e.isBirthday);

    const groupEvents = (eventList: Event[]) => {
      const inDay = eventList
        .filter((e) => {
          const eventDate = parseISO(e.date);
          return isToday(eventDate) || isTomorrow(eventDate);
        })
        .sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

      const thisWeek = eventList
        .filter((e) => {
          const eventDate = parseISO(e.date);
          return isThisWeek(eventDate, { weekStartsOn }) && !isToday(eventDate) && !isTomorrow(eventDate);
        })
        .sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

      const later = eventList
        .filter((e) => {
          const eventDate = parseISO(e.date);
          return !isThisWeek(eventDate, { weekStartsOn }) && !isToday(eventDate) && !isTomorrow(eventDate);
        })
        .sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
        
      return [
        { title: `In Day (${inDay.length})`, events: inDay },
        { title: `This Week (${thisWeek.length})`, events: thisWeek },
        { title: `Later (${later.length})`, events: later },
      ];
    }
    
    const allGrouped = groupEvents(pendingEvents);
    const birthdaysGrouped = groupEvents(birthdayEvents);

    return { all: allGrouped, daily, weekly, monthly, yearly, "b'day / Anniversary": birthdaysGrouped, completed: completedEvents };
  }, [events]);

  const pageComponents: { [key: string]: React.ReactNode } = {
    all: <div className="pb-24"><EventList groupedEvents={filteredEvents.all} labels={labels} onDelete={onDeleteEvent} onEdit={onEditEvent} onView={onViewEvent} isCollapsible /></div>,
    daily: <div className="pb-24"><EventList events={filteredEvents.daily} labels={labels} onDelete={onDeleteEvent} onEdit={onEditEvent} onView={onViewEvent} /></div>,
    weekly: <div className="pb-24"><EventList events={filteredEvents.weekly} labels={labels} onDelete={onDeleteEvent} onEdit={onEditEvent} onView={onViewEvent} /></div>,
    monthly: <div className="pb-24"><EventList events={filteredEvents.monthly} labels={labels} onDelete={onDeleteEvent} onEdit={onEditEvent} onView={onViewEvent} /></div>,
    yearly: <div className="pb-24"><EventList events={filteredEvents.yearly} labels={labels} onDelete={onDeleteEvent} onEdit={onEditEvent} onView={onViewEvent} /></div>,
    "b'day / Anniversary": <div className="pb-24"><EventList groupedEvents={filteredEvents["b'day / Anniversary"]} labels={labels} onDelete={onDeleteEvent} onEdit={onEditEvent} onView={onViewEvent} isCollapsible /></div>,
    completed: <div className="pb-24"><EventList events={filteredEvents.completed} labels={labels} onDelete={onDeleteEvent} onEdit={onEditEvent} onView={onViewEvent} /></div>
  };

  if (eventsLoading || orderLoading || isNavigating || labelsLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="windows-loader">
          <div className="wrapper">
            <span></span>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-hidden">
      <div className="flex-1 min-h-0 animate-content-slide-in opacity-0" style={{ animationFillMode: 'forwards', animationDelay: '0.2s' }}>
          <Pivot titles={pivotTitles}>
             {pageOrder.map((pageKey) => (
                <Fragment key={pageKey}>
                  {pageComponents[pageKey]}
                </Fragment>
              ))}
          </Pivot>
      </div>
    </div>
  );
}
