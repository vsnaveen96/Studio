
"use client";

import { useState, useEffect, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Loader2, UserCircle, Lock, Image as ImageIcon } from "lucide-react";
import { auth, db } from "@/lib/firebase"; 
import { updatePassword as firebaseUpdatePassword } from "firebase/auth";
import { ref as dbRef, update as updateRtdb } from "firebase/database"; 
import type { User as AppUser } from "@/types";
import { PasswordInput } from "@/components/ui/PasswordInput";

const MAX_PHOTO_SIZE_CHARS = 10000; // Approx 7.5KB for base64

export default function ProfilePage() {
  const { currentUser, firebaseUser, setCurrentUser, loading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [photo, setPhoto] = useState<string | null>(null); 
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [stagedDataAiHint, setStagedDataAiHint] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPasswordLoading, setIsPasswordLoading] = useState(false);

  useEffect(() => {
    if (!loading && currentUser) {
      setName(currentUser.name);
      setPhotoPreview(currentUser.avatarUrl || null);
      setStagedDataAiHint(currentUser.dataAiHint);
    }
  }, [currentUser, loading]);

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        if (base64String.length > MAX_PHOTO_SIZE_CHARS) {
          toast({
            title: "Photo Too Large",
            description: (
              <>
                Please use an image around 7KB. Photo size exceeds the limit (approx. {Math.round(MAX_PHOTO_SIZE_CHARS * 3/4 / 1024)}KB).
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
          setPhoto(null);
          // Revert preview to current user's avatar if upload fails or is too large
          setPhotoPreview(currentUser?.avatarUrl || null); 
          setStagedDataAiHint(currentUser?.dataAiHint);
        } else {
          setPhoto(base64String); 
          setPhotoPreview(base64String); 
          setStagedDataAiHint('custom portrait');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProfileUpdate = async () => {
    if (!currentUser || !firebaseUser) return;
    setIsSubmitting(true);
    try {
      const userRtdbRef = dbRef(db, `users/${firebaseUser.uid}`);
      const updates: Partial<AppUser> = {
        name: name,
      };
      if (photo) { 
        updates.avatarUrl = photo;
        updates.dataAiHint = 'custom portrait'; 
      }

      await updateRtdb(userRtdbRef, updates);

      const updatedUserForContext: AppUser = {
        ...currentUser, 
        name: name,
        avatarUrl: photo || currentUser.avatarUrl, 
        dataAiHint: photo ? 'custom portrait' : currentUser.dataAiHint,
      };
      
      setCurrentUser(updatedUserForContext); 
      if (!photo) {
        // If photo wasn't updated, but name might have, ensure preview/hint reset to current (possibly new name but old photo)
        setPhotoPreview(updatedUserForContext.avatarUrl || null); 
        setStagedDataAiHint(updatedUserForContext.dataAiHint);
      } else {
        // If photo was updated, staged hint is already 'custom portrait'
        setStagedDataAiHint(updatedUserForContext.dataAiHint);
      }
      setPhoto(null); // Clear staged photo after successful update

      toast({ title: "Profile Updated", description: "Your profile has been successfully updated." });
    } catch (error: any) {
      toast({
        title: "Profile Update Failed",
        description: error.message || "Could not update your profile.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordChange = async () => {
    if (!firebaseUser) return;
    if (newPassword !== confirmPassword) {
      toast({ title: "Password Mismatch", description: "New passwords do not match.", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
        toast({ title: "Password Too Short", description: "Password must be at least 6 characters long.", variant: "destructive" });
        return;
    }

    setIsPasswordLoading(true);
    try {
      await firebaseUpdatePassword(firebaseUser, newPassword);
      toast({ title: "Password Updated", description: "Your password has been changed successfully." });
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      console.error("Password update error:", error);
      if (error.code === 'auth/requires-recent-login') {
         toast({
          title: "Re-authentication Required",
          description: "For security, please log out and log back in before changing your password.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Password Change Failed",
          description: error.message || "Could not change your password.",
          variant: "destructive",
        });
      }
    } finally {
      setIsPasswordLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-10rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!currentUser) {
    router.replace("/login"); 
    return null;
  }

  const hasProfileChanged = name !== currentUser?.name || !!photo;

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <div className="flex items-center space-x-3 mb-4">
            <UserCircle className="h-8 w-8 text-primary" />
            <CardTitle className="text-2xl">My Profile</CardTitle>
          </div>
          <CardDescription>Update your personal information and password.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center space-x-4">
            <Avatar className="h-20 w-20">
              <AvatarImage 
                src={photoPreview || undefined} 
                alt={name} 
                data-ai-hint={(stagedDataAiHint) as string} 
              />
              <AvatarFallback>{name?.charAt(0).toUpperCase() || <ImageIcon className="h-8 w-8 text-muted-foreground"/>}</AvatarFallback>
            </Avatar>
            <div className="space-y-1">
              <Label htmlFor="photo">Profile Photo</Label>
              <Input id="photo" type="file" accept="image/*" onChange={handlePhotoChange} className="text-sm" disabled={isSubmitting}/>
              <p className="text-xs text-muted-foreground">Max {Math.round(MAX_PHOTO_SIZE_CHARS * 3/4 / 1024)}KB (base64). Small images recommended.</p>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="name">Full Name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" disabled={isSubmitting} />
          </div>
          
          <Button onClick={handleProfileUpdate} disabled={isSubmitting || !hasProfileChanged} className="w-full sm:w-auto">
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Profile Changes
          </Button>

          <hr className="my-6" />

          <div className="space-y-1">
             <div className="flex items-center space-x-2 mb-1">
                <Lock className="h-5 w-5 text-primary" />
                <h3 className="text-lg font-semibold">Change Password</h3>
            </div>
            <p className="text-sm text-muted-foreground">Enter a new password below. It must be at least 6 characters long.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="newPassword">New Password</Label>
            <PasswordInput id="newPassword" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Enter new password" disabled={isPasswordLoading}/>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm New Password</Label>
            <PasswordInput id="confirmPassword" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm new password" disabled={isPasswordLoading}/>
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handlePasswordChange} disabled={isPasswordLoading || !newPassword || !confirmPassword} className="w-full sm:w-auto">
            {isPasswordLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Change Password
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
