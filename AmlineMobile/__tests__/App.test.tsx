/**
 * @format
 */

import React from 'react'
import ReactTestRenderer from 'react-test-renderer'

jest.mock('@react-navigation/native', () => {
  const React = require('react')
  return {
    NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
    useNavigation: () => ({ navigate: jest.fn(), getParent: () => ({ navigate: jest.fn() }) }),
  }
})

jest.mock('react-native-gesture-handler', () => {
  const React = require('react')
  const { View } = require('react-native')
  return { GestureHandlerRootView: View }
})

jest.mock('../src/hooks/useAuth', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    isLoading: false,
    isAuthenticated: false,
    user: null,
    sendOTP: jest.fn(),
    verifyOTP: jest.fn(),
    logout: jest.fn(),
    reloadUser: jest.fn(),
  }),
}))

jest.mock('../src/navigation/AuthNavigator', () => ({
  AuthNavigator: () => null,
}))
jest.mock('../src/navigation/AppNavigator', () => ({
  AppNavigator: () => null,
}))

jest.mock('../src/hooks/useNetworkSync', () => ({
  useNetworkSync: jest.fn(),
}))

import App from '../src/App'

test('renders without throwing', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />)
  })
})
