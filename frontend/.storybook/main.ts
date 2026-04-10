import path from 'node:path'
import type { StorybookConfig } from '@storybook/react-vite'

const config: StorybookConfig = {
  stories: ['../storybook/**/*.mdx', '../storybook/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: ['@storybook/addon-essentials', '@storybook/addon-a11y'],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  async viteFinal(config) {
    const { mergeConfig } = await import('vite')
    return mergeConfig(config, {
      resolve: {
        alias: [
          {
            find: '@/hooks/useAuth',
            replacement: path.resolve(__dirname, './mocks/useAuth.ts'),
          },
          { find: '@', replacement: path.resolve(__dirname, '../src') },
        ],
      },
    })
  },
}

export default config
