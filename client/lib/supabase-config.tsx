import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { initializeSupabaseClient } from './supabase';

interface SupabaseConfig {
  url: string;
  anonKey: string;
}

interface SupabaseConfigContextType {
  config: SupabaseConfig | null;
  isLoading: boolean;
  error: string | null;
}

const SupabaseConfigContext = createContext<SupabaseConfigContextType>({
  config: null,
  isLoading: true,
  error: null,
});

export function useSupabaseConfig() {
  return useContext(SupabaseConfigContext);
}

// 后端基地址由运行时注入，客户端不导入该变量
const BACKEND_BASE_URL = (process.env.EXPO_PUBLIC_BACKEND_BASE_URL ?? '').replace(/\/$/, '');

// 静态导出场景支持通过环境变量直接打包公开 Supabase 配置（anon key 公开，数据由 RLS 保护）
const ENV_SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const ENV_SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export function SupabaseConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SupabaseConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // 环境变量直连：无需后端接口
    if (ENV_SUPABASE_URL && ENV_SUPABASE_ANON_KEY) {
      initializeSupabaseClient(ENV_SUPABASE_URL, ENV_SUPABASE_ANON_KEY);
      setConfig({ url: ENV_SUPABASE_URL, anonKey: ENV_SUPABASE_ANON_KEY });
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch(`${BACKEND_BASE_URL}/api/v1/supabase-config`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        if (!data.url || !data.anonKey) {
          throw new Error('Invalid config response');
        }
        if (cancelled) return;
        initializeSupabaseClient(data.url, data.anonKey);
        setConfig(data);
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : String(err);
          setError(message);
          console.error('Failed to load Supabase config:', err);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SupabaseConfigContext.Provider value={{ config, isLoading, error }}>
      {children}
    </SupabaseConfigContext.Provider>
  );
}
