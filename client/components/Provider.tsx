import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { SupabaseConfigProvider } from '@/lib/supabase-config';
import { type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ThemeSyncUpdater } from './ColorSchemeUpdater';
import { WebOnlyPrettyScrollbar } from './PrettyScrollbar'
import { HeroUINativeProvider } from '@/heroui';

function Provider({ children }: { children: ReactNode }) {
  return <SupabaseConfigProvider>
    <WebOnlyPrettyScrollbar>
      <AuthProvider>
        <ThemeProvider>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <ThemeSyncUpdater>
              <HeroUINativeProvider>
                {children}
              </HeroUINativeProvider>
            </ThemeSyncUpdater>
          </GestureHandlerRootView>
        </ThemeProvider>
      </AuthProvider>
    </WebOnlyPrettyScrollbar>
  </SupabaseConfigProvider>
}

export {
  Provider,
}
