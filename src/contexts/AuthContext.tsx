
"use client";

import type { User as FirebaseUser } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import type { ReactNode } from "react";
import React, { createContext, useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase";
import type { User as AppUser, UserRole } from "@/types";
import { ALL_AVAILABLE_ROLES } from "@/types"; // Import ALL_AVAILABLE_ROLES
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
            if ((now - creationTimestamp) < 5000) { // Retry for newly created users
              await new Promise(resolve => setTimeout(resolve, 1500));
              snapshot = await get(userNodeRef);
            }
          }

          if (snapshot.exists()) {
            const userDataFromDb = snapshot.val();
            let appUserRoles: UserRole[] = [];
            const dbRoles = userDataFromDb.roles;

            if (Array.isArray(dbRoles)) {
              appUserRoles = dbRoles.filter(role => ALL_AVAILABLE_ROLES.includes(role as UserRole));
            } else if (typeof dbRoles === 'string') {
              if (ALL_AVAILABLE_ROLES.includes(dbRoles as UserRole)) {
                appUserRoles = [dbRoles as UserRole];
              }
            } else if (typeof dbRoles === 'object' && dbRoles !== null) {
              // Handle cases where Firebase might store array-like data as an object
              appUserRoles = Object.values(dbRoles)
                .filter(role => typeof role === 'string' && ALL_AVAILABLE_ROLES.includes(role as UserRole)) as UserRole[];
            }
            // If dbRoles is null, undefined, or an unhandled type, appUserRoles remains []

            setCurrentUser({
              id: fbUser.uid,
              ...userDataFromDb,
              roles: appUserRoles, // Use the processed roles
            } as AppUser);
          } else {
            // User exists in Auth but not in RTDB, create a basic record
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

            // Notify CEO about new user registration
            const ceoNotificationRef = dbRef(db, `notifications/ceo_new_users/${fbUser.uid}`);
            await set(ceoNotificationRef, {
              newUserId: fbUser.uid,
              newUserName: newAppUser.name,
              newUserEmail: newAppUser.email,
              timestamp: serverTimestamp(),
            });
          }
        } catch (error) {
          console.error("Error fetching/creating user in RTDB or sending notification:", error);
          setCurrentUser(null); // Ensure currentUser is null on error
        } finally {
          setLoading(false); // Set loading to false after all async operations are done
        }
      } else {
        // No Firebase user
        setCurrentUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, firebaseUser, loading, setCurrentUser }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
