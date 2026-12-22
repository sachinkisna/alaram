import React, { type ReactNode } from 'react';
import { View, type ViewProps } from './react-native';

export function SafeAreaProvider({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, minHeight: '100vh' }}>{children}</View>;
}

export function SafeAreaView({ style, children, ...rest }: ViewProps & { edges?: string[] }) {
  return (
    <View style={[{ flex: 1 }, style]} {...rest}>
      {children}
    </View>
  );
}

export function useSafeAreaInsets() {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}
