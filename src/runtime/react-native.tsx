import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

export type ViewStyle = Record<string, any>;
export type TextStyle = Record<string, any>;
export type StyleProp<T> = T | T[] | false | null | undefined | StyleProp<T>[];

type Listener = (event: { value: number }) => void;

class AnimatedInterpolation {
  private source: AnimatedValue;
  private config: {
    inputRange: number[];
    outputRange: (number | string)[];
    extrapolate?: 'extend' | 'clamp' | 'identity';
  };

  constructor(
    source: AnimatedValue,
    config: {
      inputRange: number[];
      outputRange: (number | string)[];
      extrapolate?: 'extend' | 'clamp' | 'identity';
    }
  ) {
    this.source = source;
    this.config = config;
  }

  __getValue(): number | string {
    const val = this.source.__getValue();
    const { inputRange, outputRange, extrapolate = 'extend' } = this.config;
    if (inputRange.length < 2 || outputRange.length < 2) {
      return outputRange[0] ?? val;
    }

    let seg = 0;
    for (let i = 0; i < inputRange.length - 1; i++) {
      if (val >= inputRange[i]) {
        seg = i;
      }
    }

    const inMin = inputRange[seg];
    const inMax = inputRange[seg + 1];
    let t = inMax === inMin ? 0 : (val - inMin) / (inMax - inMin);
    if (extrapolate === 'clamp') {
      t = Math.max(0, Math.min(1, t));
    }

    const outMin = outputRange[seg];
    const outMax = outputRange[seg + 1];

    if (typeof outMin === 'number' && typeof outMax === 'number') {
      return outMin + (outMax - outMin) * t;
    }

    const sMin = String(outMin);
    const sMax = String(outMax);
    const numMin = parseFloat(sMin);
    const numMax = parseFloat(sMax);
    if (!Number.isNaN(numMin) && !Number.isNaN(numMax)) {
      const unit = sMin.replace(String(numMin), '');
      return `${numMin + (numMax - numMin) * t}${unit}`;
    }
    return t < 0.5 ? sMin : sMax;
  }

  addListener(cb: Listener): string {
    return this.source.addListener(cb);
  }

  removeListener(id: string): void {
    this.source.removeListener(id);
  }
}

class AnimatedValue {
  private _value: number;
  private _listeners = new Map<string, Listener>();
  private _nextId = 1;
  private _rafId: number | null = null;

  constructor(initial: number) {
    this._value = initial;
  }

  __getValue(): number {
    return this._value;
  }

  setValue(value: number): void {
    this._value = value;
    this._listeners.forEach((cb) => cb({ value }));
  }

  stopAnimation(cb?: (value: number) => void): void {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (cb) cb(this._value);
  }

  addListener(cb: Listener): string {
    const id = String(this._nextId++);
    this._listeners.set(id, cb);
    return id;
  }

  removeListener(id: string): void {
    this._listeners.delete(id);
  }

  removeAllListeners(): void {
    this._listeners.clear();
  }

  interpolate(config: {
    inputRange: number[];
    outputRange: (number | string)[];
    extrapolate?: 'extend' | 'clamp' | 'identity';
  }): AnimatedInterpolation {
    return new AnimatedInterpolation(this, config);
  }

  _animateTo(
    toValue: number,
    duration: number,
    onDone?: (result: { finished: boolean }) => void
  ): () => void {
    this.stopAnimation();
    const fromValue = this._value;
    if (duration <= 0) {
      this.setValue(toValue);
      onDone?.({ finished: true });
      return () => {};
    }
    const startTime = performance.now();
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Smooth ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      this.setValue(fromValue + (toValue - fromValue) * eased);
      if (progress < 1) {
        this._rafId = requestAnimationFrame(tick);
      } else {
        this._rafId = null;
        onDone?.({ finished: true });
      }
    };

    this._rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (this._rafId !== null) {
        cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      onDone?.({ finished: false });
    };
  }
}

interface CompositeAnimation {
  start: (cb?: (result: { finished: boolean }) => void) => void;
  stop: () => void;
}

