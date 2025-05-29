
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
import { useToast } from "@/hooks/use-toast";
import { Loader2, Settings as SettingsIcon, ImageUp, Trash2, UploadCloud } from "lucide-react";

const CEO_EMAIL = "ceo@saraswate.com";
const MAX_LOGO_SIZE_CHARS = 15000; // Approx 11KB for base64 logo

export default function SiteSettingsPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const { settings, loadingSettings, updateLogoUrl } = useSiteSettings();
  const router = useRouter();
  const { toast } = useToast();

  const [stagedLogoBase64, setStagedLogoBase64] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!authLoading && (!currentUser || currentUser.email !== CEO_EMAIL)) {
      toast({ title: "Access Denied", description: "You are not authorized to view this page.", variant: "destructive" });
      router.replace("/my-tasks");
    }
  }, [currentUser, authLoading, router, toast]);

  useEffect(() => {
    if (settings?.logoUrl) {
      setLogoPreview(settings.logoUrl);
    } else {
      setLogoPreview(null);
    }
    // Clear any staged logo when settings load/change initially
    setStagedLogoBase64(null); 
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [settings, loadingSettings]);


  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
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
          // Revert preview to current site settings logo if upload fails or is too large
          setLogoPreview(settings?.logoUrl || null); 
          if (fileInputRef.current) {
            fileInputRef.current.value = "";
          }
        } else {
          setStagedLogoBase64(base64String);
          setLogoPreview(base64String); // Update preview with the new staged logo
        }
      };
      reader.readAsDataURL(file);
    } else {
        // If file selection is cancelled, reset staged logo and revert preview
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
    // If stagedLogoBase64 is null, it means user hasn't picked a new file,
    // so we are not saving anything unless they are clearing an existing logo.
    // That case is handled by handleClearLogo or if they picked a file then cleared it.
    if (!stagedLogoBase64 && settings?.logoUrl) {
         toast({ title: "No New Logo", description: "Please select a new logo file to upload or clear the existing one.", variant: "default" });
         return;
    }

    
    setIsSubmitting(true);
    try {
      // If stagedLogoBase64 is null here, it means the user cleared the file input after selecting one,
      // but we still want to save if the original state was different.
      // However, save should primarily be for uploading a *new* base64.
      // If stagedLogoBase64 is null, and they want to save it as null (clear), that's handleClearLogo.
      // This button is really "Save Staged Logo".
      if (!stagedLogoBase64) {
        toast({ title: "No Logo Selected", description: "Please select a logo file to save.", variant: "destructive" });
        setIsSubmitting(false);
        return;
      }
      await updateLogoUrl(stagedLogoBase64);
      // Settings context will auto-update, no need to manually set here
      toast({ title: "Logo Updated", description: "The site logo has been changed." });
      setStagedLogoBase64(null); // Clear staged after successful save
      if (fileInputRef.current) {
        fileInputRef.current.value = ""; // Reset file input
      }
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
      await updateLogoUrl(""); // Pass empty string to signal clearing
      toast({ title: "Logo Cleared", description: "The site logo has been removed." });
      setLogoPreview(null); 
      setStagedLogoBase64(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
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
            <UploadCloud className="mr-2 h-5 w-5 text-primary" />
            Website Logo
          </CardTitle>
          <CardDescription>
            Upload a new logo for the application header. Max file size approx {Math.round(MAX_LOGO_SIZE_CHARS * 3/4 / 1024)}KB.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="logoFile">Upload Logo Image</Label>
            <Input
              id="logoFile"
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleFileChange}
              disabled={isSubmitting}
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
                disabled={isSubmitting || !stagedLogoBase64 || stagedLogoBase64 === settings?.logoUrl} 
                className="w-full sm:w-auto"
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save New Logo
            </Button>
             <Button 
                onClick={handleClearLogo} 
                variant="outline" 
                disabled={isSubmitting || !settings?.logoUrl} 
                className="w-full sm:w-auto text-destructive hover:text-destructive"
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Trash2 className="mr-2 h-4 w-4"/>
              Clear Current Logo
            </Button>
          </div>
        </CardContent>
      </Card>
      {/* Add more settings sections here in the future */}
    </div>
  );
}
