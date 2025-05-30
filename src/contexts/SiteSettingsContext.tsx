
"use client";

import type { ReactNode } from "react";
import React, { createContext, useEffect, useState, useCallback, useContext } from "react";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, update } from "firebase/database";
import type { SiteSettings, NotificationSetting, UserRole } from "@/types"; // Added UserRole
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { DEFAULT_NOTIFICATION_SETTINGS } from "@/lib/mock-data";

interface SiteSettingsContextType {
  settings: SiteSettings | null;
  loadingSettings: boolean;
  updateLogoUrl: (newLogoUrl: string | null) => Promise<void>;
  updateGoogleDriveDocFolderUrl: (newFolderUrl: string | null) => Promise<void>;
  updateAppsScriptWebAppUrl: (newUrl: string | null) => Promise<void>;
  updateNotificationSettings: (newSettings: NotificationSetting[]) => Promise<void>;
  updateGlobalNotificationTone: (toneDataUri: string | null, toneFileName: string | null) => Promise<void>;
}

export const SiteSettingsContext = createContext<SiteSettingsContextType | undefined>(undefined);

const INITIAL_SITE_SETTINGS: SiteSettings = {
  logoUrl: null,
  googleDriveDocFolderUrl: null,
  appsScriptWebAppUrl: null,
  notificationSettings: DEFAULT_NOTIFICATION_SETTINGS.map(setting => ({
    ...setting,
    allowedRoles: setting.allowedRoles || [], // Ensure allowedRoles is always an array
  })),
  globalNotificationToneDataUri: null,
  globalNotificationToneFileName: null,
};

export const SiteSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<SiteSettings | null>(INITIAL_SITE_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const { toast } = useToast();
  const { currentUser, loading: authLoading } = useAuth();

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    if (authLoading) {
      setLoadingSettings(true);
      return;
    }

    const settingsRef = dbRef(db, 'site_settings');
    unsubscribe = onValue(settingsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val() as SiteSettings;
        const mergedNotificationSettings = DEFAULT_NOTIFICATION_SETTINGS.map(defaultSetting => {
            const savedSetting = data.notificationSettings?.find(s => s.type === defaultSetting.type);
            return savedSetting
                ? { ...defaultSetting, ...savedSetting, allowedRoles: savedSetting.allowedRoles || defaultSetting.allowedRoles || [] }
                : { ...defaultSetting, allowedRoles: defaultSetting.allowedRoles || [] };
        });

        setSettings({
            logoUrl: data.logoUrl || null,
            googleDriveDocFolderUrl: data.googleDriveDocFolderUrl || null,
            appsScriptWebAppUrl: data.appsScriptWebAppUrl || null,
            notificationSettings: mergedNotificationSettings,
            globalNotificationToneDataUri: data.globalNotificationToneDataUri || null,
            globalNotificationToneFileName: data.globalNotificationToneFileName || null,
        });
      } else {
        // If no settings in DB, use initial settings (which now correctly map DEFAULT_NOTIFICATION_SETTINGS)
        setSettings(INITIAL_SITE_SETTINGS);
      }
      setLoadingSettings(false);
    }, (error: any) => {
      console.error("SiteSettingsContext: Error fetching site settings:", error);
      if (error.code === 'PERMISSION_DENIED') {
        toast({
          title: "Settings Access Issue",
          description: "Could not load site settings due to permissions. Logo and other site features might be affected.",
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

  const updateLogoUrl = useCallback(async (newLogoUrl: string | null) => {
    if (!currentUser || currentUser.email !== "ceo@saraswate.com") {
        toast({ title: "Unauthorized", description: "Only CEO can update site settings.", variant: "destructive" });
        throw new Error("Unauthorized");
    }
    const updates: Partial<SiteSettings> = { logoUrl: newLogoUrl ? newLogoUrl.trim() : null };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating site logo:", error);
      toast({ title: "Error Updating Logo", description: `Failed to update logo: ${error.message}`, variant: "destructive" });
      throw error;
    }
  }, [toast, currentUser]);

  const updateGoogleDriveDocFolderUrl = useCallback(async (newFolderUrl: string | null) => {
     if (!currentUser || currentUser.email !== "ceo@saraswate.com") {
        toast({ title: "Unauthorized", description: "Only CEO can update site settings.", variant: "destructive" });
        throw new Error("Unauthorized");
    }
    const updates: Partial<SiteSettings> = { googleDriveDocFolderUrl: newFolderUrl ? newFolderUrl.trim() : null };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating Google Drive folder URL:", error);
      toast({ title: "Error Updating Drive URL", description: `Failed to update Google Drive folder URL: ${error.message}`, variant: "destructive" });
      throw error;
    }
  }, [toast, currentUser]);

  const updateAppsScriptWebAppUrl = useCallback(async (newUrl: string | null) => {
    if (!currentUser || currentUser.email !== "ceo@saraswate.com") {
        toast({ title: "Unauthorized", description: "Only CEO can update site settings.", variant: "destructive" });
        throw new Error("Unauthorized");
    }
    const updates: Partial<SiteSettings> = { appsScriptWebAppUrl: newUrl ? newUrl.trim() : null };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating Apps Script Web App URL:", error);
      toast({ title: "Error Updating Web App URL", description: `Failed to update Apps Script Web App URL: ${error.message}`, variant: "destructive" });
      throw error;
    }
  }, [toast, currentUser]);

  const updateNotificationSettings = useCallback(async (newSettings: NotificationSetting[]) => {
    if (!currentUser || currentUser.email !== "ceo@saraswate.com") {
        toast({ title: "Unauthorized", description: "Only CEO can update site settings.", variant: "destructive" });
        throw new Error("Unauthorized");
    }
    const processedSettings = newSettings.map(s => ({
        type: s.type,
        label: s.label,
        allowedRoles: s.allowedRoles || [], // Ensure allowedRoles is an array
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

  const updateGlobalNotificationTone = useCallback(async (toneDataUri: string | null, toneFileName: string | null) => {
    if (!currentUser || currentUser.email !== "ceo@saraswate.com") {
        toast({ title: "Unauthorized", description: "Only CEO can update site settings.", variant: "destructive" });
        throw new Error("Unauthorized");
    }
    const updates: Partial<SiteSettings> = {
        globalNotificationToneDataUri: toneDataUri,
        globalNotificationToneFileName: toneFileName,
    };
    try {
      await update(dbRef(db, 'site_settings'), updates);
    } catch (error: any) {
      console.error("SiteSettingsContext: Error updating global notification tone:", error);
      toast({ title: "Error Updating Tone", description: `Failed to update notification tone: ${error.message}`, variant: "destructive" });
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
        updateGlobalNotificationTone,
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
