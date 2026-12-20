import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { colors, font, radius, space } from "@/theme";

type Variant = "primary" | "secondary" | "accent" | "link" | "danger";

type Props = Omit<PressableProps, "style" | "children"> & {
  title: string;
  variant?: Variant;
  /** Stretch to the container's width. */
  block?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** The one button used everywhere. 44pt minimum height for comfortable tapping. */
export function Button({ title, variant = "secondary", block, loading, icon, disabled, style, ...rest }: Props) {
  const v = variants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      hitSlop={variant === "link" ? 8 : undefined}
      style={({ pressed }) => [
        styles.base,
        variant !== "link" && styles.padded,
        v.container,
        pressed && v.pressed,
        block && styles.block,
        (disabled || loading) && styles.disabled,
        style,
      ]}
      {...rest}
    >
      {loading ? <ActivityIndicator color={v.text.color} size="small" /> : icon}
      <Text style={[styles.text, v.text]} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm },
  padded: { minHeight: 44, paddingHorizontal: space.lg, borderRadius: radius.md },
  block: { alignSelf: "stretch" },
  disabled: { opacity: 0.5 },
  text: { fontSize: font.sm, fontWeight: "600" },
});

const variants: Record<Variant, { container: ViewStyle; pressed: ViewStyle; text: { color: string } }> = {
  primary: {
    container: { backgroundColor: colors.primary },
    pressed: { backgroundColor: colors.primaryPressed },
    text: { color: "#fff" },
  },
  secondary: {
    container: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong },
    pressed: { backgroundColor: colors.track },
    text: { color: colors.label },
  },
  accent: {
    container: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primaryBorder },
    pressed: { opacity: 0.8 },
    text: { color: colors.primaryText },
  },
  link: { container: {}, pressed: { opacity: 0.6 }, text: { color: colors.primaryText } },
  danger: {
    container: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.dangerBorder },
    pressed: { opacity: 0.8 },
    text: { color: colors.danger },
  },
};
