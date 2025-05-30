
"use client";

import type { ReactNode } from "react";
import React, { createContext, useEffect, useState, useCallback, useContext } from "react";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, update } from "firebase/database";
import type { SiteSettings, NotificationSetting } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth"; 
import { DEFAULT_NOTIFICATION_SETTINGS } from "@/lib/mock-data"; // Import defaults

interface SiteSettingsContextType {
  settings: SiteSettings | null;
  loadingSettings: boolean;
  updateLogoUrl: (newLogoUrl: string) => Promise<void>;
  updateGoogleDriveDocFolderUrl: (newFolderUrl: string) => Promise<void>;
  updateAppsScriptWebAppUrl: (newUrl: string) => Promise<void>;
  updateNotificationSettings: (newSettings: NotificationSetting[]) => Promise<void>;
}

export const SiteSettingsContext = createContext<SiteSettingsContextType | undefined>(undefined);

const INITIAL_SITE_SETTINGS: SiteSettings = {
  logoUrl: null,
  googleDriveDocFolderUrl: null,
  appsScriptWebAppUrl: null,
  notificationSettings: DEFAULT_NOTIFICATION_SETTINGS,
};

export const SiteSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<SiteSettings | null>(INITIAL_SITE_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const { toast } = useToast();
  const { loading: authLoading } = useAuth();

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    if (authLoading) {
      setLoadingSettings(true);
      return;
    }
    
    const settingsRef = dbRef(db, 'site_settings');
    unsubscribe = onValue(settingsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        setSettings({
            ...INITIAL_SITE_SETTINGS, // Ensure all keys from default exist
            ...data, // Override with DB values
            notificationSettings: data.notificationSettings || DEFAULT_NOTIFICATION_SETTINGS, // Ensure defaults if not in DB
        });
      } else {
        setSettings(INITIAL_SITE_SETTINGS); 
      }
      setLoadingSettings(false);
    }, (error: any) => {
      console.error("SiteSettingsContext: Error fetching site settings:", error);
      if (error.code === 'PERMISSION_DENIED') { 
        console.warn("SiteSettingsContext: Permission denied for read of site_settings. Ensure rules allow public read if needed for login page logo.");
         toast({
          title: "Settings Access Issue",
          description: "Could not load site settings due to permissions. Default settings will be used.",
          variant: "destructive"
        });
      } else {
        toast({
          title: "Error Loading Site Settings",
          description: `Could not load site settings: ${error.message || 'Unknown error'}. Default settings will be used.`,
          variant: "destructive"
        });
      }
      setSettings(INITIAL_SITE_SETTINGS); 
      setLoadingSettings(false);
    });

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [authLoading, toast]);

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

  const updateAppsScriptWebAppUrl = useCallback(async (newUrl: string) => {
    const updates: Partial<SiteSettings> = { appsScriptWebAppUrl: newUrl.trim() === "" ? null : newUrl.trim() };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating Apps Script Web App URL:", error);
      toast({ title: "Error Updating Web App URL", description: `Failed to update Apps Script Web App URL: ${error.message}`, variant: "destructive" });
      throw error;
    }
  }, [toast]);

  const updateNotificationSettings = useCallback(async (newSettings: NotificationSetting[]) => {
    const updates: Partial<SiteSettings> = { notificationSettings: newSettings };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating notification settings:", error);
      toast({ title: "Error Updating Notification Settings", description: `Failed to update settings: ${error.message}`, variant: "destructive" });
      throw error;
    }
  }, [toast]);

  return (
    <SiteSettingsContext.Provider value={{ 
        settings, 
        loadingSettings, 
        updateLogoUrl, 
        updateGoogleDriveDocFolderUrl,
        updateAppsScriptWebAppUrl,
        updateNotificationSettings,
    }}>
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
