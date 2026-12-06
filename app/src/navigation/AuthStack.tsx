import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { ConsentPermissionScreen } from '../screens/ConsentPermissionScreen';
import { SplashScreen } from '../screens/SplashScreen';
import { WelcomeAuthScreen } from '../screens/WelcomeAuthScreen';
import { useAuthStore } from '../store/useAuthStore';
import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export const AuthStack: React.FC = () => {
  const hasAcceptedConsent = useAuthStore((state) => state.hasAcceptedConsent);

  return (
    <Stack.Navigator
      initialRouteName={hasAcceptedConsent ? 'WelcomeAuth' : 'Splash'}
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
    >
      <Stack.Screen
        name="Splash"
        component={SplashScreen}
        options={{ animation: 'fade' }}
      />
      <Stack.Screen
        name="ConsentPermission"
        component={ConsentPermissionScreen}
      />
      <Stack.Screen
        name="WelcomeAuth"
        component={WelcomeAuthScreen}
      />
    </Stack.Navigator>
  );
};
