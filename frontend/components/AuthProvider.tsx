"use client";

import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { toast } from "sonner";
import { auth } from "../lib/firebase";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      
      // Set or clear auth cookie based on user state
      if (nextUser) {
        try {
          const token = await nextUser.getIdToken();
          document.cookie = `firebase-auth-token=${token}; path=/; max-age=3600; SameSite=Lax`;
        } catch (error) {
          console.error("Failed to get ID token", error);
        }
      } else {
        // Clear cookie on logout
        document.cookie = "firebase-auth-token=; path=/; max-age=0";
      }
      
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Failed to sign in with Google", error);
      toast.error("Sign-in failed. Please try again.");
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setLoading(true);
    try {
      // Clear auth cookie first
      document.cookie = "firebase-auth-token=; path=/; max-age=0";
      await signOut(auth);
      // Redirect to login after successful sign out
      window.location.href = "/login";
    } catch (error) {
      console.error("Failed to sign out", error);
      toast.error("Sign-out failed. Please try again.");
      setLoading(false);
    }
  }, []);

  const value: AuthContextValue = {
    user,
    loading,
    loginWithGoogle,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
