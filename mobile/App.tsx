import './src/i18n';
import React, { useState } from 'react';
import { SafeAreaView, View, Button } from 'react-native';
import CaptureScreen from './src/screens/CaptureScreen';
import InboxScreen from './src/screens/InboxScreen';

export default function App() {
  const [tab, setTab] = useState<'capture' | 'inbox'>('capture');

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {tab === 'capture' ? <CaptureScreen /> : <InboxScreen />}
      </View>
      <View style={{ flexDirection: 'row' }}>
        <Button title="Capture" onPress={() => setTab('capture')} />
        <Button title="Inbox" onPress={() => setTab('inbox')} />
      </View>
    </SafeAreaView>
  );
}
