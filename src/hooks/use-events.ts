'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Event } from '@/lib/types';

const STORAGE_KEY = 'metro-schedule-events';

export function useEvents() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const storedEvents = localStorage.getItem(STORAGE_KEY);
      if (storedEvents) {
        setEvents(JSON.parse(storedEvents));
      }
    } catch (error) {
      console.error('Failed to load events from localStorage', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const saveEvents = useCallback((updatedEvents: Event[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedEvents));
      setEvents(updatedEvents);
    } catch (error) {
      console.error('Failed to save events to localStorage', error);
    }
  }, []);

  const addEvent = useCallback((newEvent: Omit<Event, 'id'>) => {
    const eventWithId = { ...newEvent, id: crypto.randomUUID() };
    const updatedEvents = [...events, eventWithId];
    saveEvents(updatedEvents);
  }, [events, saveEvents]);

  const deleteEvent = useCallback((eventId: string) => {
    const updatedEvents = events.filter((event) => event.id !== eventId);
    saveEvents(updatedEvents);
  }, [events, saveEvents]);

  const updateEvent = useCallback((updatedEvent: Event) => {
    const updatedEvents = events.map((event) =>
      event.id === updatedEvent.id ? updatedEvent : event
    );
    saveEvents(updatedEvents);
  }, [events, saveEvents]);

  return { events, addEvent, deleteEvent, updateEvent, loading };
}
