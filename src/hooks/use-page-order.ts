
'use client';

import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'metro-schedule-page-order';
const DEFAULT_ORDER = ['all', 'daily', 'weekly', 'monthly', 'yearly', "b'day / Anniversary"];

export function usePageOrder() {
  const [pageOrder, setPageOrderState] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const storedOrder = localStorage.getItem(STORAGE_KEY);
      if (storedOrder) {
        const parsedOrder = JSON.parse(storedOrder);
        const storedSet = new Set(parsedOrder);
        const defaultSet = new Set(DEFAULT_ORDER);
        if (storedSet.size === defaultSet.size && [...storedSet].every(item => defaultSet.has(item))) {
          setPageOrderState(parsedOrder);
        } else {
          setPageOrderState(DEFAULT_ORDER);
        }
      } else {
        setPageOrderState(DEFAULT_ORDER);
      }
    } catch (error) {
      console.error('Failed to load page order from localStorage', error);
      setPageOrderState(DEFAULT_ORDER);
    } finally {
      setLoading(false);
    }
  }, []);

  const setPageOrder = useCallback((newOrder: string[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newOrder));
      setPageOrderState(newOrder);
    } catch (error) {
      console.error('Failed to save page order to localStorage', error);
    }
  }, []);

  return { pageOrder, setPageOrder, loading };
}
