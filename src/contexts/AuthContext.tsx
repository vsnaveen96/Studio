
"use client";

import type { User as FirebaseUser } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import type { ReactNode } from "react";
import React, { createContext, useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase";
import type { User as AppUser, UserRole } from "@/types";
import { ALL_AVAILABLE_ROLES } from "@/types";
import { getDatabase, ref as dbRef, get, set, serverTimestamp } from "firebase/database";
import { getTasksByUserId, getAllProjects, sendUserNotification } from "@/lib/mock-data";
import { startOfDay, isPast, isSameDay, addDays, parseISO } from "date-fns";


interface AuthContextType {
  currentUser: AppUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  setCurrentUser: (user: AppUser | null) => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const getCompletedColumnId = (columns?: any[]): string | null => {
  if (!columns || columns.length === 0) return null;
  const completedColumn = columns.find(col => col.name.toLowerCase() === 'completed');
  return completedColumn ? completedColumn.id : null;
};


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
            
            const dbRolesField = userDataFromDb.roles;
            const dbRoleField = userDataFromDb.role;

            if (dbRolesField) {
              if (Array.isArray(dbRolesField)) {
                appUserRoles = dbRolesField.filter(role => ALL_AVAILABLE_ROLES.includes(role as UserRole));
              } else if (typeof dbRolesField === 'object' && dbRolesField !== null) {
                appUserRoles = Object.values(dbRolesField)
                  .filter(role => typeof role === 'string' && ALL_AVAILABLE_ROLES.includes(role as UserRole)) as UserRole[];
              } else if (typeof dbRolesField === 'string' && ALL_AVAILABLE_ROLES.includes(dbRolesField as UserRole)) {
                appUserRoles = [dbRolesField as UserRole];
              }
            }

            if (appUserRoles.length === 0 && dbRoleField && typeof dbRoleField === 'string' && ALL_AVAILABLE_ROLES.includes(dbRoleField as UserRole)) {
              appUserRoles = [dbRoleField as UserRole];
            }

            const finalUser = {
              id: fbUser.uid,
              ...userDataFromDb,
              roles: appUserRoles,
            } as AppUser;

            setCurrentUser(finalUser);

            // --- Time-based Notification Check ---
            try {
              const [tasks, projects] = await Promise.all([getTasksByUserId(finalUser.id), getAllProjects()]);
              const today = startOfDay(new Date());
              
              for (const task of tasks) {
                const projectForTask = projects.find(p => p.id === task.projectId);
                if (!projectForTask || !projectForTask.columns) continue;

                const completedColumnId = getCompletedColumnId(projectForTask.columns);
                if (task.dueDate && task.columnId !== completedColumnId) {
                  try {
                    const taskDueDate = startOfDay(parseISO(task.dueDate));
                    
                    // Overdue Check
                    if (isPast(taskDueDate) && !isSameDay(taskDueDate, today)) {
                      await sendUserNotification(finalUser, {
                        type: 'task_overdue', title: "Task Overdue",
                        messageSnippet: `Task '${task.title}' in project '${projectForTask.name}' was due on ${new Date(task.dueDate!).toLocaleDateString()}.`,
                        entityId: task.id, entityName: task.title,
                        navigateTo: `/projects/${projectForTask.id}${task.phaseId ? '/phases/' + task.phaseId : ''}`,
                      });
                    }
                    
                    // Due Soon Check
                    const twoDaysFromNow = startOfDay(addDays(today, 2));
                    if (isSameDay(taskDueDate, twoDaysFromNow)) {
                      await sendUserNotification(finalUser, {
                        type: 'task_due_soon', title: "Task Due Soon",
                        messageSnippet: `Task '${task.title}' in project '${projectForTask.name}' is due in 2 days.`,
                        entityId: task.id, entityName: task.title,
                        navigateTo: `/projects/${projectForTask.id}${task.phaseId ? '/phases/' + task.phaseId : ''}`,
                      });
                    }
                  } catch(dateError) {
                    console.warn(`Could not parse due date for task ${task.id} during global check: ${task.dueDate}`, dateError);
                  }
                }
              }
            } catch (notificationCheckError) {
              console.error("Error during time-based notification check on auth:", notificationCheckError);
            }
            // --- End Notification Check ---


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
