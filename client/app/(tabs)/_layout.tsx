import { Tabs, Redirect } from 'expo-router';
import { View, Text, ActivityIndicator } from 'react-native';
import { Icon } from '@/components/Icon';
import { useAuth } from '@/contexts/AuthContext';

export default function TabsLayout() {
  const { isAuthenticated, isLoading } = useAuth();

  // 登录态恢复中：显示加载页，避免误跳转
  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="large" />
        <Text className="text-muted text-sm mt-3">正在加载…</Text>
      </View>
    );
  }

  // 未登录：跳转到登录页
  if (!isAuthenticated) {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: 'var(--color-accent)',
        tabBarInactiveTintColor: 'var(--color-muted)',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '选择奶茶',
          tabBarIcon: ({ color, size }) => (
            <Icon name="cafe-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="summary"
        options={{
          title: '热量汇总',
          tabBarIcon: ({ color, size }) => (
            <Icon name="calendar-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: '个人主页',
          tabBarIcon: ({ color, size }) => (
            <Icon name="person-circle-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
