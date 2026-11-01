import { StyleSheet, Text, View } from 'react-native';

type Props = {
  title: string;
  description?: string;
};

/** Placeholder sementara untuk tab yang kontennya dikerjakan pada sprint berikutnya. */
export function PlaceholderScreen({ title, description = 'Segera hadir' }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#f8fafc' },
  title: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  description: { marginTop: 6, fontSize: 13, color: '#64748b' },
});
