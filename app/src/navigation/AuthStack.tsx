import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { SplashScreen } from '../screens/SplashScreen';
import { WelcomeAuthScreen } from '../screens/WelcomeAuthScreen';
import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export const AuthStack: React.FC = () => {
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
    >
      <Stack.Screen
        name="Splash"
        component={SplashScreen}
        options={{ animation: 'fade' }}
      />
      <Stack.Screen
        name="WelcomeAuth"
        component={WelcomeAuthScreen}
      />
    </Stack.Navigator>
  );
};
