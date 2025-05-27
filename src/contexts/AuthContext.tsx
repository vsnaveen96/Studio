
"use client";

import type { User as FirebaseUser } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import type { ReactNode } from "react";
import React, { createContext, useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase"; 
import type { User as AppUser } from "@/types";
import { getDatabase, ref as dbRef, get, set } from "firebase/database"; 

interface AuthContextType {
  currentUser: AppUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  setCurrentUser: (user: AppUser | null) => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        const userNodeRef = dbRef(db, `users/${fbUser.uid}`);
        try {
          const snapshot = await get(userNodeRef);
          if (snapshot.exists()) {
            setCurrentUser({ id: fbUser.uid, ...snapshot.val() } as AppUser);
          } else {
            // This case should be less common for new sign-ups if login/page.tsx handles it first.
            // This acts as a fallback or for users created via other means (e.g. Firebase console)
            console.warn(`User data not found in RTDB for UID: ${fbUser.uid}. Creating basic record.`);
            const defaultName = fbUser.displayName || fbUser.email?.split('@')[0] || "New User";
            const newAppUser: AppUser = {
              id: fbUser.uid,
              name: defaultName,
              email: fbUser.email!,
              avatarUrl: fbUser.photoURL || `https://placehold.co/100x100.png?text=${defaultName[0]?.toUpperCase() || 'U'}`,
              dataAiHint: 'person letter', 
              role: null, 
            };
            await set(userNodeRef, newAppUser);
            setCurrentUser(newAppUser);
          }
        } catch (error) {
          console.error("Error fetching/creating user in RTDB:", error);
          setCurrentUser(null); 
        }
      } else {
        setCurrentUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, firebaseUser, loading, setCurrentUser }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
