import { useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { formatShortDate, parseDateKey, toDateKey } from "@budget/core";
import { colors, font, radius, space } from "@/theme";

export function Label({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.labelRow}>
      <Text style={styles.label}>{children}</Text>
      {action}
    </View>
  );
}

export function TextField({ label, labelAction, style, ...rest }: TextInputProps & { label?: string; labelAction?: ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      {label && <Label action={labelAction}>{label}</Label>}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSubtle}
        {...rest}
        style={[styles.input, focused && styles.inputFocused, style]}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
      />
    </View>
  );
}

export type ChipOption<T extends string> = { value: T; label: string; color?: string };

/** Horizontally scrolling chips: a thumb-friendly replacement for a <select>. */
export function ChipSelect<T extends string>({
  label,
  labelAction,
  value,
  options,
  onChange,
}: {
  label?: string;
  labelAction?: ReactNode;
  value: T;
  options: readonly ChipOption<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.field}>
      {label && <Label action={labelAction}>{label}</Label>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(o.value)}
              style={[styles.chip, active && styles.chipActive]}
            >
              {o.color && <View style={[styles.dot, { backgroundColor: o.color }]} />}
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** A date (YYYY-MM-DD) picker: compact inline control on iOS, a dialog on Android. */
export function DateField({ label, value, onChange, max }: { label: string; value: string; onChange: (v: string) => void; max?: string }) {
  const [open, setOpen] = useState(false);
  const date = parseDateKey(value || toDateKey(new Date()));
  const maximumDate = max ? parseDateKey(max) : undefined;

  if (Platform.OS === "ios") {
    return (
      <View style={styles.field}>
        <Label>{label}</Label>
        <View style={styles.iosDate}>
          <DateTimePicker
            value={date}
            mode="date"
            display="compact"
            maximumDate={maximumDate}
            onChange={(_, d) => d && onChange(toDateKey(d))}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${formatShortDate(value)}`} onPress={() => setOpen(true)} style={styles.input}>
        <Text style={styles.inputText}>{formatShortDate(value)}</Text>
      </Pressable>
      {open && (
        <DateTimePicker
          value={date}
          mode="date"
          maximumDate={maximumDate}
          onChange={(_, d) => {
            setOpen(false);
            if (d) onChange(toDateKey(d));
          }}
        />
      )}
    </View>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs, minWidth: 0 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontSize: font.xs, fontWeight: "500", color: colors.label },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
    fontSize: font.md,
    color: colors.text,
    justifyContent: "center",
  },
  inputFocused: { borderColor: colors.primary },
  inputText: { fontSize: font.md, color: colors.text },
  iosDate: { minHeight: 44, justifyContent: "center", alignItems: "flex-start" },
  chips: { gap: space.sm, paddingVertical: 2 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: space.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { fontSize: font.sm, color: colors.label },
  chipTextActive: { color: colors.primaryText, fontWeight: "600" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  error: { fontSize: font.sm, color: colors.danger },
});
