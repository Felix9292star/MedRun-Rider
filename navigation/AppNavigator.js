import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { useRider } from '../context/AuthContext';
import LoginScreen          from '../screens/LoginScreen';
import RiderNameScreen      from '../screens/RiderNameScreen';
import DashboardScreen      from '../screens/DashboardScreen';
import ActiveDeliveryScreen from '../screens/ActiveDeliveryScreen';

const Stack = createStackNavigator();

export default function AppNavigator() {
  const { rider, fbUser, loading } = useRider();

  if (loading) return (
    <View style={{ flex:1, backgroundColor:'#0D1117', alignItems:'center', justifyContent:'center' }}>
      <ActivityIndicator color="#FF6B35" size="large" />
    </View>
  );

  // Firebase user exists but no name yet → name entry
  const needsName = fbUser && rider && !rider.firstName;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!fbUser ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : needsName ? (
          <Stack.Screen
            name="RiderName"
            component={RiderNameScreen}
            initialParams={{ phone: fbUser.phoneNumber, uid: fbUser.uid }}
          />
        ) : (
          <>
            <Stack.Screen name="Dashboard"      component={DashboardScreen}      />
            <Stack.Screen name="ActiveDelivery" component={ActiveDeliveryScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
