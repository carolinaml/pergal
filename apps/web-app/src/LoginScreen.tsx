import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { signInWithGoogle } from './useAuth';

export function LoginScreen() {
  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.kicker}>AI Virtual Album</Text>
        <Text style={styles.title}>Sign in to your gallery</Text>
        <Text style={styles.copy}>
          Your albums stay private. Sign in to view or share them.
        </Text>

        <View style={styles.actions}>
          <Pressable style={styles.button} onPress={signInWithGoogle}>
            <Text style={styles.buttonText}>Continue with Google</Text>
          </Pressable>
        </View>

        <Text style={styles.hint}>
          Powered by Google Drive. A Supabase project must be configured in .env.local for sign-in to work.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 40,
    maxWidth: 420,
    width: '100%',
    alignItems: 'center'
  },
  kicker: {
    fontSize: 11,
    letterSpacing: 1.2,
    color: '#94a3b8',
    textTransform: 'uppercase',
    marginBottom: 12
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 10,
    textAlign: 'center'
  },
  copy: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 32
  },
  actions: {
    width: '100%',
    gap: 12,
    marginBottom: 24
  },
  button: {
    backgroundColor: '#1e293b',
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center'
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '500',
    fontSize: 14
  },
  hint: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center'
  }
});
