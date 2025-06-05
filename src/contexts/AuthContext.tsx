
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
      setFirebaseUser(fbUser); // Set Firebase user state immediately

      if (fbUser) {
        const userNodeRef = dbRef(db, `users/${fbUser.uid}`);
        try {
          let snapshot = await get(userNodeRef);

          if (!snapshot.exists() && fbUser.metadata.creationTime) {
            const creationTimestamp = new Date(fbUser.metadata.creationTime).getTime();
            const now = Date.now();

            // If user was created very recently, retry DB fetch after a short delay
            // as RTDB propagation might take a moment after signup.
            if ((now - creationTimestamp) < 5000) { // 5 second window
              console.log(`New user ${fbUser.uid}, attempting retry for RTDB data after signup.`);
              await new Promise(resolve => setTimeout(resolve, 1500)); // Wait 1.5s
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
            // Fallback: if user exists in Auth but not RTDB (e.g. manual creation/import)
            // Or, if initial signup RTDB write failed and retry also failed.
            console.warn(`User data not found in RTDB for UID: ${fbUser.uid}. Creating basic record.`);
            const defaultName = fbUser.displayName || fbUser.email?.split('@')[0] || "New User";
            const newAppUser: AppUser = {
              id: fbUser.uid,
              name: defaultName,
              email: fbUser.email!,
              avatarUrl: fbUser.photoURL || `https://placehold.co/100x100.png?text=${defaultName[0]?.toUpperCase() || 'U'}`,
              dataAiHint: 'person letter',
              roles: [], // New users get empty roles array
            };
            await set(userNodeRef, newAppUser);
            setCurrentUser(newAppUser);

            // Notify CEO about new registration
            const ceoNotificationRef = dbRef(db, `notifications/ceo_new_users/${fbUser.uid}`);
            await set(ceoNotificationRef, {
              newUserId: fbUser.uid, // Changed from userId to newUserId for clarity
              newUserName: newAppUser.name, // Changed from name to newUserName
              newUserEmail: newAppUser.email, // Changed from email to newUserEmail
              timestamp: serverTimestamp(),
            });
            console.log(`Notification sent (from AuthContext fallback) for new user: ${newAppUser.name}`);
          }
        } catch (error) {
          console.error("Error fetching/creating user in RTDB or sending notification:", error);
          setCurrentUser(null); // Ensure currentUser is null on error
        } finally {
          setLoading(false); // Set loading to false after all async ops for a logged-in user are done
        }
      } else { // No Firebase user (logged out)
        setCurrentUser(null);
        setLoading(false); // Set loading to false if no user
      }
    });

    return () => unsubscribe();
  }, []); // Empty dependency array ensures this runs once on mount

  return (
    <AuthContext.Provider value={{ currentUser, firebaseUser, loading, setCurrentUser }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
