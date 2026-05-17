import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStorageConnection, type StorageProvider } from './useStorageConnection';

export function StorageConnectScreen() {
  const { state, connectProvider, disconnectProvider } = useStorageConnection();
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);

  const isLoading = state.status === 'loading';
  const isConnecting = state.status === 'connecting';
  const accounts = state.status === 'idle' ? state.accounts : [];

  const handleConnect = async (provider: StorageProvider) => {
    try {
      await connectProvider(provider);
    } catch (error) {
      console.error(`Failed to connect ${provider}:`, error);
    }
  };

  const handleDisconnect = async (accountId: string) => {
    setDisconnectingId(accountId);
    try {
      await disconnectProvider(accountId);
    } finally {
      setDisconnectingId(null);
    }
  };

  const googleAccount = accounts.find(acc => acc.provider === 'google_drive' && acc.status === 'active');
  const icloudAccount = accounts.find(acc => acc.provider === 'icloud' && acc.status === 'active');

  return (
    <View style={styles.screen}>
      <View style={styles.container}>
        <Text style={styles.title}>Connect Storage</Text>
        <Text style={styles.subtitle}>
          Connect your Google Drive or iCloud to access your photos
        </Text>

        {state.status === 'error' && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{state.error}</Text>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Available Providers</Text>

          {/* Google Drive */}
          <View style={styles.providerCard}>
            <View style={styles.providerHeader}>
              <Text style={styles.providerName}>Google Drive</Text>
              {googleAccount && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Connected</Text>
                </View>
              )}
            </View>

            {googleAccount ? (
              <View style={styles.providerDetails}>
                <Text style={styles.detailText}>
                  ID: {googleAccount.provider_account_id.substring(0, 12)}...
                </Text>
                <Text style={styles.detailText}>
                  Connected: {new Date(googleAccount.created_at).toLocaleDateString()}
                </Text>
                <Pressable
                  style={styles.disconnectButton}
                  onPress={() => handleDisconnect(googleAccount.id)}
                  disabled={disconnectingId === googleAccount.id}
                >
                  {disconnectingId === googleAccount.id ? (
                    <ActivityIndicator size="small" color="#dc2626" />
                  ) : (
                    <Text style={styles.disconnectButtonText}>Disconnect</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={[styles.button, isConnecting && isConnecting ? styles.buttonDisabled : null]}
                onPress={() => handleConnect('google_drive')}
                disabled={isConnecting}
              >
                {isConnecting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.buttonText}>Connect with Google</Text>
                )}
              </Pressable>
            )}
          </View>

          {/* iCloud */}
          <View style={styles.providerCard}>
            <View style={styles.providerHeader}>
              <Text style={styles.providerName}>iCloud</Text>
              {icloudAccount && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Connected</Text>
                </View>
              )}
            </View>

            {icloudAccount ? (
              <View style={styles.providerDetails}>
                <Text style={styles.detailText}>
                  ID: {icloudAccount.provider_account_id.substring(0, 12)}...
                </Text>
                <Text style={styles.detailText}>
                  Connected: {new Date(icloudAccount.created_at).toLocaleDateString()}
                </Text>
                <Pressable
                  style={styles.disconnectButton}
                  onPress={() => handleDisconnect(icloudAccount.id)}
                  disabled={disconnectingId === icloudAccount.id}
                >
                  {disconnectingId === icloudAccount.id ? (
                    <ActivityIndicator size="small" color="#dc2626" />
                  ) : (
                    <Text style={styles.disconnectButtonText}>Disconnect</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={[styles.button, styles.buttonSecondary, isConnecting ? styles.buttonDisabled : null]}
                onPress={() => handleConnect('icloud')}
                disabled={isConnecting}
              >
                {isConnecting ? (
                  <ActivityIndicator size="small" color="#0071e3" />
                ) : (
                  <Text style={[styles.buttonText, styles.buttonTextSecondary]}>
                    Connect with iCloud
                  </Text>
                )}
              </Pressable>
            )}
          </View>
        </View>

        {/* Info section */}
        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>Why connect storage?</Text>
          <Text style={styles.infoText}>
            • Your photos stay in your own Google Drive or iCloud account{'\n'}
            • We only access photos you choose to share{'\n'}
            • More secure and private than uploading to our servers
          </Text>
        </View>

        {isLoading && (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#1e293b" />
            <Text style={styles.loaderText}>Loading storage accounts...</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc'
  },
  container: {
    flex: 1,
    padding: 16,
    paddingTop: 40
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 8
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 24
  },
  errorBanner: {
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#dc2626',
    padding: 12,
    marginBottom: 20
  },
  errorText: {
    color: '#991b1b',
    fontSize: 14
  },
  section: {
    marginBottom: 32
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 12
  },
  providerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    marginBottom: 12
  },
  providerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  providerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b'
  },
  badge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12
  },
  badgeText: {
    color: '#166534',
    fontSize: 12,
    fontWeight: '600'
  },
  button: {
    backgroundColor: '#1e293b',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center'
  },
  buttonSecondary: {
    backgroundColor: '#0071e3',
    borderRadius: 8
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 15
  },
  buttonTextSecondary: {
    color: '#ffffff'
  },
  buttonDisabled: {
    opacity: 0.6
  },
  providerDetails: {
    marginBottom: 12
  },
  detailText: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 6
  },
  disconnectButton: {
    marginTop: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 6,
    backgroundColor: '#ffe4e6'
  },
  disconnectButtonText: {
    color: '#dc2626',
    fontWeight: '600',
    fontSize: 14
  },
  infoSection: {
    backgroundColor: '#f0f9ff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bae6fd',
    padding: 16,
    marginTop: 16
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0369a1',
    marginBottom: 10
  },
  infoText: {
    fontSize: 13,
    color: '#0c4a6e',
    lineHeight: 20
  },
  loader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)'
  },
  loaderText: {
    marginTop: 12,
    color: '#64748b',
    fontSize: 14
  }
});
