import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'

function ModalPlayground() {
  const [open, setOpen] = useState(true)
  return (
    <div className="space-y-4 text-right">
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        باز کردن مودال
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="عنوان مودال" size="md">
        <p className="text-sm text-gray-600 dark:text-gray-300">محتوای نمونه داخل مودال.</p>
      </Modal>
    </div>
  )
}

const meta = {
  title: 'UI/Modal',
  component: ModalPlayground,
} satisfies Meta<typeof ModalPlayground>

export default meta
type Story = StoryObj<typeof meta>

export const Controlled: Story = {
  render: () => <ModalPlayground />,
}
