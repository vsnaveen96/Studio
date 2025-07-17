'use client';

import { useState, useMemo } from 'react';
import { isThisWeek, isToday, isTomorrow, parseISO } from 'date-fns';
import { Plus, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import AddEventForm from '@/components/add-event-form';
import EventList from '@/components/event-list';
import Pivot from '@/components/pivot';
import { useEvents } from '@/hooks/use-events';
import type { Event } from '@/lib/types';

export default function MetroSchedulePage() {
  const { events, addEvent, deleteEvent, updateEvent, loading } = useEvents();
  const [isSheetOpen, setSheetOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);

  const pivotTitles = ['all', 'daily', 'weekly', 'monthly', 'yearly'];

  const handleEditClick = (event: Event) => {
    setEditingEvent(event);
    setSheetOpen(true);
  };

  const handleAddClick = () => {
    setEditingEvent(null);
    setSheetOpen(true);
  };
  
  const handleSheetOpenChange = (open: boolean) => {
    if (!open) {
      setEditingEvent(null);
    }
    setSheetOpen(open);
  }

  const filteredEvents = useMemo(() => {
    const now = new Date();
    const weekStartsOn = 1; // Monday

    const daily = events.filter((e) => e.repeat === 'daily').sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    const weekly = events.filter((e) => e.repeat === 'weekly').sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    const monthly = events.filter((e) => e.repeat === 'monthly').sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());
    const yearly = events.filter((e) => e.repeat === 'yearly').sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

    const inDay = events
      .filter((e) => {
        const eventDate = parseISO(e.date);
        return isToday(eventDate) || isTomorrow(eventDate)
      })
      .sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

    const thisWeek = events
      .filter((e) => {
        const eventDate = parseISO(e.date);
        return isThisWeek(eventDate, { weekStartsOn }) && !isToday(eventDate) && !isTomorrow(eventDate);
       })
      .sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

    const later = events
      .filter((e) => {
        const eventDate = parseISO(e.date);
        return !isToday(eventDate) && !isTomorrow(eventDate) && !isThisWeek(eventDate, { weekStartsOn });
      })
       .sort((a,b) => parseISO(a.date).getTime() - parseISO(b.date).getTime());

    const allGrouped = [
      { title: `In Day (${inDay.length})`, events: inDay },
      { title: `This Week (${thisWeek.length})`, events: thisWeek },
      { title: `Later (${later.length})`, events: later },
    ];

    return { all: allGrouped, daily, weekly, monthly, yearly };
  }, [events]);

  const handleEventSubmit = (eventData: Omit<Event, 'id'>) => {
    if (editingEvent) {
      updateEvent({ ...eventData, id: editingEvent.id });
    } else {
      addEvent(eventData);
    }
    setSheetOpen(false);
    setEditingEvent(null);
  };

  return (
    <main className="flex flex-col h-screen bg-background text-foreground overflow-hidden">
      <header className="flex items-center justify-between p-4 pt-8">
        <h1 className="text-5xl font-normal lowercase text-foreground/80 pl-2">schedule</h1>
      </header>
      <div className="flex-1 min-h-0">
        {loading ? (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="w-12 h-12 animate-spin text-accent" />
            </div>
        ) : (
            <Pivot titles={pivotTitles}>
                <div className="pb-24"><EventList groupedEvents={filteredEvents.all} onDelete={deleteEvent} onUpdate={updateEvent} onEdit={handleEditClick} isCollapsible /></div>
                <div className="pb-24"><EventList events={filteredEvents.daily} onDelete={deleteEvent} onUpdate={updateEvent} onEdit={handleEditClick} /></div>
                <div className="pb-24"><EventList events={filteredEvents.weekly} onDelete={deleteEvent} onUpdate={updateEvent} onEdit={handleEditClick} /></div>
                <div className="pb-24"><EventList events={filteredEvents.monthly} onDelete={deleteEvent} onUpdate={updateEvent} onEdit={handleEditClick} /></div>
                <div className="pb-24"><EventList events={filteredEvents.yearly} onDelete={deleteEvent} onUpdate={updateEvent} onEdit={handleEditClick} /></div>
            </Pivot>
        )}
      </div>

       <Sheet open={isSheetOpen} onOpenChange={handleSheetOpenChange}>
          <SheetTrigger asChild>
            <Button size="icon" className="fixed bottom-6 right-6 w-16 h-16 rounded-full shadow-lg bg-black text-white hover:bg-black/80" onClick={handleAddClick}>
              <Plus className="w-10 h-10" />
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[90vh] flex flex-col">
            <SheetHeader className="p-4">
              <SheetTitle className="text-4xl font-light lowercase">{editingEvent ? 'edit event' : 'add event'}</SheetTitle>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-4 pb-4">
              <AddEventForm onEventSubmit={handleEventSubmit} eventToEdit={editingEvent} />
            </div>
          </SheetContent>
        </Sheet>
    </main>
  );
}
