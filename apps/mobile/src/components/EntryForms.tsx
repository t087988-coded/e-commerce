import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CURRENCY, MAX_DESCRIPTION_LENGTH, MEDIA_LIMITS_TEXT, isVideo, toDateKey, useExpenseForm, useIncomeForm } from "@budget/core";
import { pickMedia } from "@/lib/pickMedia";
import { categoryOptions, incomeSourceOptions } from "@/lib/options";
import { colors, font, radius, space } from "@/theme";
import { Button } from "./ui/Button";
import { ChipSelect, DateField, FormError, Label, TextField } from "./ui/Field";

type Props = { onAdded: (date: string) => void; onDone?: () => void };

export function ExpenseForm({ onAdded, onDone }: Props) {
  const form = useExpenseForm({ onAdded });
  const today = toDateKey(new Date());

  return (
    <View style={styles.form}>
      <TextField
        label="What"
        placeholder="e.g. Lunch with friends"
        value={form.description}
        maxLength={MAX_DESCRIPTION_LENGTH}
        onChangeText={form.setDescription}
        returnKeyType="next"
      />
      <View style={styles.row}>
        <View style={styles.col}>
          <TextField
            label={`How much (${CURRENCY})`}
            placeholder="0.000"
            keyboardType="decimal-pad"
            value={form.amount}
            onChangeText={form.setAmount}
          />
        </View>
        <View style={styles.col}>
          <DateField label="When" value={form.date} onChange={form.setDate} max={today} />
        </View>
      </View>
      <ChipSelect
        label="Category"
        labelAction={
          <Button
            variant="link"
            title={form.suggesting ? "Thinking…" : "✨ Suggest with AI"}
            disabled={form.suggesting}
            onPress={() => void form.suggest()}
          />
        }
        value={form.category}
        options={categoryOptions}
        onChange={form.setCategory}
      />

      <View style={{ gap: space.xs }}>
        <Label>Pictures & videos (optional)</Label>
        <Pressable
          accessibilityRole="button"
          onPress={async () => form.addFiles(await pickMedia())}
          style={({ pressed }) => [styles.attach, pressed && { backgroundColor: colors.primarySoft }]}
        >
          <Ionicons name="image-outline" size={18} color={colors.label} />
          <Text style={styles.attachText}>Attach receipt photo or video</Text>
        </Pressable>
        <Text style={styles.hint}>{MEDIA_LIMITS_TEXT}</Text>
        {form.files.map((f, i) => (
          <View key={`${f.name}-${i}`} style={styles.fileRow}>
            <Text style={styles.fileName} numberOfLines={1}>
              {isVideo(f.type) ? "🎬" : "🖼️"} {f.name}
            </Text>
            <Pressable accessibilityLabel={`Remove ${f.name}`} hitSlop={10} onPress={() => form.removeFile(i)}>
              <Ionicons name="close" size={16} color={colors.textMuted} />
            </Pressable>
          </View>
        ))}
      </View>

      <FormError>{form.error}</FormError>
      <Button
        variant="primary"
        title="Add expense"
        block
        onPress={async () => {
          if (await form.submit()) onDone?.();
        }}
      />
    </View>
  );
}

export function IncomeForm({ onAdded, onDone }: Props) {
  const form = useIncomeForm({ onAdded });
  const today = toDateKey(new Date());

  return (
    <View style={styles.form}>
      <TextField
        label="From"
        placeholder="e.g. Salary, rent from flat, stock sale"
        value={form.description}
        maxLength={MAX_DESCRIPTION_LENGTH}
        onChangeText={form.setDescription}
      />
      <View style={styles.row}>
        <View style={styles.col}>
          <TextField
            label={`How much (${CURRENCY})`}
            placeholder="0.000"
            keyboardType="decimal-pad"
            value={form.amount}
            onChangeText={form.setAmount}
          />
        </View>
        <View style={styles.col}>
          <DateField label="When" value={form.date} onChange={form.setDate} max={today} />
        </View>
      </View>
      <ChipSelect label="Type" value={form.source} options={incomeSourceOptions} onChange={form.setSource} />
      <FormError>{form.error}</FormError>
      <Button
        variant="primary"
        title="Add income"
        block
        onPress={async () => {
          if (await form.submit()) onDone?.();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  row: { flexDirection: "row", gap: space.md },
  col: { flex: 1, minWidth: 0 },
  attach: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
  },
  attachText: { fontSize: font.sm, color: colors.label },
  hint: { fontSize: font.xs, color: colors.textSubtle },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    backgroundColor: colors.track,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 6,
  },
  fileName: { flex: 1, fontSize: font.xs, color: colors.label },
});
