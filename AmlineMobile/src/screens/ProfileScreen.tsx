import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import MaterialIcons from 'react-native-vector-icons/MaterialIcons'
import { useAuth } from '../hooks/useAuth'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { useSyncQueueStore } from '../store/syncQueueStore'
import type { AppStackParamList } from '../navigation/types'

const APP_VERSION = '0.0.1'

export function ProfileScreen() {
  const navigation = useNavigation<StackNavigationProp<AppStackParamList>>()
  const { user, logout } = useAuth()
  const queueLen = useSyncQueueStore((s) => s.queue.length)

  const onLogout = () => {
    Alert.alert('خروج', 'از حساب خارج می‌شوید؟', [
      { text: 'انصراف', style: 'cancel' },
      { text: 'خروج', style: 'destructive', onPress: () => void logout() },
    ])
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.h1}>حساب و تنظیمات</Text>

      <Card>
        <Text style={styles.section}>اطلاعات کاربر</Text>
        <Row label="نام" value={user?.full_name ?? '—'} />
        <Row label="موبایل" value={user?.mobile ?? '—'} />
        <Row label="نقش" value={user?.role ?? '—'} />
        <Row label="امتیاز اعتماد" value={String(user?.trust_score ?? '—')} />
      </Card>

      <Card style={styles.cardGap}>
        <Text style={styles.section}>مدیریت و آفلاین</Text>
        <MenuRow
          icon="business"
          title="مدیریت آژانس"
          subtitle="سرنخ، آگهی، کمیسیون"
          onPress={() => navigation.navigate('AgencyManagement')}
        />
        <MenuRow
          icon="assignment"
          title="وظایف و پیگیری"
          subtitle="لیست محلی با ذخیرهٔ دستگاه"
          onPress={() => navigation.navigate('Task')}
        />
        <View style={styles.queueBanner}>
          <MaterialIcons name="cloud-queue" size={20} color="#0B6E4F" />
          <Text style={styles.queueText}>
            درخواست‌های در صف همگام‌سازی: {queueLen}
          </Text>
        </View>
      </Card>

      <Text style={styles.version}>نسخهٔ اپ: {APP_VERSION}</Text>

      <Button title="خروج از حساب" variant="outline" onPress={onLogout} style={styles.btn} />
    </ScrollView>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  )
}

function MenuRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: string
  title: string
  subtitle: string
  onPress: () => void
}) {
  return (
    <Pressable style={styles.menuRow} onPress={onPress}>
      <MaterialIcons name={icon} size={24} color="#0B6E4F" />
      <View style={styles.menuText}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSub}>{subtitle}</Text>
      </View>
      <MaterialIcons name="chevron-left" size={24} color="#9ca3af" />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  h1: { fontSize: 22, fontWeight: '800', textAlign: 'right', marginBottom: 16, color: '#111' },
  section: { fontSize: 13, fontWeight: '700', color: '#6b7280', marginBottom: 10, textAlign: 'right' },
  cardGap: { marginTop: 12 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  label: { fontSize: 14, color: '#6b7280' },
  value: { fontSize: 15, fontWeight: '600', color: '#111' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f3f4f6',
  },
  menuText: { flex: 1 },
  menuTitle: { fontSize: 16, fontWeight: '600', color: '#111', textAlign: 'right' },
  menuSub: { fontSize: 12, color: '#9ca3af', textAlign: 'right', marginTop: 2 },
  queueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#ecfdf5',
  },
  queueText: { flex: 1, fontSize: 13, color: '#065f46', textAlign: 'right' },
  version: { marginTop: 16, fontSize: 12, color: '#9ca3af', textAlign: 'center' },
  btn: { marginTop: 24 },
})
