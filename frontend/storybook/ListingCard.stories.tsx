import type { Meta, StoryObj } from '@storybook/react'
import { ListingCard } from '@/components/market/ListingCard'

const meta = {
  title: 'Market/ListingCard',
  component: ListingCard,
  args: {
    id: 'l1',
    title: 'آپارتمان ۹۰ متری نوساز در منطقه نمونه',
    price: 12_000_000_000,
    area: 90,
    tag: 'ویترین',
  },
} satisfies Meta<typeof ListingCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithoutImage: Story = {
  args: {
    imageUrl: undefined,
    tag: undefined,
  },
}