function resolveAnimatedNode(val: any): any {
  if (val instanceof AnimatedValue || val instanceof AnimatedInterpolation) {
    return val.__getValue();
  }
  return val;
}

function collectAnimatedNodes(styleObj: any, set: Set<AnimatedValue | AnimatedInterpolation>) {
  if (!styleObj || typeof styleObj !== 'object') return;
  if (Array.isArray(styleObj)) {
    styleObj.forEach((item) => collectAnimatedNodes(item, set));
    return;
  }
  for (const key of Object.keys(styleObj)) {
    const val = styleObj[key];
    if (val instanceof AnimatedValue || val instanceof AnimatedInterpolation) {
      set.add(val);
    } else if (Array.isArray(val)) {
      val.forEach((item) => collectAnimatedNodes(item, set));
    } else if (val && typeof val === 'object') {
      collectAnimatedNodes(val, set);
    }
  }
}

function flattenStyle(style: any): Record<string, any> {
  if (!style) return {};
  if (Array.isArray(style)) {
    return style.reduce((acc, item) => ({ ...acc, ...flattenStyle(item) }), {});
  }
  if (typeof style === 'object') {
    return style;
  }
  return {};
}

function toPx(val: any): string | number {
  const resolved = resolveAnimatedNode(val);
  if (typeof resolved === 'number') return `${resolved}px`;
  return resolved;
}

