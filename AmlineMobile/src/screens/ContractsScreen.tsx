import React, { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { useContractsList } from '../hooks/useContracts'
import { useAuth } from '../hooks/useAuth'
import { ContractCard } from '../components/ContractCard'
import { Button } from '../components/Button'
import type { ContractItem } from '../types/contract'
import api from '../services/api'

export function ContractsScreen() {
  const navigation = useNavigation()
  const { isAuthenticated } = useAuth()
  const queryClient = useQueryClient()
  const { data, isLoading, refetch, isRefetching } = useContractsList()
  const [signingId, setSigningId] = useState<string | null>(null)

  const goWizard = () => {
    const parent = navigation.getParent()
    if (parent) {
      parent.navigate('ContractWizard' as never)
    }
  }

  const onSign = useCallback(
    async (c: ContractItem) => {
      try {
        setSigningId(c.id)
        await api.post(`/contracts/${c.id}/sign`, { confirm: true })
        await queryClient.invalidateQueries({ queryKey: ['contracts'] })
        Alert.alert('موفق', 'امضا ثبت شد')
      } catch (e) {
        const msg = axios.isAxiosError(e)
          ? String((e.response?.data as { detail?: string })?.detail ?? 'خطا')
          : 'خطا در امضا'
        Alert.alert('خطا', msg)
      } finally {
        setSigningId(null)
      }
    },
    [queryClient]
  )

  const items = data?.items ?? []

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <Text style={styles.h1}>قراردادها</Text>
        <Button title="+ قرارداد جدید" onPress={goWizard} style={styles.newBtn} />
      </View>
      {!isAuthenticated ? (
        <Text style={styles.hint}>برای مشاهدهٔ لیست واقعی وارد شوید.</Text>
      ) : null}
      {isAuthenticated && isLoading ? (
        <ActivityIndicator style={styles.loader} color="#0B6E4F" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
          }
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {isAuthenticated ? 'قراردادی ثبت نشده است.' : '—'}
            </Text>
          }
          renderItem={({ item }) => (
            <ContractCard
              contract={item}
              onDetails={() => Alert.alert(item.contract_number, item.property_address)}
              onSign={isAuthenticated ? onSign : undefined}
              signing={signingId === item.id}
            />
          )}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  h1: { fontSize: 22, fontWeight: '800', color: '#111' },
  newBtn: { minHeight: 40, paddingHorizontal: 12 },
  hint: { textAlign: 'right', color: '#6b7280', marginBottom: 8 },
  loader: { marginTop: 40 },
  list: { paddingBottom: 24 },
  empty: { textAlign: 'center', color: '#9ca3af', marginTop: 40 },
})
