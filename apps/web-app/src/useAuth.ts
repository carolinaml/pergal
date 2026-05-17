import { useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { hasSupabaseConfig, supabase } from './supabaseClient';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export type AuthState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  | { status: 'authenticated'; user: User; session: Session; storageProvider?: 'google_drive' | 'icloud' }
  | { status: 'demo' };

export type StorageProvider = 'google_drive' | 'icloud';

export function useAuth(): AuthState {
  const [authState, setAuthState] = useState<AuthState>(
    hasSupabaseConfig ? { status: 'loading' } : { status: 'demo' }
  );

  useEffect(() => {
    if (!supabase) {
      setAuthState({ status: 'demo' });
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        const storageProvider = session.user.user_metadata?.storage_provider as StorageProvider | undefined;
        setAuthState({ status: 'authenticated', user: session.user, session, storageProvider });
      } else {
        setAuthState({ status: 'unauthenticated' });
      }
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        const storageProvider = session.user.user_metadata?.storage_provider as StorageProvider | undefined;
        setAuthState({ status: 'authenticated', user: session.user, session, storageProvider });
      } else {
        setAuthState({ status: 'unauthenticated' });
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return authState;
}

/**
 * Initiate storage connection automatically during login
 * This happens after successful authentication
 */
async function autoConnectStorage(provider: StorageProvider) {
  if (!supabase || !supabaseUrl || !supabaseAnonKey) return;

  try {
    const {
      data: { session }
    } = await supabase.auth.getSession();

    if (!session?.user) return;

    // Call the storage-connect edge function to get OAuth redirect URL
    const response = await fetch(`${supabaseUrl}/functions/v1/storage-connect`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
        'apikey': supabaseAnonKey
      },
      body: JSON.stringify({ 
        provider, 
        userId: session.user.id
      })
    });

    if (!response.ok) {
      console.warn('Failed to auto-connect storage:', await response.text());
      return;
    }

    const { redirectUrl } = await response.json();
    
    // Store the fact that we're auto-connecting so we can handle the callback
    sessionStorage.setItem('auto_connecting_storage', 'true');
    
    // Redirect to OAuth provider
    window.location.href = redirectUrl;
  } catch (error) {
    console.warn('Error in auto-connect storage:', error);
  }
}

export async function signInWithGoogle() {
  if (!supabase) return;
  
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { 
      redirectTo: `${window.location.origin}?auth_provider=google`,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent'
      }
    }
  });
}

export async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

/**
 * Handle auth callback and auto-connect storage
 * Call this on app mount or after redirect
 */
export function useAuthCallback() {
  useEffect(() => {
    // Check URL params for auth provider
    const params = new URLSearchParams(window.location.search);
    const authProvider = params.get('auth_provider');
    
    if (authProvider !== 'google' || !supabase) return;

    // Check if user just authenticated
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session && session.user) {
        // Auto-connect Google Drive
        autoConnectStorage('google_drive');
      }
    });
  }, []);
}
