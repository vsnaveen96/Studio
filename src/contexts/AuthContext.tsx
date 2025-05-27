
"use client";

import type { User as FirebaseUser } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import type { ReactNode } from "react";
import React, { createContext, useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import type { User as AppUser } from "@/types";
import { getUserById, mockUsers } from "@/lib/mock-data"; // Using mock for now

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
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        // In a real app, you'd fetch user profile from Firestore based on user.uid
        // For now, let's find a mock user by email or pick one
        const matchedMockUser = mockUsers.find(mockUser => mockUser.email === user.email);
        if (matchedMockUser) {
          setCurrentUser(matchedMockUser);
        } else {
          // Fallback or create a new AppUser from FirebaseUser
           setCurrentUser({
             id: user.uid,
             name: user.displayName || user.email || "Anonymous User",
             email: user.email || "",
             avatarUrl: user.photoURL || `https://placehold.co/100x100.png`,
             dataAiHint: 'person'
           });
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
