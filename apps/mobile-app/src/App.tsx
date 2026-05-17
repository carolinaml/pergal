import React from 'react';
import { Text, View } from 'react-native';

export default function App() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text style={{ fontSize: 22, fontWeight: '600' }}>AI Virtual Album</Text>
      <Text style={{ marginTop: 8, textAlign: 'center' }}>
        Base scaffold ready for Auth, Albums, Tags, and AI agents.
      </Text>
    </View>
  );
}
