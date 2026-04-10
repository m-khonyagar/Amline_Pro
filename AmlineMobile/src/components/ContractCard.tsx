import { StyleSheet, Text, View } from 'react-native'
import type { ContractItem } from '../types/contract'
import { Button } from './Button'
import { Card } from './Card'

const statusLabels: Record<string, string> = {
  draft: 'پیش‌نویس',
  pending_signatures: 'در انتظار امضا',
  signed: 'امضا شده',
  active: 'فعال',
  terminated: 'فسخ شده',
  expired: 'منقضی',
}

function formatPrice(n: number) {
  return `${n.toLocaleString('fa-IR')} ریال`
}

type Props = {
  contract: ContractItem
  onDetails?: (c: ContractItem) => void
  onSign?: (c: ContractItem) => void
  signing?: boolean
}

export function ContractCard({ contract, onDetails, onSign, signing }: Props) {
  const label = statusLabels[contract.status] ?? contract.status
  const canSign = contract.status === 'draft' || contract.status === 'pending_signatures'

  return (
    <Card style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{contract.contract_number}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{label}</Text>
            </View>
          </View>
          <Text style={styles.addr}>{contract.property_address}</Text>
          <Text style={styles.meta}>
            اجاره: {formatPrice(contract.rent_amount)} — رهن: {formatPrice(contract.deposit_amount)}
          </Text>
        </View>
        <View style={styles.actions}>
          <Button title="جزئیات" variant="outline" onPress={() => onDetails?.(contract)} style={styles.btn} />
          {onSign && canSign && (
            <Button
              title="امضا"
              loading={signing}
              onPress={() => onSign(contract)}
              style={styles.btn}
            />
          )}
        </View>
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  row: { gap: 12 },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '700', color: '#111' },
  badge: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, color: '#065f46' },
  addr: { marginTop: 6, fontSize: 14, color: '#374151', textAlign: 'right' },
  meta: { marginTop: 4, fontSize: 12, color: '#6b7280', textAlign: 'right' },
  actions: { gap: 8, alignItems: 'stretch' },
  btn: { minHeight: 40 },
})