function hexToRgba(hex: string, alpha: number): string {
  if (!hex || typeof hex !== 'string') return `rgba(0,0,0,${alpha})`;
  if (hex.startsWith('rgb') || hex.startsWith('hsl')) return hex;
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(0,0,0,${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function rnStyleToCss(style: any, isText = false): CSSProperties {
  const flat = flattenStyle(style);
  const css: Record<string, any> = isText
    ? {
        boxSizing: 'border-box',
        margin: 0,
        padding: 0,
        fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      }
    : {
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        minWidth: 0,
      };

  let shadowColor: string | undefined;
  let shadowOffset: { width: number; height: number } | undefined;
  let shadowOpacity: number | undefined;
  let shadowRadius: number | undefined;
  let elevation: number | undefined;

  for (const [key, rawVal] of Object.entries(flat)) {
    if (rawVal === undefined || rawVal === null) continue;
    const val = resolveAnimatedNode(rawVal);

    switch (key) {
      case 'paddingHorizontal':
        css.paddingLeft = toPx(val);
        css.paddingRight = toPx(val);
        break;
      case 'paddingVertical':
        css.paddingTop = toPx(val);
        css.paddingBottom = toPx(val);
        break;
      case 'marginHorizontal':
        css.marginLeft = toPx(val);
        css.marginRight = toPx(val);
        break;
      case 'marginVertical':
        css.marginTop = toPx(val);
        css.marginBottom = toPx(val);
        break;
      case 'flex':
        if (typeof val === 'number') {
          css.flexGrow = val;
          css.flexShrink = val > 0 ? 1 : 0;
          css.flexBasis = val > 0 ? '0%' : 'auto';
        } else {
          css.flex = val;
        }
        break;
      case 'borderWidth':
        css.borderWidth = toPx(val);
        if (val > 0 && !css.borderStyle) css.borderStyle = 'solid';
        break;
      case 'borderTopWidth':
        css.borderTopWidth = toPx(val);
        if (val > 0 && !css.borderTopStyle) css.borderTopStyle = 'solid';
        break;
      case 'borderBottomWidth':
        css.borderBottomWidth = toPx(val);
        if (val > 0 && !css.borderBottomStyle) css.borderBottomStyle = 'solid';
        break;
      case 'borderLeftWidth':
        css.borderLeftWidth = toPx(val);
        if (val > 0 && !css.borderLeftStyle) css.borderLeftStyle = 'solid';
        break;
      case 'borderRightWidth':
        css.borderRightWidth = toPx(val);
        if (val > 0 && !css.borderRightStyle) css.borderRightStyle = 'solid';
        break;
      case 'fontVariant':
        if (Array.isArray(val)) {
          css.fontVariantNumeric = val.join(' ');
        }
        break;
      case 'fontFamily':
        if (val === 'monospace' || val === 'Courier' || val === 'Menlo') {
          css.fontFamily = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";
        } else {
          css.fontFamily = val;
        }
        break;
      case 'lineHeight':
        css.lineHeight = typeof val === 'number' ? `${val}px` : val;
        break;
      case 'letterSpacing':
        css.letterSpacing = typeof val === 'number' ? `${val}px` : val;
        break;
      case 'transform':
        if (Array.isArray(val)) {
          const parts: string[] = [];
          for (const t of val) {
            if (!t || typeof t !== 'object') continue;
            for (const [tk, tv] of Object.entries(t)) {
              const rv = resolveAnimatedNode(tv);
              if (tk === 'translateX' || tk === 'translateY') {
                parts.push(`${tk}(${typeof rv === 'number' ? `${rv}px` : rv})`);
              } else {
                parts.push(`${tk}(${rv})`);
              }
            }
          }
          css.transform = parts.join(' ');
        } else {
          css.transform = val;
        }
        break;
      case 'shadowColor':
        shadowColor = val;
        break;
      case 'shadowOffset':
        shadowOffset = val;
        break;
      case 'shadowOpacity':
        shadowOpacity = val;
        break;
      case 'shadowRadius':
        shadowRadius = val;
        break;
      case 'elevation':
        elevation = val;
        break;
      case 'includeFontPadding':
      case 'textAlignVertical':
        break;
      default:
        css[key] = val;
    }
  }

  if (shadowColor || elevation) {
    const ox = shadowOffset?.width ?? 0;
    const oy = shadowOffset?.height ?? (elevation ? Math.round(elevation * 0.6) : 4);
    const blur = shadowRadius ?? (elevation ? elevation * 2 : 12);
    const opacity = shadowOpacity ?? (elevation ? 0.25 : 0.2);
    css.boxShadow = `${ox}px ${oy}px ${blur}px ${hexToRgba(shadowColor ?? '#000000', opacity)}`;
  }

  return css as CSSProperties;
}

export const StyleSheet = {
  create<T extends Record<string, any>>(styles: T): T {
    return styles;
  },
  flatten: flattenStyle,
  hairlineWidth: 1,
  absoluteFill: {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  absoluteFillObject: {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
};

export const Platform = {
  OS: 'web' as 'ios' | 'android' | 'web',
  Version: 1,
  select<T>(specifics: { ios?: T; android?: T; web?: T; default?: T }): T | undefined {
    return specifics.web ?? specifics.default ?? specifics.android ?? specifics.ios;
  },
};

export const Dimensions = {
  get(_dim: 'window' | 'screen') {
    if (typeof window === 'undefined') {
      return { width: 390, height: 844, scale: 2, fontScale: 1 };
    }
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      scale: window.devicePixelRatio || 1,
      fontScale: 1,
    };
  },
};

export function useWindowDimensions() {
  const [dims, setDims] = useState(() => Dimensions.get('window'));
  useEffect(() => {
    const onResize = () => setDims(Dimensions.get('window'));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return dims;
}

export const Vibration = {
  vibrate(pattern?: number | number[], _repeat?: boolean) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern ?? 200);
      } catch {
        // Ignore browser vibration restrictions
      }
    }
  },
  cancel() {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(0);
      } catch {
        // Ignore
      }
    }
  },
};

export const Alert = {
  alert(title: string, message?: string, buttons?: Array<{ text: string; onPress?: () => void }>) {
    console.info(`[Alert] ${title}: ${message ?? ''}`);
    const confirmBtn = buttons?.find((b) => b.onPress);
    confirmBtn?.onPress?.();
  },
};

export interface LayoutChangeEvent {
  nativeEvent: { layout: { x: number; y: number; width: number; height: number } };
}

export interface ViewProps {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
  testID?: string;
  accessibilityLabel?: string;
  onPointerDown?: React.PointerEventHandler<HTMLDivElement>;
}

