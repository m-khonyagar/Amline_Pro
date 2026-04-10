import type { Meta, StoryObj } from '@storybook/react'
import { ContractWizard } from '@/components/contract/ContractWizard'

const meta = {
  title: 'Contract/Wizard',
  component: ContractWizard,
} satisfies Meta<typeof ContractWizard>

export default meta
type Story = StoryObj<typeof meta>

export const FullWizard: Story = {}
