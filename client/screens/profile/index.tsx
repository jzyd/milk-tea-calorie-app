import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, Image } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import dayjs from 'dayjs';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Screen } from '@/components/Screen';
import { Button, Dialog, Input, Label, TextField, BottomSheet } from '@/heroui';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme, type ThemeMode } from '@/contexts/ThemeContext';
import { AVATAR_EMOJIS } from '@/lib/types';


const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; hint: string; icon: IconName }> = [
  { value: 'system', label: '跟随系统', hint: '自动适配系统深浅色', icon: 'phone-portrait-outline' },
  { value: 'light', label: '浅色模式', hint: '明亮的界面配色', icon: 'sunny-outline' },
  { value: 'dark', label: '深色模式', hint: '夜间友好的深色界面', icon: 'moon-outline' },
];

const MEMBERSHIP_PLANS = [
  { id: 'monthly', name: '月卡', price: 18, days: 30, tagline: '轻度记录者' },
  { id: 'quarterly', name: '季卡', price: 45, days: 90, tagline: '热门之选' },
  { id: 'yearly', name: '年卡', price: 128, days: 365, tagline: '最划算' },
];

function renderAvatarSource(avatarUrl: string | null): { kind: 'emoji'; emoji: string } | { kind: 'image'; uri: string } {
  if (!avatarUrl) {
    return { kind: 'emoji', emoji: '🧋' };
  }
  if (avatarUrl.startsWith('data:') || avatarUrl.startsWith('http')) {
    return { kind: 'image', uri: avatarUrl };
  }
  return { kind: 'emoji', emoji: avatarUrl };
}