export const View = forwardRef<HTMLDivElement, ViewProps>(function View(
  { style, children, onLayout, pointerEvents, testID, accessibilityLabel, ...rest },
  ref
) {
  const internalRef = useRef<HTMLDivElement | null>(null);
  useImperativeHandle(ref, () => internalRef.current as HTMLDivElement);

  useEffect(() => {
    if (!onLayout || !internalRef.current) return;
    const el = internalRef.current;
    const emit = () => {
      const rect = el.getBoundingClientRect();
      onLayout({
        nativeEvent: {
          layout: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
        },
      });
    };
    emit();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(emit);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [onLayout]);

  const css = rnStyleToCss(style, false);
  if (pointerEvents === 'none') css.pointerEvents = 'none';
  if (pointerEvents === 'auto') css.pointerEvents = 'auto';
  if (rest.onPointerDown) {
    css.touchAction = 'pan-y';
    css.userSelect = 'none';
  }

  return (
    <div
      ref={internalRef}
      style={css}
      data-testid={testID}
      aria-label={accessibilityLabel}
      {...rest}
    >
      {children}
    </div>
  );
});

export const SafeAreaView = forwardRef<HTMLDivElement, ViewProps>(function SafeAreaView(
  { style, children, ...rest },
  ref
) {
  return (
    <View
      ref={ref}
      style={[{ flex: 1 }, style]}
      {...rest}
    >
      {children}
    </View>
  );
});

export interface TextProps {
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
  numberOfLines?: number;
  ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
  selectable?: boolean;
  onPress?: () => void;
  testID?: string;
  accessibilityLabel?: string;
}

export const Text = forwardRef<HTMLSpanElement, TextProps>(function Text(
  { style, children, numberOfLines, selectable, onPress, testID, accessibilityLabel },
  ref
) {
  const css = rnStyleToCss(style, true);
  if (numberOfLines === 1) {
    css.whiteSpace = 'nowrap';
    css.overflow = 'hidden';
    css.textOverflow = 'ellipsis';
  } else if (numberOfLines && numberOfLines > 1) {
    css.display = '-webkit-box';
    (css as any).WebkitLineClamp = numberOfLines;
    (css as any).WebkitBoxOrient = 'vertical';
    css.overflow = 'hidden';
  }
  if (selectable === false) {
    css.userSelect = 'none';
  }
  if (onPress) {
    css.cursor = 'pointer';
  }

  return (
    <span
      ref={ref}
      style={css}
      onClick={onPress}
      data-testid={testID}
      aria-label={accessibilityLabel}
    >
      {children}
    </span>
  );
});

export interface TouchableOpacityProps {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  activeOpacity?: number;
  accessibilityRole?: string;
  accessibilityLabel?: string;
  hitSlop?: number | { top?: number; bottom?: number; left?: number; right?: number };
  testID?: string;
}

export const TouchableOpacity = forwardRef<HTMLButtonElement, TouchableOpacityProps>(
  function TouchableOpacity(
    {
      style,
      children,
      onPress,
      onLongPress,
      disabled,
      activeOpacity = 0.72,
      accessibilityLabel,
      testID,
    },
    ref
  ) {
    const [pressed, setPressed] = useState(false);
    const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const didLongPress = useRef(false);

    const css = rnStyleToCss(style, false);
    const baseOpacity = typeof css.opacity === 'number' ? css.opacity : 1;

    return (
      <div
        ref={ref as any}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        data-testid={testID}
        aria-label={accessibilityLabel}
        onPointerDown={() => {
          if (disabled) return;
          setPressed(true);
          didLongPress.current = false;
          if (onLongPress) {
            longPressTimer.current = setTimeout(() => {
              didLongPress.current = true;
              onLongPress();
            }, 480);
          }
        }}
        onPointerUp={() => {
          setPressed(false);
          if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
          }
        }}
        onPointerLeave={() => {
          setPressed(false);
          if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
          }
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onPress?.();
          }
        }}
        onClick={(e) => {
          if (disabled) return;
          e.stopPropagation();
          if (didLongPress.current) {
            didLongPress.current = false;
            return;
          }
          onPress?.();
        }}
        style={{
          background: 'transparent',
          border: 'none',
          padding: 0,
          margin: 0,
          textAlign: 'left',
          color: 'inherit',
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'opacity 140ms cubic-bezier(0.16, 1, 0.3, 1), transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
          userSelect: 'none',
          WebkitTapHighlightColor: 'transparent',
          ...css,
          opacity: disabled ? 0.45 : pressed ? baseOpacity * activeOpacity : baseOpacity,
        }}
      >
        {children}
      </div>
    );
  }
);

