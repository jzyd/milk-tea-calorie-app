import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Button, Input, Label, TextField } from '@/heroui';
import { useAuth } from '@/contexts/AuthContext';
import { useSafeRouter } from '@/hooks/useSafeRouter';


export default function RegisterScreen() {
  const router = useSafeRouter();
  const { signUpWithEmail } = useAuth();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const validate = (): string | null => {
    if (!email.trim()) return '请输入邮箱';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return '请输入正确的邮箱格式';
    if (!password) return '请输入密码';
    if (password.length < 6) return '密码至少 6 位';
    if (password !== confirmPassword) return '两次输入的密码不一致';
    return null;
  };

  const handleRegister = async () => {
    setErrorMsg(null);
    const validationError = validate();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await signUpWithEmail(email, password, username);
      if (error) {
        setErrorMsg(error);
        return;
      }
      // 注册成功（邮箱已自动确认），直接进入首页
      router.replace('/');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <View className="flex-1 px-8">
        <View className="items-center pt-16 pb-8">
          <Image
            source={require('@/assets/images/icon.png')}
            style={{ width: 72, height: 72, borderRadius: 18 }}
            contentFit="cover"
          />
          <Text className="text-foreground text-2xl font-bold mt-4">创建账号</Text>
          <Text className="text-muted text-sm mt-2">注册后开始记录奶茶热量</Text>
        </View>

        <View className="gap-4">
          <TextField>
            <Label>昵称（选填）</Label>
            <Input
              placeholder="给自己取个昵称吧"
              value={username}
              onChangeText={(text: string) => {
                setUsername(text);
                if (errorMsg) setErrorMsg(null);
              }}
              autoCapitalize="none"
              maxLength={20}
            />
          </TextField>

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
                placeholder="至少 6 位"
                value={password}
                onChangeText={(text: string) => {
                  setPassword(text);
                  if (errorMsg) setErrorMsg(null);
                }}
                secureTextEntry={!showPassword}
                autoComplete="new-password"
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

          <TextField>
            <Label>确认密码</Label>
            <Input
              placeholder="请再次输入密码"
              value={confirmPassword}
              onChangeText={(text: string) => {
                setConfirmPassword(text);
                if (errorMsg) setErrorMsg(null);
              }}
              secureTextEntry={!showPassword}
              autoComplete="new-password"
            />
          </TextField>

          {errorMsg ? (
            <Text className="text-danger text-sm">{errorMsg}</Text>
          ) : null}

          <Button
            variant="primary"
            onPress={handleRegister}
            isDisabled={submitting}
            className="mt-2"
          >
            {submitting ? <Button.Label>注册中…</Button.Label> : <Button.Label>注册</Button.Label>}
          </Button>

          <View className="flex-row justify-center items-center mt-2">
            <Text className="text-muted text-sm">已有账号？</Text>
            <Pressable onPress={() => router.back()} className="px-1 py-2">
              <Text className="text-accent text-sm font-semibold">去登录</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Screen>
  );
}
