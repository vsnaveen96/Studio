
"use client";

import type { ReactNode } from "react";
import React, { createContext, useEffect, useState, useCallback, useContext } from "react";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, update } from "firebase/database";
import type { SiteSettings } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth"; // Import useAuth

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
  const { loading: authLoading } = useAuth(); // Only need authLoading here for initial setup

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    if (authLoading) {
      // Still waiting for authentication state to potentially resolve,
      // but we might be able to fetch public settings sooner if rules allow.
      // However, to keep it simple and avoid attaching listener multiple times,
      // we wait for authLoading to be false.
      setLoadingSettings(true);
      return;
    }

    // At this point, authLoading is false. Attempt to fetch settings.
    // The Firebase rule for /site_settings/.read needs to be `true` for this to work for unauthenticated users.
    // console.log("SiteSettingsContext: Auth resolved. Attaching listener for site_settings.");
    const settingsRef = dbRef(db, 'site_settings');
    unsubscribe = onValue(settingsRef, (snapshot) => {
      if (snapshot.exists()) {
        setSettings(snapshot.val() as SiteSettings);
      } else {
        // console.log("SiteSettingsContext: No site_settings found in DB, using default.");
        setSettings({ logoUrl: null }); // Default if nothing in DB
      }
      setLoadingSettings(false);
    }, (error: any) => {
      console.error("SiteSettingsContext: Error fetching site settings:", error);
      // Do not show permission denied toast here if it's for an unauthenticated user trying to read public settings
      // as it might be expected if rules are not public for some reason.
      if (error.code !== 'PERMISSION_DENIED') { // Only show toast for unexpected errors
        toast({
          title: "Error Loading Site Settings",
          description: `Could not load site settings: ${error.message || 'Unknown error'}.`,
          variant: "destructive"
        });
      } else {
        console.warn("SiteSettingsContext: Permission denied fetching site settings. Ensure rules allow public read for login page logo.");
      }
      setSettings({ logoUrl: null }); // Fallback on error
      setLoadingSettings(false);
    });

    return () => {
      if (unsubscribe) {
        // console.log("SiteSettingsContext: Unsubscribing from site_settings listener.");
        unsubscribe();
      }
    };
  }, [authLoading, toast]); // Depend only on authLoading

  const updateLogoUrl = useCallback(async (newLogoUrl: string) => {
    // The check for CEO authorization is performed in the Page component before this is called.
    // Firebase rules will enforce write permissions on the backend.
    const updates: Partial<SiteSettings> = { logoUrl: newLogoUrl.trim() === "" ? null : newLogoUrl.trim() };
    try {
      await update(dbRef(db, 'site_settings'), updates);
      // Toast for success is handled in the page component
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating site logo:", error);
      toast({ title: "Error Updating Logo", description: `Failed to update logo: ${error.message}`, variant: "destructive" });
      throw error; // Re-throw to allow page component to handle if needed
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
