import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import DashboardScreen from './DashboardScreen';
import AllComplaintsScreen from './AllComplaintsScreen';
import AssignScreen from './AssignScreen';
import DepartmentsScreen from './DepartmentsScreen';
import ReportsScreen from './ReportsScreen';
import ComplaintDetailAdminScreen from './ComplaintDetailAdminScreen';
import SettingsScreen from './SettingsScreen';
import NotificationsScreen from '../NotificationsScreen';
import { COLORS } from '../../theme/theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function ComplaintsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="AllComplaints" component={AllComplaintsScreen} />
      <Stack.Screen name="ComplaintDetailAdmin" component={ComplaintDetailAdminScreen} />
    </Stack.Navigator>
  );
}

function AdminTabs() {
  const insets = useSafeAreaInsets();
  const tabBarPaddingBottom = insets.bottom > 0 ? insets.bottom + 6 : 8;

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.adminAccent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: '#0f1623',
          borderTopWidth: 1,
          borderTopColor: COLORS.border,
          height: 60 + insets.bottom,
          paddingBottom: tabBarPaddingBottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart-outline" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Complaints"
        component={ComplaintsStack}
        options={{
          title: 'Queue',
          tabBarIcon: ({ color, size }) => <Ionicons name="document-text-outline" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Assign"
        component={AssignScreen}
        options={{
          title: 'Route',
          tabBarIcon: ({ color, size }) => <Ionicons name="git-branch-outline" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Departments"
        component={DepartmentsScreen}
        options={{
          title: 'Depts',
          tabBarIcon: ({ color, size }) => <Ionicons name="business-outline" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{
          title: 'Reports',
          tabBarIcon: ({ color, size }) => <Ionicons name="bar-chart-outline" size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function AdminTabNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="AdminTabs" component={AdminTabs} />
      <Stack.Screen name="AdminNotifications" component={NotificationsScreen} />
      <Stack.Screen name="AdminSettings" component={SettingsScreen} />
    </Stack.Navigator>
  );
}
