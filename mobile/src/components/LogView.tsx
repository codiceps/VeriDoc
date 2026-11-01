import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

export type LogEntry = {
  id: number;
  time: string;
  text: string;
};

type Props = {
  entries: LogEntry[];
};

export function LogView({ entries }: Props) {
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [entries.length]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Log ({entries.length})</Text>
      <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.content}>
        {entries.length === 0 ? (
          <Text style={styles.empty}>Belum ada log.</Text>
        ) : (
          entries.map((entry) => (
            <Text key={entry.id} style={styles.line}>
              <Text style={styles.time}>{entry.time} </Text>
              {entry.text}
            </Text>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 160, marginTop: 12 },
  title: { fontSize: 13, fontWeight: '700', marginBottom: 6, color: '#0f172a' },
  scroll: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  content: { paddingVertical: 8 },
  empty: { color: '#94a3b8', fontFamily: 'monospace', fontSize: 11 },
  line: { color: '#e2e8f0', fontFamily: 'monospace', fontSize: 11, marginBottom: 3 },
  time: { color: '#64748b' },
});