export default function ProfileScreen() {
  const { user, profile, signOut, updateProfile } = useAuth();
  const { theme, setTheme } = useTheme();

  const [usernameDraft, setUsernameDraft] = useState('');
  const [savingUsername, setSavingUsername] = useState(false);

  const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);
  const [pickingAvatar, setPickingAvatar] = useState(false);

  const [planSheetOpen, setPlanSheetOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('quarterly');
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);

  const [editError, setEditError] = useState<string | null>(null);

  const isMemberActive = useMemo(() => {
    if (!profile?.is_member) return false;
    if (!profile.membership_expires_at) return true;
    return dayjs(profile.membership_expires_at).isAfter(dayjs());
  }, [profile]);

  const selectedPlan = MEMBERSHIP_PLANS.find((p) => p.id === selectedPlanId) ?? MEMBERSHIP_PLANS[1];

  const avatar = renderAvatarSource(profile?.avatar_url ?? null);

  const handlePickFromLibrary = async () => {
    setPickingAvatar(true);
    setEditError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setEditError('需要相册权限才能选择头像');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
      });
      if (result.canceled || result.assets.length === 0) {
        return;
      }
      const sourceUri = result.assets[0].uri;
      const manipResult = await manipulateAsync(
        sourceUri,
        [{ resize: { width: 256, height: 256 } }],
        { compress: 0.6, format: SaveFormat.JPEG, base64: true }
      );
      if (!manipResult.base64) {
        setEditError('图片处理失败，请重试');
        return;
      }
      const { error } = await updateProfile({
        avatar_url: `data:image/jpeg;base64,${manipResult.base64}`,
      });
      if (error) {
        setEditError(error);
      } else {
        setAvatarSheetOpen(false);
      }
    } catch (err) {
      console.error('pickAvatar failed:', err);
      setEditError('选择头像失败，请重试');
    } finally {
      setPickingAvatar(false);
    }
  };

  const handleSetEmojiAvatar = async (emoji: string) => {
    setEditError(null);
    const { error } = await updateProfile({ avatar_url: emoji });
    if (error) {
      setEditError(error);
    } else {
      setAvatarSheetOpen(false);
    }
  };

  const openUsernameDialog = () => {
    setUsernameDraft(profile?.username ?? '');
    setEditError(null);
  };

  const handleSaveUsername = async () => {
    const next = usernameDraft.trim();
    if (!next) {
      setEditError('昵称不能为空');
      return;
    }
    setSavingUsername(true);
    try {
      const { error } = await updateProfile({ username: next });
      if (error) {
        setEditError(error);
      }
    } finally {
      setSavingUsername(false);
    }
  };

  const openPlanSheet = () => {
    setPlanSheetOpen(true);
    setPayError(null);
  };

  const openPayDialog = () => {
    setPayDialogOpen(true);
    setPayError(null);
  };

  const handlePay = async () => {
    setPaying(true);
    setPayError(null);
    try {
      const base = profile?.membership_expires_at && dayjs(profile.membership_expires_at).isAfter(dayjs())
        ? dayjs(profile.membership_expires_at)
        : dayjs();
      const expiresAt = base.add(selectedPlan.days, 'day').toISOString();
      const { error } = await updateProfile({
        is_member: true,
        membership_expires_at: expiresAt,
      });
      if (error) {
        setPayError(error);
        return;
      }
      setPayDialogOpen(false);
      setPlanSheetOpen(false);
    } catch (err) {
      console.error('handlePay failed:', err);
      setPayError('支付失败，请重试');
    } finally {
      setPaying(false);
    }
  };

  const handleSignOut = async () => {
    setSignOutDialogOpen(false);
    await signOut();
  };

  return (
    <Screen safeAreaEdges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="px-4 pt-1">
          <Text className="text-foreground text-2xl font-bold">个人主页</Text>
        </View>

        {/* 头像与昵称 */}
        <View className="mx-4 mt-4 rounded-2xl border border-border bg-card p-5">
          <View className="flex-row items-center gap-4">
            <Pressable className="relative" onPress={() => setAvatarSheetOpen(true)}>
              <View className="w-16 h-16 rounded-full bg-accent-soft items-center justify-center overflow-hidden">
                {avatar.kind === 'image' ? (
                  <Image source={{ uri: avatar.uri }} style={{ width: 64, height: 64 }} />
                ) : (
                  <Text className="text-3xl">{avatar.emoji}</Text>
                )}
              </View>
              <View className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-accent items-center justify-center border-2 border-card">
                <Icon name="camera-outline" size={12} colorKey="primary-foreground" />
              </View>
            </Pressable>
            <View className="flex-1">
              <View className="flex-row items-center gap-2">
                <Text className="text-foreground text-lg font-bold" numberOfLines={1}>
                  {profile?.username ?? '奶茶人'}
                </Text>
                {isMemberActive ? (
                  <View className="rounded-full bg-accent px-2 py-0.5">
                    <Text className="text-primary-foreground text-[10px] font-bold">VIP</Text>
                  </View>
                ) : null}
              </View>
              <Text className="text-muted text-xs mt-1" numberOfLines={1}>
                {user?.email ?? ''}
              </Text>
            </View>
            <Pressable
              className="p-2"
              onPress={() => {
                openUsernameDialog();
                setAvatarSheetOpen(false);
              }}
            >
              <Icon name="create-outline" size={20} colorKey="muted" />
            </Pressable>
          </View>
          {isMemberActive ? (
            <Text className="text-muted text-xs mt-3">
              会员有效期至 {dayjs(profile?.membership_expires_at).format('YYYY-MM-DD')}
            </Text>
          ) : null}
        </View>

        {/* 会员 */}
        <View className="mx-4 mt-4">
          {isMemberActive ? (
            <View className="rounded-2xl bg-accent-soft p-5">
              <View className="flex-row items-center gap-2">
                <Icon name="diamond-outline" size={20} colorKey="accent" />
                <Text className="text-accent text-base font-bold">会员生效中</Text>
              </View>
              <Text className="text-muted text-sm mt-2">
                感谢支持！你的会员将于 {dayjs(profile?.membership_expires_at).format('YYYY年M月D日')} 到期，续费可在到期时间上顺延。
              </Text>
              <Button variant="outline" className="mt-4 self-start" onPress={openPlanSheet}>
                <Button.Label>续费会员</Button.Label>
              </Button>
            </View>
          ) : (
            <View className="rounded-2xl bg-accent-soft p-5">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Icon name="diamond-outline" size={20} colorKey="accent" />
                  <Text className="text-accent text-base font-bold">开通会员</Text>
                </View>
              </View>
              <Text className="text-muted text-sm mt-2">
                专属会员标识、高级热量统计与更多权益，即将逐步上线。
              </Text>
              <Button variant="primary" className="mt-4 self-start" onPress={openPlanSheet}>
                <Button.Label>查看会员套餐</Button.Label>
              </Button>
            </View>
          )}
        </View>

        {/* 主题设置 */}
        <View className="px-4 mt-5">
          <Text className="text-foreground text-base font-semibold">主题风格</Text>
          <View className="mt-3 rounded-2xl border border-border bg-card overflow-hidden">
            {THEME_OPTIONS.map((option, index) => {
              const active = theme === option.value;
              return (
                <Pressable
                  key={option.value}
                  className={`flex-row items-center px-4 py-4 ${index > 0 ? 'border-t border-border/60' : ''}`}
                  onPress={() => setTheme(option.value)}
                >
                  <Icon name={option.icon} size={20} colorKey="muted" />
                  <View className="flex-1 mx-3">
                    <Text className={`text-sm font-medium ${active ? 'text-accent' : 'text-foreground'}`}>
                      {option.label}
                    </Text>
                    <Text className="text-muted text-xs mt-0.5">{option.hint}</Text>
                  </View>
                  {active ? (
                    <Icon name="checkmark" size={20} colorKey="accent" />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 退出登录 */}
        <View className="px-4 mt-6">
          <Pressable
            className="flex-row items-center justify-center rounded-2xl border border-danger/40 py-4"
            onPress={() => setSignOutDialogOpen(true)}
          >
            <Icon name="log-out-outline" size={18} colorKey="danger" />
            <Text className="text-danger text-sm font-semibold ml-2">退出登录</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* 头像编辑 */}
      <BottomSheet isOpen={avatarSheetOpen} onOpenChange={setAvatarSheetOpen}>
        <BottomSheet.Portal>
          <BottomSheet.Overlay />
          <BottomSheet.Content>
            <BottomSheet.Title>设置头像</BottomSheet.Title>
            <View className="px-5 pb-2">
              <Text className="text-muted text-xs mb-3">选择一个喜欢的 emoji 头像</Text>
              <View className="flex-row flex-wrap gap-3">
                {AVATAR_EMOJIS.map((emoji) => (
                  <Pressable
                    key={emoji}
                    className="w-12 h-12 rounded-full bg-accent-soft items-center justify-center"
                    onPress={() => handleSetEmojiAvatar(emoji)}
                    disabled={pickingAvatar}
                  >
                    <Text className="text-2xl">{emoji}</Text>
                  </Pressable>
                ))}
              </View>

              <Button
                variant="outline"
                className="mt-5"
                onPress={handlePickFromLibrary}
                isDisabled={pickingAvatar}
              >
                <Button.Label>{pickingAvatar ? '处理中…' : '从相册选择照片'}</Button.Label>
              </Button>

              {editError && avatarSheetOpen ? (
                <Text className="text-danger text-sm mt-3">{editError}</Text>
              ) : null}
            </View>
          </BottomSheet.Content>
        </BottomSheet.Portal>
      </BottomSheet>

      {/* 编辑昵称 */}
      <Dialog isOpen={!!usernameDraft} onOpenChange={(open: boolean) => {
        if (!open) setUsernameDraft('');
      }}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>修改昵称</Dialog.Title>
            <TextField className="mt-3">
              <Label>昵称</Label>
              <Input
                value={usernameDraft}
                onChangeText={setUsernameDraft}
                maxLength={20}
                placeholder="输入新的昵称"
                autoFocus
              />
            </TextField>
            {editError && usernameDraft ? (
              <Text className="text-danger text-sm mt-2">{editError}</Text>
            ) : null}
            <View className="flex-row gap-3 mt-5">
              <Button variant="outline" className="flex-1" onPress={() => setUsernameDraft('')}>
                <Button.Label>取消</Button.Label>
              </Button>
              <Button
                variant="primary"
                className="flex-1"
                onPress={handleSaveUsername}
                isDisabled={savingUsername}
              >
                <Button.Label>{savingUsername ? '保存中…' : '保存'}</Button.Label>
              </Button>
            </View>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>

      {/* 会员套餐 */}
      <BottomSheet isOpen={planSheetOpen} onOpenChange={setPlanSheetOpen}>
        <BottomSheet.Portal>
          <BottomSheet.Overlay />
          <BottomSheet.Content>
            <BottomSheet.Title>选择会员套餐</BottomSheet.Title>
            <View className="px-5 pb-2">
              <View className="gap-3">
                {MEMBERSHIP_PLANS.map((plan) => {
                  const active = plan.id === selectedPlanId;
                  return (
                    <Pressable
                      key={plan.id}
                      className={`flex-row items-center rounded-2xl border px-4 py-4 ${
                        active ? 'border-accent bg-accent-soft' : 'border-border bg-card'
                      }`}
                      onPress={() => setSelectedPlanId(plan.id)}
                    >
                      <View className="flex-1">
                        <View className="flex-row items-center gap-2">
                          <Text className={`text-base font-bold ${active ? 'text-accent' : 'text-foreground'}`}>
                            {plan.name}
                          </Text>
                          <View className="rounded-full bg-muted px-2 py-0.5">
                            <Text className="text-muted-foreground text-[10px]">{plan.tagline}</Text>
                          </View>
                        </View>
                        <Text className="text-muted text-xs mt-1">{plan.days} 天会员权益</Text>
                      </View>
                      <Text className={`text-lg font-bold ${active ? 'text-accent' : 'text-foreground'}`}>
                        ¥{plan.price}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Button variant="primary" className="mt-5" onPress={openPayDialog}>
                <Button.Label>立即开通 · ¥{selectedPlan.price}</Button.Label>
              </Button>
            </View>
          </BottomSheet.Content>
        </BottomSheet.Portal>
      </BottomSheet>

      {/* 模拟支付确认 */}
      <Dialog
        isOpen={payDialogOpen}
        onOpenChange={(open: boolean) => {
          if (!open && !paying) setPayDialogOpen(false);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>确认支付</Dialog.Title>
            <Dialog.Description>
              {selectedPlan.name} · ¥{selectedPlan.price}。当前为演示环境，点击确认将模拟支付成功并立即开通会员。
            </Dialog.Description>
            {payError ? (
              <Text className="text-danger text-sm mt-2">{payError}</Text>
            ) : null}
            <View className="flex-row gap-3 mt-5">
              <Button
                variant="outline"
                className="flex-1"
                onPress={() => setPayDialogOpen(false)}
                isDisabled={paying}
              >
                <Button.Label>取消</Button.Label>
              </Button>
              <Button variant="primary" className="flex-1" onPress={handlePay} isDisabled={paying}>
                <Button.Label>{paying ? '支付中…' : '确认支付'}</Button.Label>
              </Button>
            </View>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>

      {/* 退出登录确认 */}
      <Dialog
        isOpen={signOutDialogOpen}
        onOpenChange={(open: boolean) => {
          if (!open) setSignOutDialogOpen(false);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>退出登录？</Dialog.Title>
            <Dialog.Description>退出后需要重新登录才能查看你的奶茶记录。</Dialog.Description>
            <View className="flex-row gap-3 mt-5">
              <Button variant="outline" className="flex-1" onPress={() => setSignOutDialogOpen(false)}>
                <Button.Label>取消</Button.Label>
              </Button>
              <Button variant="danger" className="flex-1" onPress={handleSignOut}>
                <Button.Label>退出</Button.Label>
              </Button>
            </View>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>
    </Screen>
  );
}
