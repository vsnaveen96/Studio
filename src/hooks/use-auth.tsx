
'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut as firebaseSignOut,
  updateProfile,
  updatePassword,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
  User 
} from 'firebase/auth';
import { useRouter, usePathname } from 'next/navigation';
import { auth, database } from '@/lib/firebase';
import { ref, remove as firebaseRemove, set as firebaseSet } from 'firebase/database';


interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (email: string, pass: string, displayName: string) => Promise<any>;
  signIn: (email: string, pass: string) => Promise<any>;
  signOut: () => Promise<void>;
  updateUserName: (displayName: string) => Promise<void>;
  updateUserPassword: (newPassword: string) => Promise<void>;
  reauthenticate: (password: string) => Promise<void>;
  deleteUserAccount: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signUp: async () => {},
  signIn: async () => {},
  signOut: async () => {},
  updateUserName: async () => {},
  updateUserPassword: async () => {},
  reauthenticate: async () => {},
  deleteUserAccount: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
      if (user && pathname === '/login') {
        router.replace('/');
      } else if (!user && pathname !== '/login') {
        router.replace('/login');
      }
    });

    return () => unsubscribe();
  }, [router, pathname]);

  const signUp = async (email: string, pass: string, displayName: string) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
    const createdUser = userCredential.user;
    if (createdUser) {
      await updateProfile(createdUser, { displayName });
      
      // Save user profile to Realtime Database
      const userProfileRef = ref(database, `users/${createdUser.uid}/profile`);
      await firebaseSet(userProfileRef, {
        name: displayName,
        email: email
      });

      // This is to make sure the user state is updated with the new display name
      setUser({ ...createdUser, displayName });
    }
    return userCredential;
  };

  const signIn = (email: string, pass: string) => {
    return signInWithEmailAndPassword(auth, email, pass);
  };

  const signOut = () => {
    return firebaseSignOut(auth);
  };

  const updateUserName = async (displayName: string) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, { displayName });

      // Update name in Realtime Database as well
      const userProfileRef = ref(database, `users/${auth.currentUser.uid}/profile/name`);
      await firebaseSet(userProfileRef, displayName);

       // This is to make sure the user state is updated with the new display name
      setUser({ ...auth.currentUser, displayName });
    } else {
      throw new Error("No user is currently signed in.");
    }
  };

  const updateUserPassword = async (newPassword: string) => {
    if (auth.currentUser) {
      await updatePassword(auth.currentUser, newPassword);
    } else {
      throw new Error("No user is currently signed in.");
    }
  };

  const reauthenticate = async (password: string) => {
    const currentUser = auth.currentUser;
    if (currentUser && currentUser.email) {
      const credential = EmailAuthProvider.credential(currentUser.email, password);
      await reauthenticateWithCredential(currentUser, credential);
    } else {
      throw new Error("User not found or email not available for re-authentication.");
    }
  };

  const deleteUserAccount = async (password: string) => {
    const currentUser = auth.currentUser;
    if (currentUser) {
      try {
        // Re-authenticate first to ensure security
        await reauthenticate(password);
        
        // Correctly reference the entire user data node
        const userDbRef = ref(database, `users/${currentUser.uid}`);
        
        // After successful re-authentication, delete all user data from the database
        await firebaseRemove(userDbRef);

        // Finally, delete the user account from Firebase Authentication
        await deleteUser(currentUser);
      } catch (error: any) {
        if (error.code === 'auth/wrong-password') {
            throw new Error('Incorrect password. Please try again.');
        }
        // Provide a more generic but helpful error for other cases
        throw new Error('Failed to delete account. ' + error.message);
      }
    } else {
      throw new Error("No user is currently signed in.");
    }
  };

  const value = {
    user,
    loading,
    signUp,
    signIn,
    signOut,
    updateUserName,
    updateUserPassword,
    reauthenticate,
    deleteUserAccount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  return useContext(AuthContext);
};
