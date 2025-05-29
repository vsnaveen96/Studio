
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Settings as SettingsIcon, ImageUp } from "lucide-react";

const CEO_EMAIL = "ceo@saraswate.com";

export default function SiteSettingsPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const { settings, loadingSettings, updateLogoUrl } = useSiteSettings();
  const router = useRouter();
  const { toast } = useToast();

  const [logoUrlInput, setLogoUrlInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && (!currentUser || currentUser.email !== CEO_EMAIL)) {
      toast({ title: "Access Denied", description: "You are not authorized to view this page.", variant: "destructive" });
      router.replace("/my-tasks");
    }
  }, [currentUser, authLoading, router, toast]);

  useEffect(() => {
    if (settings && settings.logoUrl) {
      setLogoUrlInput(settings.logoUrl);
    } else if (!loadingSettings && settings && settings.logoUrl === null) {
      setLogoUrlInput(""); // Handle case where logoUrl is explicitly null (cleared)
    }
  }, [settings, loadingSettings]);

  const handleSaveLogo = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) {
      toast({ title: "Error", description: "Unauthorized action.", variant: "destructive" });
      return;
    }
    if (!logoUrlInput.trim() && settings?.logoUrl === null) { // If input is empty and DB is already null, no change
        toast({ title: "No Change", description: "Logo URL is already cleared." });
        return;
    }
    if (logoUrlInput.trim() === settings?.logoUrl) {
        toast({ title: "No Change", description: "The new logo URL is the same as the current one." });
        return;
    }


    // Basic URL validation (can be improved)
    if (logoUrlInput.trim() && !logoUrlInput.trim().match(/^(ftp|http|https):\/\/[^ "]+$/)) {
        toast({ title: "Invalid URL", description: "Please enter a valid URL for the logo.", variant: "destructive" });
        return;
    }
    
    setIsSubmitting(true);
    try {
      await updateLogoUrl(logoUrlInput);
      // Settings context will auto-update, no need to manually set here
    } catch (error) {
      // Error toast is handled within updateLogoUrl
    } finally {
      setIsSubmitting(false);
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
    setIsSubmitting(true);
    try {
      await updateLogoUrl(""); // Pass empty string to clear, context/DB function handles setting to null
      setLogoUrlInput(""); 
    } catch (error) {
      // Error handling in updateLogoUrl
    } finally {
      setIsSubmitting(false);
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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <ImageUp className="mr-2 h-5 w-5 text-primary" />
            Website Logo
          </CardTitle>
          <CardDescription>
            Update the logo that appears in the application header. Enter a valid image URL.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="logoUrl">Logo Image URL</Label>
            <Input
              id="logoUrl"
              type="url"
              value={logoUrlInput}
              onChange={(e) => setLogoUrlInput(e.target.value)}
              placeholder="https://example.com/logo.png"
              disabled={isSubmitting}
            />
             <p className="text-xs text-muted-foreground">
              Current logo: {settings?.logoUrl ? <a href={settings.logoUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline hover:text-primary/80 truncate max-w-xs inline-block">{settings.logoUrl}</a> : "None set"}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button onClick={handleSaveLogo} disabled={isSubmitting || logoUrlInput === (settings?.logoUrl || "")} className="w-full sm:w-auto">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Logo URL
            </Button>
             <Button onClick={handleClearLogo} variant="outline" disabled={isSubmitting || !settings?.logoUrl} className="w-full sm:w-auto">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Clear Logo
            </Button>
          </div>
        </CardContent>
      </Card>
      {/* Add more settings sections here in the future */}
    </div>
  );
}
