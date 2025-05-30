
"use client";

import type { ReactNode } from "react";
import React, { createContext, useEffect, useState, useCallback, useContext } from "react";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, update } from "firebase/database";
import type { SiteSettings, NotificationSetting } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth"; 
import { DEFAULT_NOTIFICATION_SETTINGS } from "@/lib/mock-data"; 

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
  const { currentUser, loading: authLoading } = useAuth(); // currentUser is needed for write permission checks

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    // Settings can be read by anyone (public for logo on login),
    // so we don't strictly need currentUser to fetch, only to determine if an update is possible.
    if (authLoading) { // Still wait for auth loading to resolve to avoid premature fetches
      setLoadingSettings(true);
      return;
    }
    
    const settingsRef = dbRef(db, 'site_settings');
    unsubscribe = onValue(settingsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val() as SiteSettings; // Cast to SiteSettings
        // Ensure all keys from default exist, especially notificationSettings structure
        const mergedNotificationSettings = DEFAULT_NOTIFICATION_SETTINGS.map(defaultSetting => {
            const savedSetting = data.notificationSettings?.find(s => s.type === defaultSetting.type);
            return savedSetting 
                ? { ...defaultSetting, ...savedSetting, toneDataUri: savedSetting.toneDataUri ?? null, toneFileName: savedSetting.toneFileName } 
                : defaultSetting;
        });

        setSettings({
            logoUrl: data.logoUrl || null,
            googleDriveDocFolderUrl: data.googleDriveDocFolderUrl || null,
            appsScriptWebAppUrl: data.appsScriptWebAppUrl || null,
            notificationSettings: mergedNotificationSettings,
        });
      } else {
        setSettings(INITIAL_SITE_SETTINGS); 
      }
      setLoadingSettings(false);
    }, (error: any) => {
      console.error("SiteSettingsContext: Error fetching site settings:", error);
      // Permission denied here is critical for login page logo if rules are not public read for site_settings
      if (error.code === 'PERMISSION_DENIED') { 
        toast({
          title: "Settings Access Issue",
          description: "Could not load site settings. This may affect logo display. Please check console for details.",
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
  }, [authLoading, toast]); // Removed currentUser from deps for fetching, as settings can be public

  const updateLogoUrl = useCallback(async (newLogoUrl: string) => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
        toast({ title: "Unauthorized", description: "Only CEO can update site settings.", variant: "destructive" });
        throw new Error("Unauthorized");
    }
    const updates: Partial<SiteSettings> = { logoUrl: newLogoUrl.trim() === "" ? null : newLogoUrl.trim() };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating site logo:", error);
      toast({ title: "Error Updating Logo", description: `Failed to update logo: ${error.message}`, variant: "destructive" });
      throw error; 
    }
  }, [toast, currentUser]);

  const updateGoogleDriveDocFolderUrl = useCallback(async (newFolderUrl: string) => {
     if (!currentUser || currentUser.email !== CEO_EMAIL) {
        toast({ title: "Unauthorized", description: "Only CEO can update site settings.", variant: "destructive" });
        throw new Error("Unauthorized");
    }
    const updates: Partial<SiteSettings> = { googleDriveDocFolderUrl: newFolderUrl.trim() === "" ? null : newFolderUrl.trim() };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating Google Drive folder URL:", error);
      toast({ title: "Error Updating Drive URL", description: `Failed to update Google Drive folder URL: ${error.message}`, variant: "destructive" });
      throw error;
    }
  }, [toast, currentUser]);

  const updateAppsScriptWebAppUrl = useCallback(async (newUrl: string) => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
        toast({ title: "Unauthorized", description: "Only CEO can update site settings.", variant: "destructive" });
        throw new Error("Unauthorized");
    }
    const updates: Partial<SiteSettings> = { appsScriptWebAppUrl: newUrl.trim() === "" ? null : newUrl.trim() };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating Apps Script Web App URL:", error);
      toast({ title: "Error Updating Web App URL", description: `Failed to update Apps Script Web App URL: ${error.message}`, variant: "destructive" });
      throw error;
    }
  }, [toast, currentUser]);

  const updateNotificationSettings = useCallback(async (newSettings: NotificationSetting[]) => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
        toast({ title: "Unauthorized", description: "Only CEO can update site settings.", variant: "destructive" });
        throw new Error("Unauthorized");
    }
    // Ensure toneDataUri is null if empty, and toneFileName is handled correctly
    const processedSettings = newSettings.map(s => ({
        ...s,
        toneDataUri: s.toneDataUri || null,
        toneFileName: s.toneDataUri ? s.toneFileName : undefined, // Only keep filename if tone exists
    }));
    const updates: Partial<SiteSettings> = { notificationSettings: processedSettings };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating notification settings:", error);
      toast({ title: "Error Updating Notification Settings", description: `Failed to update settings: ${error.message}`, variant: "destructive" });
      throw error;
    }
  }, [toast, currentUser]);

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