export const Pressable = forwardRef<
  HTMLButtonElement,
  {
    style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
    children?: ReactNode | ((state: { pressed: boolean }) => ReactNode);
    onPress?: () => void;
    disabled?: boolean;
    accessibilityLabel?: string;
    testID?: string;
  }
>(function Pressable({ style, children, onPress, disabled, accessibilityLabel, testID }, ref) {
  const [pressed, setPressed] = useState(false);
  const resolvedStyle = typeof style === 'function' ? style({ pressed }) : style;
  const resolvedChildren = typeof children === 'function' ? children({ pressed }) : children;
  return (
    <TouchableOpacity
      ref={ref}
      style={resolvedStyle}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <div
        style={{ display: 'contents' }}
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
      >
        {resolvedChildren}
      </div>
    </TouchableOpacity>
  );
});

export interface SwitchProps {
  value?: boolean;
  onValueChange?: (value: boolean) => void;
  disabled?: boolean;
  trackColor?: { false?: string; true?: string };
  thumbColor?: string;
  ios_backgroundColor?: string;
  accessibilityLabel?: string;
}

export function Switch({
  value = false,
  onValueChange,
  disabled = false,
  trackColor,
  thumbColor,
  accessibilityLabel,
}: SwitchProps) {
  const activeTrack = trackColor?.true ?? '#F59E0B';
  const inactiveTrack = trackColor?.false ?? '#282C38';
  const activeThumb = thumbColor ?? '#FFFFFF';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={accessibilityLabel ?? 'Toggle switch'}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onValueChange?.(!value);
      }}
      style={{
        position: 'relative',
        width: '50px',
        height: '30px',
        borderRadius: '999px',
        border: '1px solid rgba(255,255,255,0.08)',
        backgroundColor: value ? activeTrack : inactiveTrack,
        padding: '2px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'background-color 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <span
        style={{
          width: '24px',
          height: '24px',
          borderRadius: '999px',
          backgroundColor: activeThumb,
          boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
          transform: value ? 'translateX(20px)' : 'translateX(0px)',
          transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
          display: 'block',
        }}
      />
    </button>
  );
}

export interface TextInputProps {
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  placeholderTextColor?: string;
  style?: StyleProp<TextStyle>;
  maxLength?: number;
  keyboardType?: string;
  returnKeyType?: string;
  onSubmitEditing?: () => void;
  autoFocus?: boolean;
  multiline?: boolean;
  editable?: boolean;
  accessibilityLabel?: string;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  {
    value,
    onChangeText,
    placeholder,
    style,
    maxLength,
    keyboardType,
    onSubmitEditing,
    autoFocus,
    editable = true,
    accessibilityLabel,
  },
  ref
) {
  const css = rnStyleToCss(style, true);
  return (
    <input
      ref={ref}
      type={keyboardType === 'numeric' || keyboardType === 'number-pad' ? 'tel' : 'text'}
      value={value ?? ''}
      onChange={(e) => onChangeText?.(e.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      autoFocus={autoFocus}
      disabled={!editable}
      aria-label={accessibilityLabel ?? placeholder}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSubmitEditing?.();
      }}
      style={{
        outline: 'none',
        width: '100%',
        backgroundColor: 'transparent',
        ...css,
      }}
    />
  );
});

export interface ScrollViewProps {
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
  horizontal?: boolean;
  showsVerticalScrollIndicator?: boolean;
  showsHorizontalScrollIndicator?: boolean;
  keyboardShouldPersistTaps?: string;
  nestedScrollEnabled?: boolean;
  onScroll?: (e: any) => void;
  scrollEventThrottle?: number;
}

