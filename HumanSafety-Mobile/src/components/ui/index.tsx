import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text as RNText,
  TextInput,
  View,
  type RefreshControlProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { font as tokenFont, radius as tokenRadius, spacing as tokenSpacing, type as typo, type TypeVariant } from "@/theme/tokens";
import { useTheme } from "@/theme/ThemeProvider";
import { useI18n } from "@/localization/I18nProvider";
import { Icon, type IconName } from "./Icon";
import { Glow, Gradient } from "./Gradient";

export { Icon, type IconName };
export { LogoMark, Wordmark, BrandHeader } from "./Logo";
export { ProfilePhoto } from "./ProfilePhoto";

export function Text({
  variant = "body",
  color,
  style,
  ...rest
}: React.ComponentProps<typeof RNText> & {
  variant?: TypeVariant;
  color?: "muted" | "primary" | "danger" | "success" | "warning";
}) {
  const { colors } = useTheme();
  const tone =
    color === "muted"
      ? colors.textMuted
      : color === "primary"
        ? colors.accent
        : color === "danger"
          ? colors.danger
          : color === "success"
            ? colors.success
            : color === "warning"
              ? colors.warning
              : colors.text;

  return <RNText {...rest} style={[typo[variant], { color: tone }, style]} />;
}

/** Scrollable, safe-area-aware screen body. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  footer,
  refreshControl,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  footer?: React.ReactNode;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;
  const insets = useSafeAreaInsets();
  const body = { padding: padded ? s.lg : 0, gap: s.md, paddingBottom: s.xxl };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Glow color={colors.glow} />
      {scroll ? (
        <ScrollView
          contentContainerStyle={body}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, body]}>{children}</View>
      )}
      {footer ? (
        <View
          style={{
            padding: s.lg,
            paddingBottom: s.lg + insets.bottom,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.border,
            backgroundColor: colors.tabBar,
            gap: s.sm,
          }}
        >
          {footer}
        </View>
      ) : null}
    </View>
  );
}

type ButtonVariant = "primary" | "secondary" | "text" | "destructive";

export function Button({
  title,
  onPress,
  variant = "primary",
  loading,
  disabled,
  icon,
  accessibilityHint,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;
  const off = disabled || loading;
  const grad: [string, string] | null =
    variant === "primary"
      ? [colors.primary, colors.primaryEnd]
      : variant === "destructive"
        ? [colors.sosStart, colors.sosEnd]
        : null;
  const fg =
    variant === "primary"
      ? colors.textOnPrimary
      : variant === "destructive"
        ? "#FFFFFF"
        : variant === "secondary"
          ? colors.text
          : colors.accent;
  const big = variant === "primary" || variant === "destructive";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: big ? 54 : 50,
          borderRadius: 16,
          overflow: "hidden",
          paddingHorizontal: s.lg,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: s.sm,
          backgroundColor: variant === "secondary" ? colors.surface : "transparent",
          opacity: off ? 0.5 : pressed ? 0.88 : 1,
          borderWidth: variant === "secondary" ? 1 : 0,
          borderColor: colors.borderStrong,
        },
        style,
      ]}
    >
      {grad ? <Gradient from={grad[0]} to={grad[1]} /> : null}
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <RNText style={[typo.bodyStrong, { color: fg, fontFamily: f.xb, fontSize: 14.5 }]}>{title}</RNText>
    </Pressable>
  );
}

export function TextField({
  label,
  error,
  hint,
  secure,
  style,
  ...rest
}: TextInputProps & {
  label: string;
  error?: string | null;
  hint?: string;
  secure?: boolean;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;
  const { t } = useI18n();
  const [hidden, setHidden] = useState(!!secure);
  const [focus, setFocus] = useState(false);

  return (
    <View style={{ gap: s.xs }}>
      <Text variant="label" style={{ color: colors.text }}>{label}</Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          borderWidth: 1,
          borderRadius: 15,
          borderColor: error ? colors.danger : focus ? colors.primaryEnd : colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <TextInput
          {...rest}
          accessibilityLabel={label}
          secureTextEntry={hidden}
          placeholderTextColor={colors.textMuted}
          onFocus={(e) => {
            setFocus(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocus(false);
            rest.onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              minHeight: 54,
              paddingHorizontal: s.lg,
              color: colors.text,
              fontSize: 15,
              fontFamily: f.sb,
            },
            style as StyleProp<TextStyle>,
          ]}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t("common.showPassword") : t("common.hidePassword")}
            style={{ padding: s.md }}
          >
            <Icon name={hidden ? "eye" : "eyeOff"} size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">{error}</Text>
      ) : hint ? (
        <Text variant="small" color="muted">{hint}</Text>
      ) : null}
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;
  const base: ViewStyle = {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: s.lg,
    gap: s.sm,
  };

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [base, { opacity: pressed ? 0.85 : 1 }, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[base, style]}>{children}</View>;
}

export function Row({
  title,
  subtitle,
  right,
  icon,
  onPress,
  badge,
}: {
  title: string;
  subtitle?: string | null;
  right?: React.ReactNode;
  icon?: IconName;
  onPress?: () => void;
  badge?: React.ReactNode;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;

  const content = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: s.md, minHeight: 52, paddingVertical: s.sm }}>
      {icon ? (
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            backgroundColor: colors.primarySoft,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icon} size={20} color={colors.accent} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: s.xxs ?? 2 }}>
        <Text variant="bodyStrong" numberOfLines={2} style={{ fontSize: 14.5 }}>{title}</Text>
        {subtitle ? <Text variant="small" color="muted" numberOfLines={3}>{subtitle}</Text> : null}
      </View>
      {badge}
      {right ?? (onPress ? <Icon name="chevronRight" size={18} color={colors.textMuted} /> : null)}
    </View>
  );

  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}>
      {content}
    </Pressable>
  ) : (
    content
  );
}

export function Section({
  title,
  children,
  action,
}: {
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;

  return (
    <View style={{ gap: s.sm }}>
      {title ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text
            accessibilityRole="header"
            style={{
              fontFamily: f.xb,
              fontSize: 11.5,
              letterSpacing: 1.4,
              color: colors.accent,
              textTransform: "uppercase",
            }}
          >
            {title}
          </Text>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export type Tone = "neutral" | "success" | "warning" | "danger" | "info";

/** Status is always text + color, never color alone. */
export function Badge({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  const theme = useTheme();
  const { colors } = theme;
  const f = theme.font ?? tokenFont;
  const r = theme.radius ?? tokenRadius;
  const map: Record<Tone, [string, string]> = {
    neutral: [colors.surfaceAlt, colors.textMuted],
    success: [colors.successSoft, colors.success],
    warning: [colors.warningSoft, colors.warning],
    danger: [colors.dangerSoft, colors.danger],
    info: [colors.infoSoft, colors.info],
  };
  const bd: Record<Tone, string> = {
    neutral: colors.border,
    success: colors.successBorder,
    warning: colors.warningBorder,
    danger: colors.dangerBorder,
    info: colors.infoBorder,
  };
  const [bg, fg] = map[tone];

  return (
    <View
      style={{
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: bd[tone],
        borderRadius: r.pill,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      <RNText style={[typo.caption, { color: fg, fontFamily: f.xb, fontSize: 11 }]}>{label}</RNText>
    </View>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string | number; tone?: Tone }) {
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;

  return (
    <View
      style={{
        flex: 1,
        minWidth: 96,
        backgroundColor: colors.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: colors.border,
        paddingVertical: s.md,
        paddingHorizontal: s.sm,
        gap: s.xxs ?? 2,
      }}
    >
      <Text
        variant="heading"
        style={{ fontSize: 22 }}
        color={tone === "danger" ? "danger" : tone === "warning" ? "warning" : "primary"}
      >
        {value}
      </Text>
      <Text variant="caption" color="muted">{label}</Text>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { colors } = theme;
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        minHeight: 40,
        justifyContent: "center",
        paddingHorizontal: s.lg,
        borderRadius: r.pill,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primary : colors.surface,
      }}
    >
      <RNText style={[typo.label, { color: selected ? colors.textOnPrimary : colors.text }]}>{label}</RNText>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const s = theme.spacing ?? tokenSpacing;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: s.sm, paddingVertical: s.xxs ?? 2 }}
    >
      {children}
    </ScrollView>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
}: {
  tone?: Tone;
  title?: string;
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const f = theme.font ?? tokenFont;
  const s = theme.spacing ?? tokenSpacing;
  const map: Record<Tone, [string, string, IconName]> = {
    neutral: [colors.surfaceAlt, colors.text, "info"],
    info: [colors.infoSoft, colors.info, "info"],
    success: [colors.successSoft, colors.success, "check"],
    warning: [colors.warningSoft, colors.warning, "alert"],
    danger: [colors.dangerSoft, colors.danger, "alertCircle"],
  };
  const bd: Record<Tone, string> = {
    neutral: colors.border,
    info: colors.infoBorder,
    success: colors.successBorder,
    warning: colors.warningBorder,
    danger: colors.dangerBorder,
  };
  const [bg, fg, icon] = map[tone];

  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: "row",
        gap: s.md,
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: bd[tone],
        borderRadius: 20,
        paddingVertical: s.md,
        paddingHorizontal: s.md,
      }}
    >
      <Icon name={icon} size={20} color={fg} />
      <View style={{ flex: 1, gap: s.xxs ?? 2 }}>
        {title ? (
          <Text variant="bodyStrong" style={{ color: fg, fontFamily: f.xb }}>{title}</Text>
        ) : null}
        {typeof children === "string" ? (
          <Text variant="small" style={{ color: colors.textMuted }}>{children}</Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

export function Loading() {
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;
  const { t } = useI18n();

  return (
    <View style={{ padding: s.xxl, alignItems: "center" }} accessibilityLabel={t("common.loading")}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  const theme = useTheme();
  const { colors } = theme;
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;

  return (
    <View accessibilityElementsHidden style={{ gap: s.sm }}>
      {Array.from({ length: lines }, (_, i) => (
        <View
          key={i}
          style={{ height: 64, borderRadius: r.md, backgroundColor: colors.surfaceAlt, opacity: 0.7 }}
        />
      ))}
    </View>
  );
}

export function EmptyState({
  icon = "info",
  title,
  body,
  action,
}: {
  icon?: IconName;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;

  return (
    <View style={{ alignItems: "center", padding: s.xl, gap: s.sm }}>
      <Icon name={icon} size={32} color={colors.textMuted} />
      <Text variant="bodyStrong" style={{ textAlign: "center" }}>{title}</Text>
      {body ? <Text variant="small" color="muted" style={{ textAlign: "center" }}>{body}</Text> : null}
      {action}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <EmptyState
      icon="alertCircle"
      title={message}
      action={onRetry ? <Button title={t("common.retry")} variant="secondary" onPress={onRetry} /> : undefined}
    />
  );
}

export function SwitchRow({
  label,
  value,
  onValueChange,
  hint,
  disabled,
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  hint?: string;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const s = theme.spacing ?? tokenSpacing;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: s.md, minHeight: 52 }}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{label}</Text>
        {hint ? <Text variant="small" color="muted">{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: colors.borderStrong }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

/** Modal confirmation. Destructive actions always go through this. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  destructive,
  loading,
  onConfirm,
  onCancel,
  children,
}: {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  const { colors } = theme;
  const r = theme.radius ?? tokenRadius;
  const s = theme.spacing ?? tokenSpacing;
  const { t } = useI18n();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", padding: s.xl }}>
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: colors.surface,
            borderRadius: r.lg,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            padding: s.xl,
            gap: s.md,
          }}
        >
          <Text variant="title" accessibilityRole="header">{title}</Text>
          {message ? <Text color="muted">{message}</Text> : null}
          {children}
          <Button
            title={confirmLabel}
            variant={destructive ? "destructive" : "primary"}
            loading={loading}
            onPress={onConfirm}
          />
          <Button title={t("common.cancel")} variant="text" disabled={loading} onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <ChipRow>
      {options.map((o) => (
        <Chip key={o.value} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
      ))}
    </ChipRow>
  );
}
