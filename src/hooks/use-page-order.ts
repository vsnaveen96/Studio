
'use client';

import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'metro-schedule-page-order';
const DEFAULT_ORDER = ['all', 'daily', 'weekly', 'monthly', 'yearly', "b'day / Anniversary"];

export function usePageOrder() {
  const [pageOrder, setPageOrder] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const storedOrder = localStorage.getItem(STORAGE_KEY);
      if (storedOrder) {
        // Basic validation to ensure stored order contains all default pages
        const parsedOrder = JSON.parse(storedOrder);
        const storedSet = new Set(parsedOrder);
        const defaultSet = new Set(DEFAULT_ORDER);
        if (storedSet.size === defaultSet.size && [...storedSet].every(item => defaultSet.has(item))) {
          setPageOrder(parsedOrder);
        } else {
          setPageOrder(DEFAULT_ORDER);
        }
      } else {
        setPageOrder(DEFAULT_ORDER);
      }
    } catch (error) {
      console.error('Failed to load page order from localStorage', error);
      setPageOrder(DEFAULT_ORDER);
    } finally {
      setLoading(false);
    }
  }, []);

  const saveOrder = useCallback((newOrder: string[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newOrder));
      setPageOrder(newOrder);
    } catch (error) {
      console.error('Failed to save page order to localStorage', error);
    }
  }, []);

  const movePageUp = useCallback((index: number) => {
    if (index === 0) return;
    const newOrder = [...pageOrder];
    const [movedItem] = newOrder.splice(index, 1);
    newOrder.splice(index - 1, 0, movedItem);
    saveOrder(newOrder);
  }, [pageOrder, saveOrder]);

  const movePageDown = useCallback((index: number) => {
    if (index === pageOrder.length - 1) return;
    const newOrder = [...pageOrder];
    const [movedItem] = newOrder.splice(index, 1);
    newOrder.splice(index + 1, 0, movedItem);
    saveOrder(newOrder);
  }, [pageOrder, saveOrder]);


  return { pageOrder, movePageUp, movePageDown, loading };
}
