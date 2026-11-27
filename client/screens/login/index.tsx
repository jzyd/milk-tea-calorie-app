import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Button, Input, Label, TextField } from '@/heroui';
import { useAuth } from '@/contexts/AuthContext';
import { useSafeRouter } from '@/hooks/useSafeRouter';


export default function LoginScreen() {
  const router = useSafeRouter();
  const { signInWithEmail } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const validate = (): string | null => {
    if (!email.trim()) return '请输入邮箱';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return '请输入正确的邮箱格式';
    if (!password) return '请输入密码';
    return null;
  };

  const handleLogin = async () => {
    setErrorMsg(null);
    const validationError = validate();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await signInWithEmail(email, password);
      if (error) {
        setErrorMsg(error);
        return;
      }
      router.replace('/');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <View className="flex-1 px-8">
        <View className="items-center pt-20 pb-10">
          <Image
            source={require('@/assets/images/icon.png')}
            style={{ width: 88, height: 88, borderRadius: 22 }}
            contentFit="cover"
          />
          <Text className="text-foreground text-2xl font-bold mt-5">奶茶热量计算</Text>
          <Text className="text-muted text-sm mt-2">记录每一杯奶茶的热量</Text>
        </View>

        <View className="gap-4">
          <TextField>
            <Label>邮箱</Label>
            <Input
              placeholder="请输入邮箱"
              value={email}
              onChangeText={(text: string) => {
                setEmail(text);
                if (errorMsg) setErrorMsg(null);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
          </TextField>

          <TextField>
            <Label>密码</Label>
            <View className="relative">
              <Input
                placeholder="请输入密码"
                value={password}
                onChangeText={(text: string) => {
                  setPassword(text);
                  if (errorMsg) setErrorMsg(null);
                }}
                secureTextEntry={!showPassword}
                autoComplete="current-password"
              />
              <Pressable
                className="absolute right-3 top-0 h-full justify-center px-1"
                onPress={() => setShowPassword((v) => !v)}
              >
                <Icon
                  name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                  size={20}
                  colorKey="muted"
                />
              </Pressable>
            </View>
          </TextField>

          {errorMsg ? (
            <Text className="text-danger text-sm">{errorMsg}</Text>
          ) : null}

          <Button
            variant="primary"
            onPress={handleLogin}
            isDisabled={submitting}
            className="mt-2"
          >
            {submitting ? <Button.Label>登录中…</Button.Label> : <Button.Label>登录</Button.Label>}
          </Button>

          <View className="flex-row justify-center items-center mt-2">
            <Text className="text-muted text-sm">还没有账号？</Text>
            <Pressable onPress={() => router.push('/register')} className="px-1 py-2">
              <Text className="text-accent text-sm font-semibold">立即注册</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Screen>
  );
}
