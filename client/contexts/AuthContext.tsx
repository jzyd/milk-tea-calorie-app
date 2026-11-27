import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase';
import { useSupabaseConfig } from '@/lib/supabase-config';

export interface UserProfile {
  id: string;
  username: string;
  avatar_url: string | null;
  theme: string;
  is_member: boolean;
  membership_expires_at: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AuthResult {
  error?: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  isAuthenticated: boolean;
  /** 配置加载 + 登录态恢复期间为 true */
  isLoading: boolean;
  configError: string | null;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (email: string, password: string, username: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/** 把 Supabase 返回的错误翻译成用户可读文案 */
function translateAuthError(message: string): string {
  const map: Array<[RegExp, string]> = [
    [/invalid login credentials/i, '邮箱或密码错误'],
    [/email not confirmed/i, '邮箱尚未验证，请先完成邮箱验证'],
    [/user already registered/i, '该邮箱已注册，请直接登录'],
    [/password.*at least/i, '密码至少 6 位'],
    [/signups not allowed/i, '当前暂未开放注册，请稍后再试'],
    [/rate limit/i, '操作过于频繁，请稍后再试'],
    [/network/i, '网络异常，请检查网络后重试'],
  ];
  for (const [pattern, text] of map) {
    if (pattern.test(message)) {
      return text;
    }
  }
  return message || '操作失败，请稍后再试';
}

function defaultUsername(email: string): string {
  const prefix = email.split('@')[0] ?? '奶茶人';
  return prefix.slice(0, 20) || '奶茶人';
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message;
  }
  return fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { config, isLoading: configLoading, error: configError } = useSupabaseConfig();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const authListenerRef = useRef<{ data: { subscription: { unsubscribe: () => void } } } | null>(null);

  const fetchProfile = useCallback(async (userId: string): Promise<UserProfile | null> => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      console.error('Failed to fetch profile:', error);
      return null;
    }
    return (data as UserProfile) ?? null;
  }, []);

  /** 确保 profile 存在：不存在时用邮箱前缀作为默认用户名创建 */
  const ensureProfile = useCallback(
    async (targetUser: User, username?: string) => {
      const supabase = getSupabaseClient();
      const existing = await fetchProfile(targetUser.id);
      if (existing) {
        setProfile(existing);
        return;
      }
      const email = targetUser.email ?? '';
      const insertPayload = {
        id: targetUser.id,
        username: username?.trim() || defaultUsername(email),
      };
      const { data, error } = await supabase
        .from('user_profiles')
        .upsert(insertPayload, { onConflict: 'id' })
        .select()
        .maybeSingle();
      if (error) {
        console.error('Failed to create profile:', error);
        setProfile({
          id: targetUser.id,
          username: insertPayload.username,
          avatar_url: null,
          theme: 'system',
          is_member: false,
          membership_expires_at: null,
        });
        return;
      }
      setProfile((data as UserProfile) ?? null);
    },
    [fetchProfile]
  );

  // 配置就绪后恢复登录态并监听变化
  useEffect(() => {
    if (!config) {
      return;
    }
    let cancelled = false;

    const restore = async () => {
      const supabase = getSupabaseClient();
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;

      const currentSession = data.session ?? null;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      if (currentSession?.user) {
        await ensureProfile(currentSession.user);
      }
      setSessionReady(true);

      const { data: listener } = supabase.auth.onAuthStateChange(
        (_event, newSession) => {
          if (cancelled) return;
          setSession(newSession);
          setUser(newSession?.user ?? null);
          if (!newSession) {
            setProfile(null);
          }
        }
      );
      authListenerRef.current = listener as never;
    };

    restore();

    return () => {
      cancelled = true;
      authListenerRef.current?.data.subscription.unsubscribe();
      authListenerRef.current = null;
    };
  }, [config, ensureProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          return { error: translateAuthError(error.message) };
        }
        if (data.session) {
          setSession(data.session);
          setUser(data.session.user);
          await ensureProfile(data.session.user);
        }
        return {};
      } catch (err) {
        return { error: extractErrorMessage(err, '登录失败，请稍后再试') };
      }
    },
    [ensureProfile]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, username: string): Promise<AuthResult> => {
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          return { error: translateAuthError(error.message) };
        }
        if (data.session && data.user) {
          setSession(data.session);
          setUser(data.session.user);
          await ensureProfile(data.user, username);
          return {};
        }
        return { error: '注册成功，请使用邮箱和密码登录' };
      } catch (err) {
        return { error: extractErrorMessage(err, '注册失败，请稍后再试') };
      }
    },
    [ensureProfile]
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      return;
    }
    const next = await fetchProfile(user.id);
    if (next) {
      setProfile(next);
    }
  }, [user, fetchProfile]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>): Promise<AuthResult> => {
      if (!user) {
        return { error: '请先登录' };
      }
      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase
          .from('user_profiles')
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq('id', user.id)
          .select()
          .maybeSingle();
        if (error) {
          return { error: extractErrorMessage(error, '保存失败，请稍后再试') };
        }
        if (data) {
          setProfile(data as UserProfile);
        }
        return {};
      } catch (err) {
        return { error: extractErrorMessage(err, '保存失败，请稍后再试') };
      }
    },
    [user]
  );

  const value: AuthContextType = {
    user,
    session,
    profile,
    isAuthenticated: !!user,
    isLoading: configLoading || (config ? !sessionReady : false),
    configError,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    refreshProfile,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
