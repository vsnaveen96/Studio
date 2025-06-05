
"use client";

import type { User as FirebaseUser } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import type { ReactNode } from "react";
import React, { createContext, useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase";
import type { User as AppUser, UserRole } from "@/types";
import { ALL_AVAILABLE_ROLES } from "@/types";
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
              await new Promise(resolve => setTimeout(resolve, 1500));
              snapshot = await get(userNodeRef);
            }
          }

          if (snapshot.exists()) {
            const userDataFromDb = snapshot.val();
            let appUserRoles: UserRole[] = [];
            
            const dbRolesField = userDataFromDb.roles; // Newer array/object field
            const dbRoleField = userDataFromDb.role;   // Older string field

            if (dbRolesField) { // Prioritize the 'roles' field
              if (Array.isArray(dbRolesField)) {
                appUserRoles = dbRolesField.filter(role => ALL_AVAILABLE_ROLES.includes(role as UserRole));
              } else if (typeof dbRolesField === 'object' && dbRolesField !== null) {
                // Handles Firebase storing arrays as objects like {"0": "RoleA", "1": "RoleB"}
                appUserRoles = Object.values(dbRolesField)
                  .filter(role => typeof role === 'string' && ALL_AVAILABLE_ROLES.includes(role as UserRole)) as UserRole[];
              } else if (typeof dbRolesField === 'string' && ALL_AVAILABLE_ROLES.includes(dbRolesField as UserRole)) {
                // Should not happen if 'roles' is meant to be multi-value, but handles it.
                appUserRoles = [dbRolesField as UserRole];
              }
            }

            // Fallback to the old 'role' field if 'roles' didn't yield any valid roles
            if (appUserRoles.length === 0 && dbRoleField && typeof dbRoleField === 'string' && ALL_AVAILABLE_ROLES.includes(dbRoleField as UserRole)) {
              appUserRoles = [dbRoleField as UserRole];
            }

            setCurrentUser({
              id: fbUser.uid,
              ...userDataFromDb, // Spreads all fields from DB like email, name, avatarUrl
              roles: appUserRoles, // Use the robustly processed roles
            } as AppUser);

          } else {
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
              newUserId: fbUser.uid,
              newUserName: newAppUser.name,
              newUserEmail: newAppUser.email,
              timestamp: serverTimestamp(),
            });
          }
        } catch (error) {
          console.error("Error fetching/creating user in RTDB or sending notification:", error);
          setCurrentUser(null);
        } finally {
          setLoading(false); 
        }
      } else {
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
