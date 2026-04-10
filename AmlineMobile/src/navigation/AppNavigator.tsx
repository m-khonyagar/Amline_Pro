import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { createStackNavigator } from '@react-navigation/stack'
import MaterialIcons from 'react-native-vector-icons/MaterialIcons'
import { HomeScreen } from '../screens/HomeScreen'
import { ContractsScreen } from '../screens/ContractsScreen'
import { MarketScreen } from '../screens/MarketScreen'
import { ProfileScreen } from '../screens/ProfileScreen'
import { ContractWizardScreen } from '../screens/ContractWizardScreen'
import { AgencyManagementScreen } from '../screens/AgencyManagementScreen'
import { TaskScreen } from '../screens/TaskScreen'
import { ChatInviteScreen } from '../screens/ChatInviteScreen'
import type { AppStackParamList, TabParamList } from './types'

const Tab = createBottomTabNavigator<TabParamList>()
const Stack = createStackNavigator<AppStackParamList>()

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: true,
        headerTitleAlign: 'center',
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: '#0B6E4F',
        tabBarInactiveTintColor: '#9ca3af',
        tabBarIcon: ({ color, size }) => {
          const icon =
            route.name === 'Home'
              ? 'home'
              : route.name === 'Contracts'
                ? 'description'
                : route.name === 'Market'
                  ? 'store'
                  : 'person'
          return <MaterialIcons name={icon} size={size} color={color} />
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'خانه', tabBarLabel: 'خانه' }} />
      <Tab.Screen
        name="Contracts"
        component={ContractsScreen}
        options={{ title: 'قراردادها', tabBarLabel: 'قراردادها' }}
      />
      <Tab.Screen name="Market" component={MarketScreen} options={{ title: 'بازار', tabBarLabel: 'بازار' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'پروفایل', tabBarLabel: 'پروفایل' }} />
    </Tab.Navigator>
  )
}

export function AppNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen
        name="ContractWizard"
        component={ContractWizardScreen}
        options={{ title: 'قرارداد جدید', headerBackTitle: 'بازگشت' }}
      />
      <Stack.Screen
        name="AgencyManagement"
        component={AgencyManagementScreen}
        options={{ title: 'مدیریت آژانس', headerBackTitle: 'بازگشت' }}
      />
      <Stack.Screen name="Task" component={TaskScreen} options={{ title: 'وظایف', headerBackTitle: 'بازگشت' }} />
      <Stack.Screen
        name="ChatInvite"
        component={ChatInviteScreen}
        options={{ title: 'گفتگو', headerBackTitle: 'بازگشت' }}
      />
    </Stack.Navigator>
  )
}
