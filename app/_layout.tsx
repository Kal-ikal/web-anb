// app/_layout.tsx (DIPERBAIKI)
import { Stack, router, SplashScreen } from 'expo-router';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { PaperProvider } from 'react-native-paper';
import { AppTheme } from '../theme/AppTheme';

// Mencegah splash screen hilang otomatis
SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const { session, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) {
      return;
    }

    // Beri sedikit delay untuk memastikan navigasi siap
    const timer = setTimeout(() => {
      if (session) {
        router.replace('/(admin)');
      } else {
        router.replace('/(auth)/login');
      }
      SplashScreen.hideAsync();
    }, 100);

    return () => clearTimeout(timer);
  }, [session, isLoading]);

  // Selama loading, jangan render apapun
  if (isLoading) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(admin)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <PaperProvider theme={AppTheme}>
        <RootLayoutNav />
      </PaperProvider>
    </AuthProvider>
  );
}