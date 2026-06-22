import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, RefreshControl, StyleSheet, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fetchInbox, Item } from '../api/client';

const TEMP_FAMILY_ID = 'replace-with-real-family-id';

export default function InboxScreen() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Item[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await fetchInbox(TEMP_FAMILY_ID);
      setItems(data);
    } catch (err) {
      Alert.alert('Error', String(err));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('inbox.title')}</Text>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        ListEmptyComponent={<Text>{t('inbox.empty')}</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text>{item.title ?? item.rawInput}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  title: { fontSize: 20, fontWeight: 'bold', marginBottom: 12 },
  row: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eee' },
});
