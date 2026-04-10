import type { Meta, StoryObj } from '@storybook/react'
import { Card, CardTitle } from '@/components/ui/Card'

const meta = {
  title: 'UI/Card',
  component: Card,
  render: (args) => (
    <Card {...args}>
      <CardTitle>عنوان کارت</CardTitle>
      <p className="mt-2 text-right text-sm text-gray-600 dark:text-gray-300">متن توضیحات نمونه.</p>
    </Card>
  ),
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NoPadding: Story = { args: { padding: false } }
