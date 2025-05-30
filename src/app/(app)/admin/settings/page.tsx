
"use client";

import { useState, useEffect, type ChangeEvent, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/hooks/useAuth";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox"; // Import Checkbox
import { useToast } from "@/hooks/use-toast";
import { Loader2, Settings as SettingsIcon, ImageUp, Trash2, UploadCloud, Link2, Tv2, BellDot, Music2, UserCheck } from "lucide-react"; // Added UserCheck
import type { NotificationSetting, UserRole } from "@/types"; // Added UserRole
import { ALL_AVAILABLE_ROLES } from "@/types"; // Import all available roles
import { DEFAULT_NOTIFICATION_SETTINGS } from "@/lib/mock-data";


const CEO_EMAIL = "ceo@saraswate.com";
const MAX_LOGO_SIZE_CHARS = 15000; // Approx 11KB for base64 logo
const MAX_TONE_SIZE_CHARS = 67000; // Approx 50KB for base64 audio

export default function SiteSettingsPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const {
    settings,
    loadingSettings,
    updateLogoUrl,
    updateGoogleDriveDocFolderUrl,
    updateAppsScriptWebAppUrl,
    updateNotificationSettings,
    updateGlobalNotificationTone
  } = useSiteSettings();
  const router = useRouter();
  const { toast } = useToast();

  const [stagedLogoBase64, setStagedLogoBase64] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isSubmittingLogo, setIsSubmittingLogo] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  const [googleDriveUrl, setGoogleDriveUrl] = useState<string>("");
  const [isSubmittingDriveUrl, setIsSubmittingDriveUrl] = useState(false);

  const [appsScriptUrl, setAppsScriptUrl] = useState<string>("");
  const [isSubmittingAppsScriptUrl, setIsSubmittingAppsScriptUrl] = useState(false);

  const [currentNotificationSettings, setCurrentNotificationSettings] = useState<NotificationSetting[]>(DEFAULT_NOTIFICATION_SETTINGS);
  const [isSubmittingNotificationSettings, setIsSubmittingNotificationSettings] = useState(false);
  const [hasNotificationSettingsChanged, setHasNotificationSettingsChanged] = useState(false);

  const [stagedToneBase64, setStagedToneBase64] = useState<string | null>(null);
  const [stagedToneFileName, setStagedToneFileName] = useState<string | null>(null);
  const [currentToneFileName, setCurrentToneFileName] = useState<string | null>(null);
  const [isSubmittingTone, setIsSubmittingTone] = useState(false);
  const toneFileInputRef = useRef<HTMLInputElement>(null);


  useEffect(() => {
    if (!authLoading && (!currentUser || currentUser.email !== CEO_EMAIL)) {
      toast({ title: "Access Denied", description: "You are not authorized to view this page.", variant: "destructive" });
      router.replace("/my-tasks");
    }
  }, [currentUser, authLoading, router, toast]);

  useEffect(() => {
    if (settings) {
      setLogoPreview(settings.logoUrl || null);
      setGoogleDriveUrl(settings.googleDriveDocFolderUrl || "");
      setAppsScriptUrl(settings.appsScriptWebAppUrl || "");
      
      // Ensure default notification settings are merged correctly with saved ones
      const mergedSettings = DEFAULT_NOTIFICATION_SETTINGS.map(defaultSetting => {
        const savedSetting = settings.notificationSettings?.find(s => s.type === defaultSetting.type);
        return savedSetting 
          ? { ...defaultSetting, ...savedSetting, allowedRoles: savedSetting.allowedRoles || defaultSetting.allowedRoles || [] } 
          : { ...defaultSetting, allowedRoles: defaultSetting.allowedRoles || [] };
      });
      setCurrentNotificationSettings(mergedSettings);
      setCurrentToneFileName(settings.globalNotificationToneFileName || null);
    } else {
      setLogoPreview(null);
      setGoogleDriveUrl("");
      setAppsScriptUrl("");
      setCurrentNotificationSettings(DEFAULT_NOTIFICATION_SETTINGS.map(s => ({...s, allowedRoles: s.allowedRoles || []})));
      setCurrentToneFileName(null);
    }
    setStagedLogoBase64(null);
    if (logoFileInputRef.current) {
      logoFileInputRef.current.value = "";
    }
    setStagedToneBase64(null);
    setStagedToneFileName(null);
    if (toneFileInputRef.current) {
        toneFileInputRef.current.value = "";
    }
    setHasNotificationSettingsChanged(false);
  }, [settings, loadingSettings]);


  const handleLogoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        if (base64String.length > MAX_LOGO_SIZE_CHARS) {
          toast({
            title: "Logo Too Large",
            description: (
              <>
                Please use an image around {Math.round(MAX_LOGO_SIZE_CHARS * 3/4 / 1024)}KB. Logo size exceeds the limit.
                <br />
                You can reduce image size at:{" "}
                <a
                  href="https://image.pi7.org/reduce-image-size-in-kb"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-primary hover:text-primary/80"
                >
                  image.pi7.org
                </a>
              </>
            ),
            variant: "destructive",
            duration: Infinity,
          });
          setStagedLogoBase64(null);
          setLogoPreview(settings?.logoUrl || null);
          if (logoFileInputRef.current) {
            logoFileInputRef.current.value = "";
          }
        } else {
          setStagedLogoBase64(base64String);
          setLogoPreview(base64String);
        }
      };
      reader.readAsDataURL(file);
    } else {
        setStagedLogoBase64(null);
        setLogoPreview(settings?.logoUrl || null);
    }
  };


  const handleSaveLogo = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
    if (!stagedLogoBase64 && settings?.logoUrl === null) {
        toast({ title: "No Change", description: "No new logo selected and no logo is currently set." });
        return;
    }
    if (stagedLogoBase64 === settings?.logoUrl) {
        toast({ title: "No Change", description: "The new logo is the same as the current one." });
        return;
    }
    if (!stagedLogoBase64 && settings?.logoUrl) {
         toast({ title: "No New Logo", description: "Please select a new logo file to upload or clear the existing one.", variant: "default" });
         return;
    }

    setIsSubmittingLogo(true);
    try {
      if (!stagedLogoBase64) {
        toast({ title: "No Logo Selected", description: "Please select a logo file to save.", variant: "destructive" });
        setIsSubmittingLogo(false);
        return;
      }
      await updateLogoUrl(stagedLogoBase64);
      toast({ title: "Logo Updated", description: "The site logo has been changed." });
      setStagedLogoBase64(null);
      if (logoFileInputRef.current) {
        logoFileInputRef.current.value = "";
      }
    } catch (error) {
      // Error toast is handled within updateLogoUrl
    } finally {
      setIsSubmittingLogo(false);
    }
  };

  const handleClearLogo = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
     if (!settings?.logoUrl) {
      toast({ title: "No Logo Set", description: "There is no logo currently set to clear." });
      return;
    }
    setIsSubmittingLogo(true);
    try {
      await updateLogoUrl(null);
      toast({ title: "Logo Cleared", description: "The site logo has been removed." });
      setLogoPreview(null);
      setStagedLogoBase64(null);
      if (logoFileInputRef.current) {
        logoFileInputRef.current.value = "";
      }
    } catch (error) {
      // Error handling in updateLogoUrl
    } finally {
      setIsSubmittingLogo(false);
    }
  };

  const handleSaveDriveUrl = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
    if (googleDriveUrl.trim() && !googleDriveUrl.startsWith('https://')) {
        toast({ title: "Invalid URL", description: "Please enter a valid Google Drive folder URL (starting with https://).", variant: "destructive" });
        return;
    }
    if (googleDriveUrl.trim() === (settings?.googleDriveDocFolderUrl || "").trim()) {
        toast({ title: "No Change", description: "The Google Drive URL is the same as the current one." });
        return;
    }

    setIsSubmittingDriveUrl(true);
    try {
        await updateGoogleDriveDocFolderUrl(googleDriveUrl.trim() === "" ? null : googleDriveUrl.trim());
        toast({ title: "Google Drive URL Updated", description: "The Google Drive folder URL has been saved." });
    } catch (error) {
        // Error toast is handled within updateGoogleDriveDocFolderUrl
    } finally {
        setIsSubmittingDriveUrl(false);
    }
  };

  const handleClearDriveUrl = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
    if (!settings?.googleDriveDocFolderUrl) {
      toast({ title: "No URL Set", description: "There is no Google Drive URL currently set to clear." });
      return;
    }
    setIsSubmittingDriveUrl(true);
    try {
      await updateGoogleDriveDocFolderUrl(null);
      toast({ title: "Google Drive URL Cleared", description: "The Google Drive folder URL has been removed." });
      setGoogleDriveUrl("");
    } catch (error) {
      // Error handling
    } finally {
      setIsSubmittingDriveUrl(false);
    }
  };

  const handleSaveAppsScriptUrl = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
    if (appsScriptUrl.trim() && !appsScriptUrl.startsWith('https://script.google.com/macros/s/')) {
        toast({ title: "Invalid URL", description: "Please enter a valid Google Apps Script Web App URL.", variant: "destructive" });
        return;
    }
    if (appsScriptUrl.trim() === (settings?.appsScriptWebAppUrl || "").trim()) {
        toast({ title: "No Change", description: "The Web App URL is the same as the current one." });
        return;
    }

    setIsSubmittingAppsScriptUrl(true);
    try {
        await updateAppsScriptWebAppUrl(appsScriptUrl.trim() === "" ? null : appsScriptUrl.trim());
        toast({ title: "Apps Script URL Updated", description: "The Google Apps Script Web App URL has been saved." });
    } catch (error) {
        // Error toast is handled within updateAppsScriptWebAppUrl
    } finally {
        setIsSubmittingAppsScriptUrl(false);
    }
  };

  const handleClearAppsScriptUrl = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
    if (!settings?.appsScriptWebAppUrl) {
      toast({ title: "No URL Set", description: "There is no Web App URL currently set to clear." });
      return;
    }
    setIsSubmittingAppsScriptUrl(true);
    try {
      await updateAppsScriptWebAppUrl(null);
      toast({ title: "Apps Script URL Cleared", description: "The Google Apps Script Web App URL has been removed." });
      setAppsScriptUrl("");
    } catch (error) {
      // Error handling
    } finally {
      setIsSubmittingAppsScriptUrl(false);
    }
  };

  const handleAllowedRolesChange = (type: NotificationSetting['type'], role: UserRole, checked: boolean) => {
    setCurrentNotificationSettings(prevSettings =>
      prevSettings.map(setting => {
        if (setting.type === type) {
          const currentRoles = setting.allowedRoles || [];
          const newRoles = checked
            ? [...new Set([...currentRoles, role])] // Add role, ensure uniqueness
            : currentRoles.filter(r => r !== role); // Remove role
          return { ...setting, allowedRoles: newRoles };
        }
        return setting;
      })
    );
    setHasNotificationSettingsChanged(true);
  };


  const handleSaveNotificationSettings = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
    setIsSubmittingNotificationSettings(true);
    try {
      // Ensure all settings have allowedRoles as an array, even if empty
      const settingsToSave = currentNotificationSettings.map(s => ({
        ...s,
        allowedRoles: s.allowedRoles || []
      }));
      await updateNotificationSettings(settingsToSave);
      toast({ title: "Notification Settings Updated", description: "Your notification preferences have been saved." });
      setHasNotificationSettingsChanged(false);
    } catch (error) {
      // Error toast is handled within updateNotificationSettings
    } finally {
      setIsSubmittingNotificationSettings(false);
    }
  };

  const handleToneFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('audio/')) {
        toast({ title: "Invalid File Type", description: "Please select an audio file (e.g., MP3, WAV).", variant: "destructive" });
        if (toneFileInputRef.current) toneFileInputRef.current.value = "";
        setStagedToneBase64(null);
        setStagedToneFileName(null);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        if (base64String.length > MAX_TONE_SIZE_CHARS) {
          toast({
            title: "Tone File Too Large",
            description: `Please use an audio file around ${Math.round(MAX_TONE_SIZE_CHARS * 3/4 / 1024)}KB. File size exceeds the limit.`,
            variant: "destructive",
            duration: Infinity,
          });
          setStagedToneBase64(null);
          setStagedToneFileName(null);
          if (toneFileInputRef.current) toneFileInputRef.current.value = "";
        } else {
          setStagedToneBase64(base64String);
          setStagedToneFileName(file.name);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setStagedToneBase64(null);
      setStagedToneFileName(null);
    }
  };

  const handleSaveTone = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
    if (!stagedToneBase64 || !stagedToneFileName) {
      toast({ title: "No Tone Selected", description: "Please select an audio file to save as the notification tone.", variant: "destructive" });
      return;
    }
    setIsSubmittingTone(true);
    try {
      await updateGlobalNotificationTone(stagedToneBase64, stagedToneFileName);
      toast({ title: "Notification Tone Updated", description: "The global notification tone has been changed." });
      setStagedToneBase64(null);
      setStagedToneFileName(null);
      if (toneFileInputRef.current) toneFileInputRef.current.value = "";
    } catch (error) {
      // Error handling in updateGlobalNotificationTone
    } finally {
      setIsSubmittingTone(false);
    }
  };

  const handleClearTone = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
    if (!settings?.globalNotificationToneDataUri) {
      toast({ title: "No Tone Set", description: "There is no global notification tone currently set to clear." });
      return;
    }
    setIsSubmittingTone(true);
    try {
      await updateGlobalNotificationTone(null, null);
      toast({ title: "Notification Tone Cleared", description: "The global notification tone has been removed." });
      setCurrentToneFileName(null); // This will be updated by context re-fetch
      setStagedToneBase64(null);
      setStagedToneFileName(null);
      if (toneFileInputRef.current) toneFileInputRef.current.value = "";
    } catch (error) {
      // Error handling
    } finally {
      setIsSubmittingTone(false);
    }
  };


  if (authLoading || loadingSettings || !currentUser || currentUser.email !== CEO_EMAIL) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-10rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <div className="flex items-center space-x-3 mb-6">
        <SettingsIcon className="h-8 w-8 text-primary" />
        <h1 className="text-3xl font-bold tracking-tight">Site Settings</h1>
      </div>

      <Accordion type="multiple" className="w-full space-y-4">
        <AccordionItem value="item-1">
          <Card>
            <AccordionTrigger className="p-6">
              <CardHeader className="p-0">
                <CardTitle className="flex items-center text-xl">
                  <UploadCloud className="mr-2 h-5 w-5 text-primary" />
                  Website Logo
                </CardTitle>
                <CardDescription className="text-left pt-1">
                  Upload a new logo for the application header. Max file size approx {Math.round(MAX_LOGO_SIZE_CHARS * 3/4 / 1024)}KB.
                </CardDescription>
              </CardHeader>
            </AccordionTrigger>
            <AccordionContent>
              <CardContent className="space-y-6 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="logoFile">Upload Logo Image</Label>
                  <Input
                    id="logoFile"
                    type="file"
                    accept="image/*"
                    ref={logoFileInputRef}
                    onChange={handleLogoFileChange}
                    disabled={isSubmittingLogo}
                    className="text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                      Current logo:
                      {logoPreview ? (
                          <span className="ml-2 inline-block p-1 border rounded-md bg-muted align-middle">
                              <Image src={logoPreview} alt="Current Logo Preview" width={40} height={40} className="h-10 w-auto object-contain"/>
                          </span>
                      ) : (
                          <span className="ml-2 text-muted-foreground italic">None set</span>
                      )}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                      onClick={handleSaveLogo}
                      disabled={isSubmittingLogo || !stagedLogoBase64 || stagedLogoBase64 === settings?.logoUrl}
                      className="w-full sm:w-auto"
                  >
                    {isSubmittingLogo && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save New Logo
                  </Button>
                  <Button
                      onClick={handleClearLogo}
                      variant="outline"
                      disabled={isSubmittingLogo || !settings?.logoUrl}
                      className="w-full sm:w-auto text-destructive hover:text-destructive"
                  >
                    {isSubmittingLogo && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <Trash2 className="mr-2 h-4 w-4"/>
                    Clear Current Logo
                  </Button>
                </div>
              </CardContent>
            </AccordionContent>
          </Card>
        </AccordionItem>

        <AccordionItem value="item-2">
          <Card>
            <AccordionTrigger className="p-6">
              <CardHeader className="p-0">
                <CardTitle className="flex items-center text-xl">
                  <Link2 className="mr-2 h-5 w-5 text-primary" />
                  Google Drive Document Folder
                </CardTitle>
                <CardDescription className="text-left pt-1">
                  Set the main Google Drive folder URL where project documents will be stored by Apps Script.
                </CardDescription>
              </CardHeader>
            </AccordionTrigger>
            <AccordionContent>
              <CardContent className="space-y-6 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="driveUrl">Google Drive Folder URL</Label>
                  <Input
                    id="driveUrl"
                    type="url"
                    value={googleDriveUrl}
                    onChange={(e) => setGoogleDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/your-folder-id"
                    disabled={isSubmittingDriveUrl}
                    className="text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                      Current URL: {settings?.googleDriveDocFolderUrl ? (
                          <a href={settings.googleDriveDocFolderUrl} target="_blank" rel="noopener noreferrer" className="ml-1 text-primary hover:underline truncate max-w-xs inline-block align-bottom">
                              {settings.googleDriveDocFolderUrl}
                          </a>
                      ) : (
                          <span className="ml-1 text-muted-foreground italic">None set</span>
                      )}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                      onClick={handleSaveDriveUrl}
                      disabled={isSubmittingDriveUrl || googleDriveUrl.trim() === (settings?.googleDriveDocFolderUrl || "").trim()}
                      className="w-full sm:w-auto"
                  >
                    {isSubmittingDriveUrl && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Drive URL
                  </Button>
                  <Button
                      onClick={handleClearDriveUrl}
                      variant="outline"
                      disabled={isSubmittingDriveUrl || !settings?.googleDriveDocFolderUrl}
                      className="w-full sm:w-auto text-destructive hover:text-destructive"
                  >
                    {isSubmittingDriveUrl && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <Trash2 className="mr-2 h-4 w-4"/>
                    Clear Drive URL
                  </Button>
                </div>
              </CardContent>
            </AccordionContent>
          </Card>
        </AccordionItem>

        <AccordionItem value="item-3">
          <Card>
            <AccordionTrigger className="p-6">
              <CardHeader className="p-0">
                <CardTitle className="flex items-center text-xl">
                  <Tv2 className="mr-2 h-5 w-5 text-primary" />
                  Google Apps Script Web App
                </CardTitle>
                <CardDescription className="text-left pt-1">
                  Set the URL for the Google Apps Script Web App that handles document creation in Drive.
                </CardDescription>
              </CardHeader>
            </AccordionTrigger>
            <AccordionContent>
              <CardContent className="space-y-6 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="appsScriptUrl">Web App URL</Label>
                  <Input
                    id="appsScriptUrl"
                    type="url"
                    value={appsScriptUrl}
                    onChange={(e) => setAppsScriptUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/your-deployment-id/exec"
                    disabled={isSubmittingAppsScriptUrl}
                    className="text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                      Current URL: {settings?.appsScriptWebAppUrl ? (
                          <a href={settings.appsScriptWebAppUrl} target="_blank" rel="noopener noreferrer" className="ml-1 text-primary hover:underline truncate max-w-xs inline-block align-bottom">
                              {settings.appsScriptWebAppUrl}
                          </a>
                      ) : (
                          <span className="ml-1 text-muted-foreground italic">None set</span>
                      )}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                      onClick={handleSaveAppsScriptUrl}
                      disabled={isSubmittingAppsScriptUrl || appsScriptUrl.trim() === (settings?.appsScriptWebAppUrl || "").trim()}
                      className="w-full sm:w-auto"
                  >
                    {isSubmittingAppsScriptUrl && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Web App URL
                  </Button>
                  <Button
                      onClick={handleClearAppsScriptUrl}
                      variant="outline"
                      disabled={isSubmittingAppsScriptUrl || !settings?.appsScriptWebAppUrl}
                      className="w-full sm:w-auto text-destructive hover:text-destructive"
                  >
                    {isSubmittingAppsScriptUrl && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <Trash2 className="mr-2 h-4 w-4"/>
                    Clear Web App URL
                  </Button>
                </div>
              </CardContent>
            </AccordionContent>
          </Card>
        </AccordionItem>

        <AccordionItem value="item-4">
          <Card>
            <AccordionTrigger className="p-6">
              <CardHeader className="p-0">
                <CardTitle className="flex items-center text-xl">
                  <UserCheck className="mr-2 h-5 w-5 text-primary" /> {/* Changed Icon */}
                  Notification Role Preferences
                </CardTitle>
                <CardDescription className="text-left pt-1">
                  Define which user roles receive specific types of notifications.
                </CardDescription>
              </CardHeader>
            </AccordionTrigger>
            <AccordionContent>
              <CardContent className="space-y-4 pt-2">
                {currentNotificationSettings.length > 0 ? (
                  currentNotificationSettings.map((setting) => (
                    <div key={setting.type} className="p-3 border rounded-md hover:bg-muted/50">
                      <Label className="text-base font-medium mb-2 block">
                        {setting.label}
                      </Label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2">
                        {ALL_AVAILABLE_ROLES.map(role => (
                          <div key={role} className="flex items-center space-x-2">
                            <Checkbox
                              id={`notif-role-${setting.type}-${role}`}
                              checked={(setting.allowedRoles || []).includes(role)}
                              onCheckedChange={(checked) => handleAllowedRolesChange(setting.type, role, !!checked)}
                              disabled={isSubmittingNotificationSettings}
                              aria-label={`Toggle ${role} for ${setting.label}`}
                            />
                            <Label htmlFor={`notif-role-${setting.type}-${role}`} className="text-sm font-normal cursor-pointer">
                              {role}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground italic">No notification types available to configure.</p>
                )}
                 <div className="flex justify-end mt-4">
                    <Button
                        onClick={handleSaveNotificationSettings}
                        disabled={isSubmittingNotificationSettings || !hasNotificationSettingsChanged}
                        className="w-full sm:w-auto"
                    >
                        {isSubmittingNotificationSettings && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Save Notification Preferences
                    </Button>
                 </div>
              </CardContent>
            </AccordionContent>
          </Card>
        </AccordionItem>

        <AccordionItem value="item-5">
          <Card>
            <AccordionTrigger className="p-6">
              <CardHeader className="p-0">
                <CardTitle className="flex items-center text-xl">
                  <Music2 className="mr-2 h-5 w-5 text-primary" />
                  Global Notification Tone
                </CardTitle>
                <CardDescription className="text-left pt-1">
                  Upload a global audio tone for all notifications. Max file size approx {Math.round(MAX_TONE_SIZE_CHARS * 3/4 / 1024)}KB.
                </CardDescription>
              </CardHeader>
            </AccordionTrigger>
            <AccordionContent>
              <CardContent className="space-y-6 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="toneFile">Upload Audio File (e.g., .mp3, .wav)</Label>
                  <Input
                    id="toneFile"
                    type="file"
                    accept="audio/*"
                    ref={toneFileInputRef}
                    onChange={handleToneFileChange}
                    disabled={isSubmittingTone}
                    className="text-sm"
                  />
                   <p className="text-xs text-muted-foreground">
                      Current tone: {currentToneFileName || (settings?.globalNotificationToneFileName && `"${settings.globalNotificationToneFileName}"`) || <span className="italic">None set</span>}
                      {stagedToneFileName && <span className="ml-2 text-primary italic">(New: "{stagedToneFileName}")</span>}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                      onClick={handleSaveTone}
                      disabled={isSubmittingTone || !stagedToneBase64 || (stagedToneBase64 === settings?.globalNotificationToneDataUri && stagedToneFileName === settings?.globalNotificationToneFileName)}
                      className="w-full sm:w-auto"
                  >
                    {isSubmittingTone && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save New Tone
                  </Button>
                  <Button
                      onClick={handleClearTone}
                      variant="outline"
                      disabled={isSubmittingTone || !settings?.globalNotificationToneDataUri}
                      className="w-full sm:w-auto text-destructive hover:text-destructive"
                  >
                    {isSubmittingTone && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <Trash2 className="mr-2 h-4 w-4"/>
                    Clear Current Tone
                  </Button>
                </div>
              </CardContent>
            </AccordionContent>
          </Card>
        </AccordionItem>

      </Accordion>
    </div>
  );
}
