import { Fragment, useEffect, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { Uniwind } from 'uniwind';
import { useTheme } from '@/contexts/ThemeContext';

/**
 * 主题同步组件：把用户在个人主页选择的主题（跟随系统 / 浅色 / 深色）同步到 Uniwind。
 * - 未登录时默认跟随系统
 * - Web 端 workbench 的系统配色变化：仅在用户选择“跟随系统”时应用
 */
const ThemeSyncUpdater = function ({ children }: { children?: ReactNode }) {
  const { theme } = useTheme();

  // 用户主题变化时同步到 Uniwind（system 模式下 Uniwind 自动跟随系统变化）
  useEffect(() => {
    Uniwind.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    function handleMessage(e: MessageEvent<{ event: string; colorScheme: string | undefined } | undefined>) {
      if (e.data?.event === 'coze.workbench.colorScheme') {
        const cs = e.data.colorScheme;
        if (typeof cs === 'string' && theme === 'system') {
          Uniwind.setTheme(cs as 'light' | 'dark');
        }
      }
    }

    if (Platform.OS === 'web') {
      window.addEventListener('message', handleMessage, false);
    }

    return () => {
      if (Platform.OS === 'web') {
        window.removeEventListener('message', handleMessage, false);
      }
    };
  }, [theme]);

  return <Fragment>
    {children}
  </Fragment>;
};

export {
  ThemeSyncUpdater,
}
