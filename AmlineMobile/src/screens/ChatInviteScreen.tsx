import { StyleSheet, Text, View } from 'react-native'
import type { StackScreenProps } from '@react-navigation/stack'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import type { AppStackParamList } from '../navigation/types'

type Props = StackScreenProps<AppStackParamList, 'ChatInvite'>

export function ChatInviteScreen({ route, navigation }: Props) {
  const { chatId } = route.params

  return (
    <View style={styles.container}>
      <Card>
        <Text style={styles.h1}>دعوت به گفتگو</Text>
        <Text style={styles.sub}>شناسه گفتگو از لینک:</Text>
        <Text style={styles.code} selectable>
          {chatId}
        </Text>
        <Text style={styles.note}>
          اتصال واقعی به سرویس چت وقتی بک‌اند آماده باشد به این صفحه وصل می‌شود.
        </Text>
        <Button title="بازگشت" variant="outline" onPress={() => navigation.goBack()} />
      </Card>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, paddingTop: 24 },
  h1: { fontSize: 20, fontWeight: '800', textAlign: 'right', color: '#111' },
  sub: { marginTop: 12, fontSize: 14, color: '#6b7280', textAlign: 'right' },
  code: {
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#f3f4f6',
    fontSize: 14,
    textAlign: 'left',
    writingDirection: 'ltr',
    color: '#111',
  },
  note: { marginTop: 16, fontSize: 13, color: '#6b7280', textAlign: 'right', lineHeight: 20 },
})
