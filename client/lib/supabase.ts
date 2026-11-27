import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 用后端返回的公开配置初始化 Supabase 客户端（RN 单例）
 * session 通过 AsyncStorage 持久化，支持登录态恢复
 */
function initializeSupabaseClient(url: string, anonKey: string): SupabaseClient {
  client = createClient(url, anonKey, {
    db: {
      timeout: 60000,
    },
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      storage: AsyncStorage,
    },
  });
  return client;
}

function getSupabaseClient(): SupabaseClient {
  if (!client) {
    throw new Error(
      'Supabase client not initialized. Make sure SupabaseConfigProvider is mounted and the config has loaded.'
    );
  }
  return client;
}

async function getSupabaseClientWithRetry(
  maxRetries = 10,
  retryInterval = 500
): Promise<SupabaseClient> {
  for (let i = 0; i < maxRetries; i++) {
    if (client) {
      return client;
    }
    if (i < maxRetries - 1) {
      await sleep(retryInterval);
    }
  }
  return getSupabaseClient();
}

export { initializeSupabaseClient, getSupabaseClient, getSupabaseClientWithRetry };
