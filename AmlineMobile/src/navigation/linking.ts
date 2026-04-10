import type { LinkingOptions } from '@react-navigation/native'
import type { AppStackParamList } from './types'

/**
 * نمونه: amline://chat/abc123 — دعوت به گفتگو (نیاز به ورود کاربر برای تجربهٔ کامل)
 * https://amline.app/... برای universal links بعداً روی دامنه واقعی تنظیم شود.
 */
export const appLinking: LinkingOptions<AppStackParamList> = {
  prefixes: ['amline://', 'https://amline.app'],
  config: {
    screens: {
      MainTabs: {
        path: '',
        screens: {
          Home: '',
          Contracts: 'contracts',
          Market: 'market',
          Profile: 'profile',
        },
      },
      ContractWizard: 'contract/new',
      AgencyManagement: 'agency',
      Task: 'tasks',
      ChatInvite: {
        path: 'chat/:chatId',
        parse: {
          chatId: (id: string) => id,
        },
      },
    },
  },
}
