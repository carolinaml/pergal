import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

export type StorageProvider = 'google_drive' | 'icloud';

export interface StorageAccount {
  id: string;
  user_id: string;
  provider: StorageProvider;
  provider_account_id: string;
  status: 'active' | 'revoked' | 'expired';
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export type StorageConnectionState =
  | { status: 'loading' }
  | { status: 'idle'; accounts: StorageAccount[] }
  | { status: 'connecting'; provider: StorageProvider }
  | { status: 'success'; provider: StorageProvider; account: StorageAccount }
  | { status: 'error'; error: string };

/**
 * Hook for managing storage account connections (Google Drive, iCloud)
 */
export function useStorageConnection(): {
  state: StorageConnectionState;
  connectProvider: (provider: StorageProvider) => Promise<void>;
  disconnectProvider: (accountId: string) => Promise<void>;
  refreshAccounts: () => Promise<void>;
} {
  const [state, setState] = useState<StorageConnectionState>({ status: 'loading' });

  // Fetch connected storage accounts
  const loadAccounts = useCallback(async () => {
    if (!supabase) {
      setState({ status: 'idle', accounts: [] });
      return;
    }

    try {
      const {
        data: { user }
      } = await supabase.auth.getUser();

      if (!user) {
        setState({ status: 'idle', accounts: [] });
        return;
      }

      const { data: accounts, error } = await supabase
        .from('storage_accounts')
        .select('*')
        .eq('user_id', user.id);

      if (error) throw error;

      setState({ status: 'idle', accounts: accounts || [] });
    } catch (error) {
      setState({
        status: 'error',
        error: error instanceof Error ? error.message : 'Failed to load storage accounts'
      });
    }
  }, []);

  // Load accounts on mount
  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  // Connect to a storage provider
  const connectProvider = useCallback(
    async (provider: StorageProvider) => {
      if (!supabase) throw new Error('Supabase not configured');

      setState({ status: 'connecting', provider });

      try {
        const {
          data: { user }
        } = await supabase.auth.getUser();

        if (!user) throw new Error('User not authenticated');

        // Call backend edge function to initiate OAuth flow
        const response = await fetch('/api/storage/connect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider, userId: user.id })
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Failed to connect provider');
        }

        const { redirectUrl } = await response.json();

        // Redirect to OAuth provider
        window.location.href = redirectUrl;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Connection failed';
        setState({ status: 'error', error: errorMessage });
      }
    },
    []
  );

  // Disconnect a storage account
  const disconnectProvider = useCallback(async (accountId: string) => {
    if (!supabase) throw new Error('Supabase not configured');

    try {
      // Update account status in database
      const { error } = await supabase
        .from('storage_accounts')
        .update({ status: 'revoked', updated_at: new Date().toISOString() })
        .eq('id', accountId);

      if (error) throw error;

      // Reload accounts
      await loadAccounts();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Disconnection failed';
      setState({ status: 'error', error: errorMessage });
    }
  }, [loadAccounts]);

  return {
    state,
    connectProvider,
    disconnectProvider,
    refreshAccounts: loadAccounts
  };
}

/**
 * Handle OAuth callback from storage providers
 * This should be called on the redirect URL page
 */
export async function handleStorageOAuthCallback() {
  if (!supabase) throw new Error('Supabase not configured');

  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const provider = params.get('provider') as StorageProvider | null;
  const state = params.get('state');
  const error = params.get('error');

  if (error) {
    throw new Error(`OAuth error: ${error}`);
  }

  if (!code || !provider) {
    throw new Error('Invalid callback parameters');
  }

  // Call backend edge function to exchange code for tokens
  const response = await fetch('/api/storage/callback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, provider, state })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to complete OAuth flow');
  }

  return response.json();
}
