import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  ensureUserProfile,
  logAuthDiagnostic,
  requestPasswordReset,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  updateUserPassword,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(isSupabaseConfigured && supabase));
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const authEventSeenRef = useRef(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined;
    }

    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      authEventSeenRef.current = true;
      logAuthDiagnostic('auth_state_change', {
        event,
        hasUser: Boolean(nextSession?.user?.id),
        hasSession: Boolean(nextSession?.access_token),
      });
      setSession(nextSession || null);
      setUser(nextSession?.user || null);
      setLoading(false);

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      } else if (event === 'SIGNED_IN' && nextSession?.user) {
        ensureUserProfile(nextSession.user);
      }
    });

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active || authEventSeenRef.current) return;
        const currentSession = data?.session || null;
        logAuthDiagnostic('session_restored', {
          hasUser: Boolean(currentSession?.user?.id),
          hasSession: Boolean(currentSession?.access_token),
        });
        setSession(currentSession);
        setUser(currentSession?.user || null);
        setLoading(false);
      })
      .catch(() => {
        if (!active || authEventSeenRef.current) return;
        setSession(null);
        setUser(null);
        setLoading(false);
      });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (credentials) => {
    const res = await signInWithEmail(credentials);
    if (res?.session && res?.user) {
      setSession(res.session);
      setUser(res.user);
      setLoading(false);
    }
    return res;
  }, []);

  const signUp = useCallback(async (payload) => {
    const res = await signUpWithEmail(payload);
    if (res?.session && res?.user) {
      setSession(res.session);
      setUser(res.user);
      setLoading(false);
    }
    return res;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await signOutUser();
    } finally {
      setSession(null);
      setUser(null);
      setIsPasswordRecovery(false);
    }
  }, []);

  const forgotPassword = useCallback(async (email) => {
    return requestPasswordReset(email);
  }, []);

  const resetPassword = useCallback(async (newPassword) => {
    const res = await updateUserPassword(newPassword);
    setIsPasswordRecovery(false);
    return res;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAuthenticated: Boolean(user),
        authConfigured: isSupabaseConfigured,
        isPasswordRecovery,
        signIn,
        signUp,
        signOut,
        forgotPassword,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
