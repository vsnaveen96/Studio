
"use client";

import { useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { ref as dbRef, set, serverTimestamp } from "firebase/database"; 
import type { User as AppUser } from "@/types";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { AppLogo } from "@/components/AppLogo"; // Import AppLogo
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Image as ImageIcon } from "lucide-react";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const MAX_PHOTO_SIZE_CHARS = 10000; // Approx 7.5KB for base64

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("login"); 
  const router = useRouter();
  const { toast } = useToast();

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
          setPhotoBase64(null);
          setPhotoPreview(null);
        } else {
          setPhotoBase64(base64String);
          setPhotoPreview(base64String);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAuth = async (isSignUp: boolean = false) => {
    setIsLoading(true);
    try {
      if (isSignUp) {
        if (!name.trim()) {
          toast({ title: "Validation Error", description: "Full name is required.", variant: "destructive" });
          setIsLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          toast({ title: "Password Mismatch", description: "Passwords do not match.", variant: "destructive" });
          setIsLoading(false);
          return;
        }
        if (password.length < 6) {
          toast({ title: "Password Too Short", description: "Password must be at least 6 characters long.", variant: "destructive" });
          setIsLoading(false);
          return;
        }

        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const firebaseUser = userCredential.user;

        const newAppUser: AppUser = {
          id: firebaseUser.uid,
          name: name,
          email: firebaseUser.email!,
          avatarUrl: photoBase64 || `https://placehold.co/100x100.png?text=${name[0]?.toUpperCase() || 'U'}`,
          dataAiHint: photoBase64 ? 'custom portrait' : 'person letter',
          roles: [],
        };

        await set(dbRef(db, `users/${firebaseUser.uid}`), newAppUser);

        // Send notification to CEO
        const ceoNotificationRef = dbRef(db, `notifications/ceo_new_users/${firebaseUser.uid}`);
        await set(ceoNotificationRef, {
          name: newAppUser.name,
          email: newAppUser.email,
          timestamp: serverTimestamp(),
          userId: firebaseUser.uid,
          newUserId: firebaseUser.uid, // Ensure newUserId is present for notification type
          newUserEmail: newAppUser.email,
          newUserName: newAppUser.name,
        });
        console.log(`Notification sent (from login/page) for new user: ${newAppUser.name}`);


        toast({ title: "Account Created", description: "Successfully signed up! Please log in." });
        
        setName("");
        setConfirmPassword("");
        setPhotoBase64(null);
        setPhotoPreview(null);
        setEmail(""); 
        setPassword("");
        setActiveTab("login"); 

      } else { // Login
        await signInWithEmailAndPassword(auth, email, password);
        router.push("/my-tasks"); 
      }
    } catch (error: any) {
      toast({
        title: "Authentication Failed",
        description: error.message || "Please check your credentials.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="mb-8">
        <AppLogo className="text-2xl" /> {/* Use AppLogo component here */}
      </div>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full max-w-md">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="login">Login</TabsTrigger>
          <TabsTrigger value="signup">Sign Up</TabsTrigger>
        </TabsList>
        <TabsContent value="login">
          <Card>
            <CardHeader>
              <CardTitle>Login to Your Account</CardTitle>
              <CardDescription>Enter your credentials to access Saraswate TaskFlow.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email-login">Email</Label>
                <Input id="email-login" type="email" placeholder="m@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isLoading} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password-login">Password</Label>
                <PasswordInput id="password-login" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading} placeholder="Enter your password"/>
              </div>
            </CardContent>
            <CardFooter>
              <Button className="w-full" onClick={() => handleAuth(false)} disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Login
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        <TabsContent value="signup">
           <Card>
            <CardHeader>
              <CardTitle>Create an Account</CardTitle>
              <CardDescription>Join Saraswate TaskFlow to manage your tasks efficiently.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name-signup">Full Name</Label>
                <Input id="name-signup" type="text" placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} disabled={isLoading} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-signup">Email</Label>
                <Input id="email-signup" type="email" placeholder="m@example.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isLoading} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password-signup">Password</Label>
                <PasswordInput id="password-signup" value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading} placeholder="Choose a password (min 6 chars)"/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password-signup">Confirm New Password</Label>
                <PasswordInput id="confirm-password-signup" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={isLoading} placeholder="Re-enter your password"/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="photo-signup">Profile Photo (Optional)</Label>
                <div className="flex items-center gap-4">
                    <Avatar className="h-16 w-16">
                        <AvatarImage src={photoPreview || undefined} alt="Photo Preview" data-ai-hint="person portrait" />
                        <AvatarFallback><ImageIcon className="h-8 w-8 text-muted-foreground" /></AvatarFallback>
                    </Avatar>
                    <Input id="photo-signup" type="file" accept="image/*" onChange={handlePhotoChange} className="text-sm" disabled={isLoading}/>
                </div>
                <p className="text-xs text-muted-foreground">Max {Math.round(MAX_PHOTO_SIZE_CHARS * 3/4 / 1024)}KB (base64). Aim for &lt;7KB: use <a href="https://image.pi7.org/reduce-image-size-in-kb" target="_blank" rel="noopener noreferrer" className="underline">image.pi7.org</a></p>
              </div>
            </CardContent>
            <CardFooter>
              <Button className="w-full" onClick={() => handleAuth(true)} disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sign Up
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

    