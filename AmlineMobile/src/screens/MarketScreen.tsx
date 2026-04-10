import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Card } from '../components/Card'

const demo = [
  { id: '1', title: 'آپارتمان ۹۰ متری نوساز', price: '۱۲ میلیارد تومان', area: '۹۰ متر' },
  { id: '2', title: 'ویلا با حیاط', price: '۸ میلیارد تومان', area: '۲۲۰ متر' },
]

export function MarketScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.h1}>بازار املاک</Text>
      <Text style={styles.sub}>نمونهٔ نمایشی — اتصال به دادهٔ زنده در فاز بعد</Text>
      {demo.map((item) => (
        <Card key={item.id} style={styles.card}>
          <Text style={styles.title}>{item.title}</Text>
          <View style={styles.row}>
            <Text style={styles.price}>{item.price}</Text>
            <Text style={styles.area}>{item.area}</Text>
          </View>
        </Card>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  h1: { fontSize: 22, fontWeight: '800', textAlign: 'right', color: '#111' },
  sub: { marginTop: 6, fontSize: 14, color: '#6b7280', textAlign: 'right', marginBottom: 16 },
  card: { marginBottom: 12 },
  title: { fontSize: 16, fontWeight: '700', textAlign: 'right', color: '#111' },
  row: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  price: { fontSize: 15, color: '#0B6E4F', fontWeight: '700' },
  area: { fontSize: 13, color: '#6b7280' },
})
