import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Card } from '../components/Card'

const steps = [
  { step: 1, title: 'ثبت‌نام و احراز هویت', description: 'با شماره موبایل وارد شوید.', icon: '🔐' },
  { step: 2, title: 'ثبت اطلاعات ملک و طرفین', description: 'جزئیات ملک، مالک و مستاجر در ویزارد.', icon: '🏠' },
  { step: 3, title: 'امضای الکترونیک و رهگیری', description: 'قرارداد امن امضا می‌شود.', icon: '✍️' },
  { step: 4, title: 'پشتیبانی و مشاوره', description: 'مشاوران املاین در کنار شما.', icon: '🤝' },
]

export function HomeScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.heroTag}>پلتفرم رسمی قراردادهای اجاره</Text>
        <Text style={styles.heroTitle}>املاین؛ قرارداد اجاره شفاف، امن و قابل‌پیگیری</Text>
        <Text style={styles.heroDesc}>
          از ثبت نیاز تا امضای نهایی، فرآیند را در یک مسیر واحد مدیریت کنید.
        </Text>
      </View>

      <Text style={styles.sectionTitle}>چهار قدم تا قرارداد مطمئن</Text>
      {steps.map((s) => (
        <Card key={s.step} style={styles.card}>
          <View style={styles.stepRow}>
            <Text style={styles.icon}>{s.icon}</Text>
            <View style={styles.stepBody}>
              <Text style={styles.stepTitle}>
                {s.step}. {s.title}
              </Text>
              <Text style={styles.stepDesc}>{s.description}</Text>
            </View>
          </View>
        </Card>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32 },
  hero: {
    borderRadius: 20,
    padding: 20,
    backgroundColor: '#0B6E4F',
    marginBottom: 20,
  },
  heroTag: { color: 'rgba(255,255,255,0.85)', fontSize: 13, textAlign: 'right' },
  heroTitle: {
    marginTop: 8,
    color: '#fff',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'right',
    lineHeight: 32,
  },
  heroDesc: { marginTop: 10, color: 'rgba(255,255,255,0.92)', fontSize: 15, textAlign: 'right', lineHeight: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12, textAlign: 'right', color: '#111' },
  card: { marginBottom: 10 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  icon: { fontSize: 28 },
  stepBody: { flex: 1 },
  stepTitle: { fontSize: 16, fontWeight: '700', color: '#111', textAlign: 'right' },
  stepDesc: { marginTop: 4, fontSize: 14, color: '#6b7280', textAlign: 'right', lineHeight: 22 },
})
