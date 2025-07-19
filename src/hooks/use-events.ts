'use client';

import { useState, useEffect, useCallback } from 'react';
import { getDatabase, ref, onValue, set, push, remove as firebaseRemove } from 'firebase/database';
import type { Event } from '@/lib/types';
import { database } from '@/lib/firebase';

const getUserId = () => {
  if (typeof window === 'undefined') return 'default-user';
  let userId = localStorage.getItem('metro-schedule-userId');
  if (!userId) {
    userId = crypto.randomUUID();
    localStorage.setItem('metro-schedule-userId', userId);
  }
  return userId;
};

export function useEvents() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const userId = getUserId();

  useEffect(() => {
    if (!userId || !database) {
      setLoading(false);
      return;
    }
    
    const eventsRef = ref(database, `users/${userId}/events`);
    
    const unsubscribe = onValue(eventsRef, (snapshot) => {
      const data = snapshot.val();
      const eventsArray: Event[] = data
        ? Object.entries(data).map(([id, value]) => ({
            id,
            ...(value as Omit<Event, 'id'>),
          }))
        : [];
      setEvents(eventsArray);
      setLoading(false);
    }, (error) => {
      console.error("Firebase read failed: " + error.message);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userId]);

  const addEvent = useCallback(async (newEvent: Omit<Event, 'id'>) => {
    try {
      const eventsRef = ref(database, `users/${userId}/events`);
      const newEventRef = push(eventsRef);
      await set(newEventRef, newEvent);
    } catch (error) {
      console.error('Failed to add event to Firebase', error);
    }
  }, [userId]);

  const deleteEvent = useCallback(async (eventId: string) => {
    try {
      const eventRef = ref(database, `users/${userId}/events/${eventId}`);
      await firebaseRemove(eventRef);
    } catch (error) {
      console.error('Failed to delete event from Firebase', error);
    }
  }, [userId]);

  const updateEvent = useCallback(async (updatedEvent: Event) => {
    try {
      const { id, ...eventData } = updatedEvent;
      const eventRef = ref(database, `users/${userId}/events/${id}`);
      await set(eventRef, eventData);
    } catch (error) {
      console.error('Failed to update event in Firebase', error);
    }
  }, [userId]);

  return { events, addEvent, deleteEvent, updateEvent, loading };
}
