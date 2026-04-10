import { createStackNavigator } from '@react-navigation/stack'
import { LoginScreen } from '../screens/LoginScreen'

const Stack = createStackNavigator()

export function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: true, headerTitle: 'املاین' }}>
      <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'ورود' }} />
    </Stack.Navigator>
  )
}
