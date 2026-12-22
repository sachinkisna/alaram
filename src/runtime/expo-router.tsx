import React, { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export interface RouteEntry {
  pathname: string;
  params: Record<string, string>;
}

type HrefInput =
  | string
  | {
      pathname: string;
      params?: Record<string, string | number | boolean | undefined>;
    };

function normalizeHref(href: HrefInput): RouteEntry {
  if (typeof href === 'string') {
    const [rawPath, query] = href.split('?');
    const params: Record<string, string> = {};
    if (query) {
      const search = new URLSearchParams(query);
      search.forEach((v, k) => {
        params[k] = v;
      });
    }
    return { pathname: rawPath || '/', params };
  }
  const params: Record<string, string> = {};
  if (href.params) {
    Object.entries(href.params).forEach(([k, v]) => {
      if (v !== undefined) params[k] = String(v);
    });
  }
  return { pathname: href.pathname || '/', params };
}

interface RouterContextValue {
  stack: RouteEntry[];
  current: RouteEntry;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  push: (href: HrefInput) => void;
  replace: (href: HrefInput) => void;
  back: () => void;
  canGoBack: () => boolean;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function ExpoRouterProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<RouteEntry[]>([{ pathname: '/', params: {} }]);
  const [activeTab, setActiveTabState] = useState<string>('index');

  const setActiveTab = useCallback((tab: string) => {
    setActiveTabState(tab);
    setStack([{ pathname: tab === 'index' ? '/' : `/${tab}`, params: {} }]);
  }, []);

  const push = useCallback((href: HrefInput) => {
    const next = normalizeHref(href);
    if (next.pathname === '/' || next.pathname === '/(tabs)' || next.pathname === '/(tabs)/index') {
      setActiveTabState('index');
      setStack([{ pathname: '/', params: next.params }]);
      return;
    }
    if (next.pathname === '/sleep' || next.pathname === '/(tabs)/sleep') {
      setActiveTabState('sleep');
      setStack([{ pathname: '/sleep', params: next.params }]);
      return;
    }
    if (next.pathname === '/reminders' || next.pathname === '/(tabs)/reminders') {
      setActiveTabState('reminders');
      setStack([{ pathname: '/reminders', params: next.params }]);
      return;
    }
    setStack((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.pathname === next.pathname && JSON.stringify(top.params) === JSON.stringify(next.params)) {
        return prev;
      }
      return [...prev, next];
    });
  }, []);

  const replace = useCallback((href: HrefInput) => {
    const next = normalizeHref(href);
    if (next.pathname === '/' || next.pathname === '/(tabs)' || next.pathname === '/(tabs)/index') {
      setActiveTabState('index');
      setStack([{ pathname: '/', params: next.params }]);
      return;
    }
    if (next.pathname === '/sleep' || next.pathname === '/(tabs)/sleep') {
      setActiveTabState('sleep');
      setStack([{ pathname: '/sleep', params: next.params }]);
      return;
    }
    if (next.pathname === '/reminders' || next.pathname === '/(tabs)/reminders') {
      setActiveTabState('reminders');
      setStack([{ pathname: '/reminders', params: next.params }]);
      return;
    }
    setStack((prev) => [...prev.slice(0, -1), next]);
  }, []);

  const back = useCallback(() => {
    setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  const canGoBack = useCallback(() => stack.length > 1, [stack.length]);

  const current = stack[stack.length - 1] ?? { pathname: '/', params: {} };

  const value = useMemo(
    () => ({
      stack,
      current,
      activeTab,
      setActiveTab,
      push,
      replace,
      back,
      canGoBack,
    }),
    [stack, current, activeTab, setActiveTab, push, replace, back, canGoBack]
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used inside ExpoRouterProvider');
  }
  return {
    push: ctx.push,
    replace: ctx.replace,
    back: ctx.back,
    canGoBack: ctx.canGoBack,
  };
}

export function usePathname(): string {
  const ctx = useContext(RouterContext);
  return ctx?.current.pathname ?? '/';
}

export function useLocalSearchParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T {
  const ctx = useContext(RouterContext);
  return (ctx?.current.params ?? {}) as T;
}

export function useRouterInternal() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouterInternal must be used inside ExpoRouterProvider');
  return ctx;
}

export function Link({
  href,
  children,
}: {
  href: HrefInput;
  asChild?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <span onClick={() => router.push(href)} style={{ cursor: 'pointer', display: 'contents' }}>
      {children}
    </span>
  );
}

function StackScreen(_props: { name: string; options?: Record<string, any> }) {
  return null;
}

export function Stack({ children }: { screenOptions?: Record<string, any>; children?: ReactNode }) {
  return <>{children}</>;
}
Stack.Screen = StackScreen;

interface TabScreenOptions {
  title?: string;
  headerShown?: boolean;
  tabBarIcon?: (props: { color: string; size: number; focused: boolean }) => ReactNode;
  [key: string]: any;
}

function TabsScreen(_props: { name: string; options?: TabScreenOptions }) {
  return null;
}

export function Tabs({ children }: { screenOptions?: Record<string, any>; children?: ReactNode }) {
  return <>{children}</>;
}
Tabs.Screen = TabsScreen;