export const ScrollView = forwardRef<any, ScrollViewProps>(function ScrollView(
  {
    style,
    contentContainerStyle,
    children,
    horizontal = false,
    showsVerticalScrollIndicator = true,
    showsHorizontalScrollIndicator = true,
    onScroll,
  },
  ref
) {
  const outerRef = useRef<HTMLDivElement | null>(null);

  useImperativeHandle(ref, () => ({
    scrollTo: ({ x = 0, y = 0, animated = true }: { x?: number; y?: number; animated?: boolean }) => {
      outerRef.current?.scrollTo({
        left: x,
        top: y,
        behavior: animated ? 'smooth' : 'auto',
      });
    },
    scrollToEnd: ({ animated = true } = {}) => {
      if (!outerRef.current) return;
      outerRef.current.scrollTo({
        top: outerRef.current.scrollHeight,
        behavior: animated ? 'smooth' : 'auto',
      });
    },
  }));

  const outerCss = rnStyleToCss(style, false);
  const contentCss = rnStyleToCss(contentContainerStyle, false);

  const hideScrollbar =
    (!horizontal && !showsVerticalScrollIndicator) ||
    (horizontal && !showsHorizontalScrollIndicator);

  return (
    <div
      ref={outerRef}
      className={hideScrollbar ? 'no-scrollbar' : undefined}
      onScroll={(e) => {
        if (onScroll) {
          const el = e.currentTarget;
          onScroll({
            nativeEvent: {
              contentOffset: { x: el.scrollLeft, y: el.scrollTop },
              layoutMeasurement: { width: el.clientWidth, height: el.clientHeight },
              contentSize: { width: el.scrollWidth, height: el.scrollHeight },
            },
          });
        }
      }}
      style={{
        ...outerCss,
        overflowX: horizontal ? 'auto' : 'hidden',
        overflowY: horizontal ? 'hidden' : 'auto',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: horizontal ? 'row' : 'column',
          flexShrink: 0,
          ...contentCss,
        }}
      >
        {children}
      </div>
    </div>
  );
});

export interface FlatListProps<ItemT> {
  data: ItemT[] | null | undefined;
  renderItem: (info: { item: ItemT; index: number }) => ReactNode;
  keyExtractor?: (item: ItemT, index: number) => string;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  ListHeaderComponent?: React.ComponentType<any> | React.ReactElement | null;
  ListFooterComponent?: React.ComponentType<any> | React.ReactElement | null;
  ListEmptyComponent?: React.ComponentType<any> | React.ReactElement | null;
  ItemSeparatorComponent?: React.ComponentType<any> | null;
  showsVerticalScrollIndicator?: boolean;
  showsHorizontalScrollIndicator?: boolean;
  horizontal?: boolean;
  numColumns?: number;
  columnWrapperStyle?: StyleProp<ViewStyle>;
  scrollEnabled?: boolean;
}

