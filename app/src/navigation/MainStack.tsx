import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';

import { EditProfileScreen } from '../screens/EditProfileScreen';
import { HomeDashboardScreen } from '../screens/HomeDashboardScreen';
import { ProfileSettingsScreen } from '../screens/ProfileSettingsScreen';
import { RecoverContactsScreen } from '../screens/RecoverContactsScreen';
import { VendorDetailsScreen } from '../screens/VendorDetailsScreen';
import type { MainStackParamList } from './types';

const Stack = createNativeStackNavigator<MainStackParamList>();

export const MainStack: React.FC = () => {
  return (
    <Stack.Navigator
      initialRouteName="HomeDashboard"
      screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
    >
      <Stack.Screen name="HomeDashboard" component={HomeDashboardScreen} />
      <Stack.Screen name="VendorDetails" component={VendorDetailsScreen} />
      <Stack.Screen name="ProfileSettings" component={ProfileSettingsScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="RecoverContacts" component={RecoverContactsScreen} />
    </Stack.Navigator>
  );
};
