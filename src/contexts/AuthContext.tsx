
"use client";

import type { User as FirebaseUser } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import type { ReactNode } from "react";
import React, { createContext, useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase";
import type { User as AppUser } from "@/types";
import { getDatabase, ref as dbRef, get, set, serverTimestamp } from "firebase/database";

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
          let snapshot = await get(userNodeRef);

          if (!snapshot.exists() && fbUser.metadata.creationTime) {
            const creationTimestamp = new Date(fbUser.metadata.creationTime).getTime();
            const now = Date.now();

            if ((now - creationTimestamp) < 5000) {
              console.log(`New user ${fbUser.uid}, attempting retry for RTDB data after signup.`);
              await new Promise(resolve => setTimeout(resolve, 1500));
              snapshot = await get(userNodeRef);
            }
          }

          if (snapshot.exists()) {
            const userDataFromDb = snapshot.val();
            setCurrentUser({
              id: fbUser.uid,
              ...userDataFromDb,
              roles: userDataFromDb.roles || [], // Ensure roles is always an array
            } as AppUser);
          } else {
            console.warn(`User data not found in RTDB for UID: ${fbUser.uid} (Creation: ${fbUser.metadata.creationTime || 'N/A'}). This might happen if signup form didn't write to RTDB or if user was created externally. AuthContext is creating basic record.`);
            const defaultName = fbUser.displayName || fbUser.email?.split('@')[0] || "New User";
            const newAppUser: AppUser = {
              id: fbUser.uid,
              name: defaultName,
              email: fbUser.email!,
              avatarUrl: fbUser.photoURL || `https://placehold.co/100x100.png?text=${defaultName[0]?.toUpperCase() || 'U'}`,
              dataAiHint: 'person letter',
              roles: [], 
            };
            await set(userNodeRef, newAppUser);
            setCurrentUser(newAppUser);

            const ceoNotificationRef = dbRef(db, `notifications/ceo_new_users/${fbUser.uid}`);
            await set(ceoNotificationRef, {
              name: newAppUser.name,
              email: newAppUser.email,
              timestamp: serverTimestamp(),
              userId: fbUser.uid,
            });
            console.log(`Notification sent (from AuthContext fallback) for new user: ${newAppUser.name}`);
          }
        } catch (error) {
          console.error("Error fetching/creating user in RTDB or sending notification:", error);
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
