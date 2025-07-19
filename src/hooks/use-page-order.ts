'use client';

import { useState, useEffect, useCallback } from 'react';
import { getDatabase, ref, onValue, set } from 'firebase/database';
import { database } from '@/lib/firebase';

const DEFAULT_ORDER = ['all', 'daily', 'weekly', 'monthly', 'yearly', "b'day / Anniversary"];

const getUserId = () => {
  if (typeof window === 'undefined') return 'default-user';
  let userId = localStorage.getItem('metro-schedule-userId');
  if (!userId) {
    userId = crypto.randomUUID();
    localStorage.setItem('metro-schedule-userId', userId);
  }
  return userId;
};


export function usePageOrder() {
  const [pageOrder, setPageOrderState] = useState<string[]>(DEFAULT_ORDER);
  const [loading, setLoading] = useState(true);
  const userId = getUserId();

  useEffect(() => {
    if (!userId || !database) {
      setLoading(false);
      return;
    }

    const pageOrderRef = ref(database, `users/${userId}/pageOrder`);
    
    const unsubscribe = onValue(pageOrderRef, (snapshot) => {
      const storedOrder = snapshot.val();
      if (storedOrder) {
        const storedSet = new Set(storedOrder);
        const defaultSet = new Set(DEFAULT_ORDER);
         if (storedSet.size === defaultSet.size && [...storedSet].every(item => defaultSet.has(item))) {
          setPageOrderState(storedOrder);
        } else {
          setPageOrderState(DEFAULT_ORDER);
          set(pageOrderRef, DEFAULT_ORDER);
        }
      } else {
        setPageOrderState(DEFAULT_ORDER);
      }
      setLoading(false);
    }, (error) => {
      console.error("Firebase read failed: " + error.message);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userId]);

  const setPageOrder = useCallback((newOrder: string[]) => {
    if (!userId || !database) return;
    try {
      const pageOrderRef = ref(database, `users/${userId}/pageOrder`);
      set(pageOrderRef, newOrder);
      // The onValue listener will update the state
    } catch (error) {
      console.error('Failed to save page order to Firebase', error);
    }
  }, [userId]);

  return { pageOrder, setPageOrder, loading };
}
