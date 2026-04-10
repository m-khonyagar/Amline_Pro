import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@/components/ui/Button'

const meta = {
  title: 'UI/Button',
  component: Button,
  args: { type: 'button', children: 'دکمه' },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = { args: { variant: 'primary' } }
export const Secondary: Story = { args: { variant: 'secondary' } }
export const Outline: Story = { args: { variant: 'outline' } }
export const Loading: Story = { args: { variant: 'primary', loading: true } }
