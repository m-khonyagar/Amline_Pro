import { useState } from 'react'
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import MaterialIcons from 'react-native-vector-icons/MaterialIcons'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { useTaskStore } from '../store/taskStore'

export function TaskScreen() {
  const { tasks, addTask, toggle, remove } = useTaskStore()
  const [draft, setDraft] = useState('')

  return (
    <View style={styles.flex}>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="کار جدید..."
          placeholderTextColor="#9ca3af"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={() => {
            addTask(draft)
            setDraft('')
          }}
        />
        <Button
          title="افزودن"
          onPress={() => {
            addTask(draft)
            setDraft('')
          }}
          style={styles.addBtn}
        />
      </View>
      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>وظیفه‌ای ثبت نشده است.</Text>}
        renderItem={({ item }) => (
          <Card style={styles.row}>
            <Pressable style={styles.rowInner} onPress={() => toggle(item.id)}>
              <MaterialIcons
                name={item.done ? 'check-box' : 'check-box-outline-blank'}
                size={26}
                color={item.done ? '#0B6E4F' : '#9ca3af'}
              />
              <Text style={[styles.title, item.done && styles.done]}>{item.title}</Text>
            </Pressable>
            <Pressable onPress={() => remove(item.id)} hitSlop={8}>
              <MaterialIcons name="delete-outline" size={24} color="#dc2626" />
            </Pressable>
          </Card>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, paddingHorizontal: 16, paddingTop: 8 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 12 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    textAlign: 'right',
  },
  addBtn: { minHeight: 44, paddingHorizontal: 16 },
  list: { paddingBottom: 32 },
  empty: { textAlign: 'center', color: '#9ca3af', marginTop: 32 },
  row: {
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowInner: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 15, color: '#111', textAlign: 'right' },
  done: { textDecorationLine: 'line-through', color: '#9ca3af' },
})
