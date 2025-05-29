
"use client";

import type { ReactNode } from "react";
import React, { createContext, useEffect, useState, useCallback, useContext } from "react";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, update } from "firebase/database";
import type { SiteSettings } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth"; 

interface SiteSettingsContextType {
  settings: SiteSettings | null;
  loadingSettings: boolean;
  updateLogoUrl: (newLogoUrl: string) => Promise<void>;
  updateGoogleDriveDocFolderUrl: (newFolderUrl: string) => Promise<void>; // Added
}

export const SiteSettingsContext = createContext<SiteSettingsContextType | undefined>(undefined);

const DEFAULT_SITE_SETTINGS: SiteSettings = {
  logoUrl: null,
  googleDriveDocFolderUrl: null,
};

export const SiteSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<SiteSettings | null>(DEFAULT_SITE_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const { toast } = useToast();
  const { loading: authLoading, currentUser } = useAuth();

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    if (authLoading) {
      setLoadingSettings(true);
      return;
    }
    
    const settingsRef = dbRef(db, 'site_settings');
    unsubscribe = onValue(settingsRef, (snapshot) => {
      if (snapshot.exists()) {
        setSettings(snapshot.val() as SiteSettings);
      } else {
        setSettings(DEFAULT_SITE_SETTINGS); 
      }
      setLoadingSettings(false);
    }, (error: any) => {
      console.error("SiteSettingsContext: Error fetching site settings:", error);
      if (error.code === 'PERMISSION_DENIED' && !currentUser) { 
        console.warn("SiteSettingsContext: Permission denied for public read of site_settings. Logo might not appear on login page.");
      } else if (error.code === 'PERMISSION_DENIED' && currentUser) {
        toast({
          title: "Access Denied",
          description: "You don't have permission to read site settings.",
          variant: "destructive"
        });
      } else {
        toast({
          title: "Error Loading Site Settings",
          description: `Could not load site settings: ${error.message || 'Unknown error'}.`,
          variant: "destructive"
        });
      }
      setSettings(DEFAULT_SITE_SETTINGS); 
      setLoadingSettings(false);
    });

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [authLoading, currentUser, toast]);

  const updateLogoUrl = useCallback(async (newLogoUrl: string) => {
    const updates: Partial<SiteSettings> = { logoUrl: newLogoUrl.trim() === "" ? null : newLogoUrl.trim() };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating site logo:", error);
      toast({ title: "Error Updating Logo", description: `Failed to update logo: ${error.message}`, variant: "destructive" });
      throw error; 
    }
  }, [toast]);

  const updateGoogleDriveDocFolderUrl = useCallback(async (newFolderUrl: string) => {
    const updates: Partial<SiteSettings> = { googleDriveDocFolderUrl: newFolderUrl.trim() === "" ? null : newFolderUrl.trim() };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating Google Drive folder URL:", error);
      toast({ title: "Error Updating Drive URL", description: `Failed to update Google Drive folder URL: ${error.message}`, variant: "destructive" });
      throw error;
    }
  }, [toast]);

  return (
    <SiteSettingsContext.Provider value={{ settings, loadingSettings, updateLogoUrl, updateGoogleDriveDocFolderUrl }}>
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
