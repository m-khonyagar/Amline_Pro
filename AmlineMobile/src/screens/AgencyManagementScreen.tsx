import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import type { AppStackParamList } from '../navigation/types'

export function AgencyManagementScreen() {
  const navigation = useNavigation<StackNavigationProp<AppStackParamList>>()

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.h1}>مدیریت آژانس</Text>
      <Text style={styles.sub}>
        نمای کلی سرنخ‌ها، آگهی و کمیسیون — نسخهٔ موبایل؛ اتصال کامل به API در فاز بعد.
      </Text>

      <View style={styles.kpis}>
        <Card style={styles.kpi}>
          <Text style={styles.kpiVal}>۱۲</Text>
          <Text style={styles.kpiLabel}>سرنخ فعال</Text>
        </Card>
        <Card style={styles.kpi}>
          <Text style={styles.kpiVal}>۵</Text>
          <Text style={styles.kpiLabel}>آگهی فعال</Text>
        </Card>
        <Card style={styles.kpi}>
          <Text style={styles.kpiVal}>۳</Text>
          <Text style={styles.kpiLabel}>بازدید امروز</Text>
        </Card>
      </View>

      <Card>
        <Text style={styles.sectionTitle}>اقدام سریع</Text>
        <Button
          title="مدیریت وظایف و پیگیری‌ها"
          variant="outline"
          onPress={() => navigation.navigate('Task')}
          style={styles.btn}
        />
      </Card>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  h1: { fontSize: 22, fontWeight: '800', textAlign: 'right', color: '#111' },
  sub: { marginTop: 8, fontSize: 14, color: '#6b7280', textAlign: 'right', lineHeight: 22 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 16 },
  kpi: { flex: 1, minWidth: '30%', alignItems: 'center', paddingVertical: 12 },
  kpiVal: { fontSize: 22, fontWeight: '800', color: '#0B6E4F' },
  kpiLabel: { marginTop: 4, fontSize: 12, color: '#6b7280', textAlign: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12, textAlign: 'right', color: '#111' },
  btn: { marginTop: 4 },
})
