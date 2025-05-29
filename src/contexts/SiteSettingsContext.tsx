
"use client";

import type { ReactNode } from "react";
import React, { createContext, useEffect, useState, useCallback, useContext } from "react";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, update } from "firebase/database";
import type { SiteSettings } from "@/types";
import { useToast } from "@/hooks/use-toast";

interface SiteSettingsContextType {
  settings: SiteSettings | null;
  loadingSettings: boolean;
  updateLogoUrl: (newLogoUrl: string) => Promise<void>;
}

export const SiteSettingsContext = createContext<SiteSettingsContextType | undefined>(undefined);

export const SiteSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const settingsRef = dbRef(db, 'site_settings');
    const unsubscribe = onValue(settingsRef, (snapshot) => {
      if (snapshot.exists()) {
        setSettings(snapshot.val() as SiteSettings);
      } else {
        setSettings({ logoUrl: null }); // Default if nothing in DB
      }
      setLoadingSettings(false);
    }, (error: any) => {
      console.error("Error fetching site settings:", error);
      if (error.code === 'PERMISSION_DENIED') {
        toast({
          title: "Access Denied",
          description: "You do not have permission to access site settings. Please check Firebase rules.",
          variant: "destructive",
          duration: Infinity,
        });
      } else {
        toast({
          title: "Error Loading Settings",
          description: "Could not load site settings.",
          variant: "destructive"
        });
      }
      setSettings({ logoUrl: null });
      setLoadingSettings(false);
    });

    return () => unsubscribe();
  }, [toast]);

  const updateLogoUrl = useCallback(async (newLogoUrl: string) => {
    const updates: Partial<SiteSettings> = { logoUrl: newLogoUrl.trim() === "" ? null : newLogoUrl.trim() };
    try {
      await update(dbRef(db, 'site_settings'), updates);
      // The onValue listener will update the local 'settings' state automatically.
      // Toast moved to page level for more specific success/failure messages
    } catch (error: any) {
      console.error("Error updating site logo:", error);
      toast({ title: "Error Updating Logo", description: `Failed to update logo: ${error.message}`, variant: "destructive" });
      throw error; 
    }
  }, [toast]);

  return (
    <SiteSettingsContext.Provider value={{ settings, loadingSettings, updateLogoUrl }}>
      {children}
    </SiteSettingsContext.Provider>
  );
};

export const useSiteSettings = () => {
  const context = useContext(SiteSettingsContext);
  if (context === undefined) {
    throw new Error("useSiteSettings must be used within a SiteSettingsProvider");
  }
  return context;
};
