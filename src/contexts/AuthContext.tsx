
"use client";

import type { User as FirebaseUser } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import type { ReactNode } from "react";
import React, { createContext, useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase"; // db is from firebase.ts, already Realtime Database
import type { User as AppUser } from "@/types";
import { getDatabase, ref as dbRef, get, set } from "firebase/database"; // dbRef is aliased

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
            setCurrentUser(snapshot.val() as AppUser);
          } else {
            // User exists in Firebase Auth but not in RTDB (e.g., first sign-up)
            const newAppUser: AppUser = {
              id: fbUser.uid,
              name: fbUser.displayName || fbUser.email?.split('@')[0] || "New User",
              email: fbUser.email!,
              avatarUrl: fbUser.photoURL || `https://placehold.co/100x100.png?text=${fbUser.email?.[0].toUpperCase() || 'U'}`,
              dataAiHint: 'person', // Generic hint
              role: null, // New users don't have a role initially, use null instead of undefined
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
