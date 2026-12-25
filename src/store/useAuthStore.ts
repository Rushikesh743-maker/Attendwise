import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { clearAllDatabaseData } from '@/db/database';

export interface CloudUserProfile {
  id: string;
  fullName: string | null;
  username: string | null;
  collegeName: string | null;
  createdAt: string;
}

interface AuthState {
  user: User | null;
  session: Session | null;
  cloudProfile: CloudUserProfile | null;
  isAuthLoading: boolean;
  isPasswordRecovery: boolean;
  pendingVerificationEmail: string | null;

  initializeAuth: () => () => void;
  refreshCloudProfile: (userId: string) => Promise<void>;
  signUp: (input: {
    fullName: string;
    username?: string;
    email: string;
    password: string;
  }) => Promise<{ needsEmailVerification: boolean; error?: string }>;
  signIn: (input: {
    email: string;
    password: string;
  }) => Promise<{ error?: string; needsVerification?: boolean }>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<{ error?: string }>;
  updatePassword: (newPassword: string) => Promise<{ error?: string }>;
  resendVerificationEmail: (email: string) => Promise<{ error?: string }>;
  updateDisplayName: (fullName: string) => Promise<{ error?: string }>;
  deleteAccount: () => Promise<{ error?: string }>;
  clearPasswordRecovery: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  cloudProfile: null,
  isAuthLoading: true,
  isPasswordRecovery: false,
  pendingVerificationEmail: null,

  initializeAuth: () => {
    if (!isSupabaseConfigured || !supabase) {
      set({ isAuthLoading: false, user: null, session: null });
      return () => {};
    }

    supabase.auth.getSession().then(({ data }) => {
      set({
        session: data.session ?? null,
        user: data.session?.user ?? null,
        isAuthLoading: false,
      });
      if (data.session?.user) {
        get().refreshCloudProfile(data.session.user.id);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        set({
          session: newSession ?? null,
          user: newSession?.user ?? null,
          isAuthLoading: false,
          isPasswordRecovery:
            event === 'PASSWORD_RECOVERY' ? true : get().isPasswordRecovery,
        });
        if (newSession?.user) {
          get().refreshCloudProfile(newSession.user.id);
        } else {
          set({ cloudProfile: null });
        }
      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };
  },

  refreshCloudProfile: async (userId: string) => {
    if (!supabase) return;
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, username, college_name, created_at')
      .eq('id', userId)
      .maybeSingle();

    if (data) {
      set({
        cloudProfile: {
          id: data.id,
          fullName: data.full_name,
          username: data.username,
          collegeName: data.college_name,
          createdAt: data.created_at,
        },
      });
    }
  },

  signUp: async ({ fullName, username, email, password }) => {
    if (!supabase) {
      return { needsEmailVerification: false, error: 'Supabase is not configured.' };
    }

    const cleanUsername = username?.trim();
    if (cleanUsername) {
      const { data: available, error: rpcErr } = await supabase.rpc(
        'is_username_available',
        { candidate: cleanUsername }
      );
      if (!rpcErr && available === false) {
        return {
          needsEmailVerification: false,
          error: 'That username is already taken. Try another one!',
        };
      }
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          full_name: fullName.trim(),
          username: cleanUsername || null,
        },
      },
    });

    if (error) {
      return { needsEmailVerification: false, error: error.message };
    }

    const needsEmailVerification = !data.session;
    if (needsEmailVerification) {
      set({ pendingVerificationEmail: email.trim() });
    }
    return { needsEmailVerification };
  },

  signIn: async ({ email, password }) => {
    if (!supabase) return { error: 'Supabase is not configured.' };

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes('email not confirmed')) {
        set({ pendingVerificationEmail: email.trim() });
        return {
          error: 'Please verify your email before logging in.',
          needsVerification: true,
        };
      }
      return { error: error.message };
    }

    set({
      session: data.session,
      user: data.user,
      pendingVerificationEmail: null,
    });
    return {};
  },

  signOut: async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    await clearAllDatabaseData();
    set({
      user: null,
      session: null,
      cloudProfile: null,
      isPasswordRecovery: false,
      pendingVerificationEmail: null,
    });
  },

  sendPasswordReset: async (email) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) return { error: error.message };
    return {};
  },

  updatePassword: async (newPassword) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: error.message };
    set({ isPasswordRecovery: false });
    return {};
  },

  resendVerificationEmail: async (email) => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/login` },
    });
    if (error) return { error: error.message };
    return {};
  },

  updateDisplayName: async (fullName) => {
    const user = get().user;
    if (!supabase || !user) return { error: 'Not signed in.' };
    const clean = fullName.trim();
    const { error: authErr } = await supabase.auth.updateUser({
      data: { full_name: clean },
    });
    if (authErr) return { error: authErr.message };

    const { error: dbErr } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        full_name: clean,
        updated_at: new Date().toISOString(),
      });
    if (dbErr) return { error: dbErr.message };
    await get().refreshCloudProfile(user.id);
    return {};
  },

  deleteAccount: async () => {
    if (!supabase) return { error: 'Supabase is not configured.' };
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return { error: error.message };
    await clearAllDatabaseData();
    await supabase.auth.signOut();
    set({
      user: null,
      session: null,
      cloudProfile: null,
      isPasswordRecovery: false,
    });
    return {};
  },

  clearPasswordRecovery: () => set({ isPasswordRecovery: false }),
}));
