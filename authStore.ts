import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import type { Profile } from '@/types';
import { supabase } from '@/services/supabase';
import { getCurrentProfile } from '@/services/authService';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  isLoading: boolean;
  isAdmin: boolean;
  initialize: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  profile: null,
  isLoading: true,
  isAdmin: false,

  initialize: async () => {
    set({ isLoading: true });

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.user) {
      const profile = await getCurrentProfile(session.user.id);
      set({
        session,
        profile,
        isAdmin: profile?.role === 'admin' || profile?.role === 'moderator',
        isLoading: false,
      });
    } else {
      set({ session: null, profile: null, isAdmin: false, isLoading: false });
    }

    supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (newSession?.user) {
        const profile = await getCurrentProfile(newSession.user.id);
        set({
          session: newSession,
          profile,
          isAdmin: profile?.role === 'admin' || profile?.role === 'moderator',
        });
      } else {
        set({ session: null, profile: null, isAdmin: false });
      }
    });
  },

  refreshProfile: async () => {
    const { session } = get();
    if (!session?.user) return;
    const profile = await getCurrentProfile(session.user.id);
    set({ profile, isAdmin: profile?.role === 'admin' || profile?.role === 'moderator' });
  },

  clear: () => set({ session: null, profile: null, isAdmin: false }),
}));
