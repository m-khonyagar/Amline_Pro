import { useEffect } from 'react'
import { ActivityIndicator, I18nManager, StatusBar, StyleSheet, View } from 'react-native'
import SplashScreen from 'react-native-splash-screen'
import { setupPushNotifications } from './services/notifications'
import { NavigationContainer } from '@react-navigation/native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { useNetworkSync } from './hooks/useNetworkSync'
import { AuthNavigator } from './navigation/AuthNavigator'
import { AppNavigator } from './navigation/AppNavigator'
import { appLinking } from './navigation/linking'

I18nManager.allowRTL(true)
I18nManager.forceRTL(true)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1 },
  },
})

function SyncBootstrap() {
  useNetworkSync()
  return null
}

function AppNavigationRoot() {
  const { isLoading, isAuthenticated } = useAuth()

  if (isLoading) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator size="large" color="#0B6E4F" />
      </View>
    )
  }

  return (
    <NavigationContainer linking={isAuthenticated ? appLinking : undefined}>
      <SyncBootstrap />
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      {isAuthenticated ? <AppNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  )
}

export default function App() {
  useEffect(() => {
    SplashScreen.hide()
    setupPushNotifications()
  }, [])

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <AppNavigationRoot />
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
})