export function FlatList<ItemT>({
  data,
  renderItem,
  keyExtractor,
  style,
  contentContainerStyle,
  ListHeaderComponent,
  ListFooterComponent,
  ListEmptyComponent,
  ItemSeparatorComponent,
  showsVerticalScrollIndicator = true,
  showsHorizontalScrollIndicator = true,
  horizontal = false,
  numColumns = 1,
  columnWrapperStyle,
  scrollEnabled = true,
}: FlatListProps<ItemT>) {
  const items = data ?? [];
  const renderSlot = (Slot: any) => {
    if (!Slot) return null;
    return React.isValidElement(Slot) ? Slot : <Slot />;
  };

  const content = (
    <>
      {renderSlot(ListHeaderComponent)}
      {items.length === 0 ? (
        renderSlot(ListEmptyComponent)
      ) : numColumns > 1 && !horizontal ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${numColumns}, minmax(0, 1fr))`,
            gap: '14px',
            ...rnStyleToCss(columnWrapperStyle, false),
          }}
        >
          {items.map((item, index) => (
            <React.Fragment key={keyExtractor ? keyExtractor(item, index) : String(index)}>
              {renderItem({ item, index })}
            </React.Fragment>
          ))}
        </div>
      ) : (
        items.map((item, index) => (
          <React.Fragment key={keyExtractor ? keyExtractor(item, index) : String(index)}>
            {renderItem({ item, index })}
            {ItemSeparatorComponent && index < items.length - 1 ? <ItemSeparatorComponent /> : null}
          </React.Fragment>
        ))
      )}
      {renderSlot(ListFooterComponent)}
    </>
  );

  if (!scrollEnabled) {
    return (
      <View style={[style, contentContainerStyle]}>
        {content}
      </View>
    );
  }

  return (
    <ScrollView
      style={style}
      contentContainerStyle={contentContainerStyle}
      horizontal={horizontal}
      showsVerticalScrollIndicator={showsVerticalScrollIndicator}
      showsHorizontalScrollIndicator={showsHorizontalScrollIndicator}
    >
      {content}
    </ScrollView>
  );
}

export interface ModalProps {
  visible?: boolean;
  transparent?: boolean;
  animationType?: 'none' | 'slide' | 'fade';
  onRequestClose?: () => void;
  children?: ReactNode;
}

export function Modal({ visible = false, transparent = false, onRequestClose, children }: ModalProps) {
  useEffect(() => {
    if (!visible || !onRequestClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onRequestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, onRequestClose]);

  if (!visible) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: transparent ? 'transparent' : '#0A0B0E',
      }}
    >
      {children}
    </div>
  );
}

export function KeyboardAvoidingView({ style, children }: { style?: StyleProp<ViewStyle>; behavior?: string; children?: ReactNode }) {
  return <View style={style}>{children}</View>;
}

export function ActivityIndicator({ color = '#F59E0B', size = 'small' }: { color?: string; size?: 'small' | 'large' | number }) {
  const dim = size === 'large' ? 32 : typeof size === 'number' ? size : 20;
  return (
    <div
      style={{
        width: `${dim}px`,
        height: `${dim}px`,
        borderRadius: '999px',
        border: `2px solid rgba(255,255,255,0.12)`,
        borderTopColor: color,
        animation: 'spin 0.8s linear infinite',
      }}
    />
  );
}

export function StatusBar(_props: { barStyle?: string; backgroundColor?: string; hidden?: boolean }) {
  return null;
}

function useAnimatedStyleSubscription(style: any) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const nodes = new Set<AnimatedValue | AnimatedInterpolation>();
    collectAnimatedNodes(style, nodes);
    if (nodes.size === 0) return;

    const ids: Array<{ node: AnimatedValue | AnimatedInterpolation; id: string }> = [];
    nodes.forEach((node) => {
      const id = node.addListener(() => setTick((t) => t + 1));
      ids.push({ node, id });
    });

    return () => {
      ids.forEach(({ node, id }) => node.removeListener(id));
    };
  }, [style]);
}

const AnimatedView = forwardRef<HTMLDivElement, ViewProps>(function AnimatedView(props, ref) {
  useAnimatedStyleSubscription(props.style);
  return <View ref={ref} {...props} />;
});

const AnimatedText = forwardRef<HTMLSpanElement, TextProps>(function AnimatedText(props, ref) {
  useAnimatedStyleSubscription(props.style);
  return <Text ref={ref} {...props} />;
});

export const Animated = {
  Value: AnimatedValue,
  View: AnimatedView,
  Text: AnimatedText,
  timing(
    value: AnimatedValue,
    config: { toValue: number; duration?: number; useNativeDriver?: boolean; easing?: any }
  ): CompositeAnimation {
    let cancel: (() => void) | null = null;
    return {
      start(cb) {
        cancel = value._animateTo(config.toValue, config.duration ?? 250, cb);
      },
      stop() {
        cancel?.();
      },
    };
  },
  spring(
    value: AnimatedValue,
    config: { toValue: number; useNativeDriver?: boolean; friction?: number; tension?: number; bounciness?: number }
  ): CompositeAnimation {
    let cancel: (() => void) | null = null;
    return {
      start(cb) {
        cancel = value._animateTo(config.toValue, 260, cb);
      },
      stop() {
        cancel?.();
      },
    };
  },
  sequence(animations: CompositeAnimation[]): CompositeAnimation {
    let stopped = false;
    let current: CompositeAnimation | null = null;
    return {
      start(cb) {
        stopped = false;
        let idx = 0;
        const runNext = () => {
          if (stopped || idx >= animations.length) {
            cb?.({ finished: !stopped });
            return;
          }
          current = animations[idx++];
          current.start(({ finished }) => {
            if (!finished || stopped) {
              cb?.({ finished: false });
              return;
            }
            runNext();
          });
        };
        runNext();
      },
      stop() {
        stopped = true;
        current?.stop();
      },
    };
  },
  parallel(animations: CompositeAnimation[]): CompositeAnimation {
    return {
      start(cb) {
        let remaining = animations.length;
        if (remaining === 0) {
          cb?.({ finished: true });
          return;
        }
        animations.forEach((anim) =>
          anim.start(() => {
            remaining -= 1;
            if (remaining === 0) cb?.({ finished: true });
          })
        );
      },
      stop() {
        animations.forEach((a) => a.stop());
      },
    };
  },
  loop(animation: CompositeAnimation): CompositeAnimation {
    let stopped = false;
    return {
      start(cb) {
        stopped = false;
        const cycle = () => {
          if (stopped) {
            cb?.({ finished: false });
            return;
          }
          animation.start(({ finished }) => {
            if (finished && !stopped) {
              cycle();
            }
          });
        };
        cycle();
      },
      stop() {
        stopped = true;
        animation.stop();
      },
    };
  },
};

export interface PanResponderGestureState {
  dx: number;
  dy: number;
  moveX: number;
  moveY: number;
  vx: number;
  vy: number;
}

export const PanResponder = {
  create(config: {
    onStartShouldSetPanResponder?: (e: any, g: PanResponderGestureState) => boolean;
    onMoveShouldSetPanResponder?: (e: any, g: PanResponderGestureState) => boolean;
    onPanResponderGrant?: (e: any, g: PanResponderGestureState) => void;
    onPanResponderMove?: (e: any, g: PanResponderGestureState) => void;
    onPanResponderRelease?: (e: any, g: PanResponderGestureState) => void;
    onPanResponderTerminate?: (e: any, g: PanResponderGestureState) => void;
  }) {
    let active = false;
    let granted = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastT = 0;

    const makeState = (x: number, y: number): PanResponderGestureState => {
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      const vx = (x - lastX) / dt;
      const vy = (y - lastY) / dt;
      lastX = x;
      lastY = y;
      lastT = now;
      return {
        dx: x - startX,
        dy: y - startY,
        moveX: x,
        moveY: y,
        vx,
        vy,
      };
    };

    const handleMove = (ev: PointerEvent) => {
      if (!active) return;
      const gs = makeState(ev.clientX, ev.clientY);
      if (!granted) {
        if (config.onMoveShouldSetPanResponder?.(ev, gs)) {
          granted = true;
          config.onPanResponderGrant?.(ev, gs);
        } else {
          return;
        }
      }
      config.onPanResponderMove?.(ev, gs);
    };

    const handleUp = (ev: PointerEvent) => {
      if (!active) return;
      active = false;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      if (granted) {
        const gs = makeState(ev.clientX, ev.clientY);
        granted = false;
        config.onPanResponderRelease?.(ev, gs);
      }
    };

    return {
      panHandlers: {
        onPointerDown: (e: React.PointerEvent) => {
          active = true;
          granted = false;
          startX = e.clientX;
          startY = e.clientY;
          lastX = e.clientX;
          lastY = e.clientY;
          lastT = performance.now();
          const gs = makeState(e.clientX, e.clientY);
          if (config.onStartShouldSetPanResponder?.(e, gs)) {
            granted = true;
            config.onPanResponderGrant?.(e, gs);
          }
          window.addEventListener('pointermove', handleMove);
          window.addEventListener('pointerup', handleUp);
          window.addEventListener('pointercancel', handleUp);
        },
      },
    };
  },
};
