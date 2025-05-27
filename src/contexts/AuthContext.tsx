
"use client";

import type { User as FirebaseUser } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import type { ReactNode } from "react";
import React, { createContext, useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import type { User as AppUser } from "@/types";
import { mockUsers, addUserToMock, getUserById } from "@/lib/mock-data";

interface AuthContextType {
  currentUser: AppUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  setCurrentUser: (user: AppUser | null) => void; // To allow manual update after profile change
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        let appUser = mockUsers.find(mockUser => mockUser.email === user.email);
        
        if (!appUser) {
          // If user signed up and is not in mockUsers, create and add them
          const newAppUser: AppUser = {
            id: user.uid,
            name: user.displayName || user.email || "New User",
            email: user.email!, // Firebase user from onAuthStateChanged will have email if signed up
            avatarUrl: user.photoURL || `https://placehold.co/100x100.png?text=${user.email?.[0].toUpperCase() || 'U'}`,
            dataAiHint: 'person', // Generic hint for new users
            role: undefined, // New users don't have a role initially
          };
          appUser = await addUserToMock(newAppUser);
        }
        setCurrentUser(appUser || null); // appUser might be null if addUserToMock had issues, though unlikely here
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
