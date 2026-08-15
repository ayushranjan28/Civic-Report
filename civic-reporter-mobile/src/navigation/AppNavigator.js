import React, { useContext } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { AuthContext } from '../context/AuthContext';

import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import DashboardScreen from '../screens/DashboardScreen';
import CreateReportScreen from '../screens/CreateReportScreen';
import ReportDetailScreen from '../screens/ReportDetailScreen';

const Stack = createStackNavigator();

export default function AppNavigator() {
  const { userToken } = useContext(AuthContext);

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {userToken == null ? (
          // Auth flow
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
          </>
        ) : (
          // App flow
          <>
            <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'CivicFlow' }} />
            <Stack.Screen name="CreateReport" component={CreateReportScreen} options={{ title: 'New Report' }} />
            <Stack.Screen name="ReportDetail" component={ReportDetailScreen} options={{ title: 'Report Details' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
