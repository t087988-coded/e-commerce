import { useCallback } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import {
  BOOKING_STATES,
  MAX_NOTES_LENGTH,
  bookingState,
  canDeleteBooking,
  formatBookingTime,
  formatMoney,
  useAppState,
  useBookingForm,
  useConsultations,
  type Booking,
  type ConsultationService,
} from "@budget/core";
import { Button } from "@/components/ui/Button";
import { Card, Panel } from "@/components/ui/Card";
import { ChipSelect, FormError, Label, TextField } from "@/components/ui/Field";
import { Badge, Banner, EmptyState } from "@/components/ui/feedback";
import { useLayout } from "@/hooks/useLayout";
import { colors, font, radius, space, tabular } from "@/theme";

/**
 * Book a paid money-coaching session. Payment opens Tap's hosted page in an
 * in-app browser; when it closes we ask the server to check with Tap. The
 * booking only shows "Paid" once the server (webhook or re-check) says so.
 */
export default function ConsultationsScreen() {
  const app = useAppState();
  const c = useConsultations();
  const { isWide } = useLayout();

  const { pay, checkPayment } = c;
  const openCheckout = useCallback(
    async (bookingId: string) => {
      const url = await pay(bookingId);
      if (!url) return;
      await WebBrowser.openBrowserAsync(url, { dismissButtonStyle: "close" });
      // The browser was closed (paid, cancelled or just dismissed): re-check now.
      await checkPayment(bookingId);
    },
    [pay, checkPayment],
  );

  function confirmDelete(b: Booking) {
    Alert.alert("Delete this booking?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void c.remove(b.id) },
    ]);
  }

  const form = (
    <Card style={{ gap: space.lg }}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.title}>Talk to a money coach</Text>
        <Text style={styles.hint}>
          One-to-one video sessions on budgeting, saving and paying off debt. Pay securely with KNET or card.
        </Text>
      </View>
      <BookingForm services={c.services} paying={c.busyId !== null} onBooked={(b) => openCheckout(b.id)} />
    </Card>
  );

  const list = (
    <Panel title={app.role === "admin" ? "All bookings" : "My bookings"}>
      {c.error && (
        <View style={{ marginBottom: space.md }}>
          <Banner tone="error" action={<Button variant="link" title="Dismiss" onPress={c.dismissError} />}>
            {c.error}
          </Banner>
        </View>
      )}
      {c.bookings && c.bookings.length === 0 ? (
        <EmptyState title="No bookings yet" hint="Book a consultation and it will show up here." />
      ) : (
        (c.bookings ?? []).map((b) => (
          <BookingRow
            key={b.id}
            booking={b}
            service={c.serviceById.get(b.serviceId)}
            now={c.now}
            working={c.busyId === b.id}
            mine={b.userId === app.userId}
            onPay={() => void openCheckout(b.id)}
            onCheck={() => void c.checkPayment(b.id)}
            onDelete={() => confirmDelete(b)}
          />
        ))
      )}
    </Panel>
  );

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => void c.reload()} tintColor={colors.primary} />}
      keyboardShouldPersistTaps="handled"
    >
      {isWide ? (
        <View style={{ flexDirection: "row", gap: space.lg, alignItems: "flex-start" }}>
          <View style={{ width: 400 }}>{form}</View>
          <View style={{ flex: 1 }}>{list}</View>
        </View>
      ) : (
        <>
          {list}
          {form}
        </>
      )}
    </ScrollView>
  );
}

function BookingForm({
  services,
  paying,
  onBooked,
}: {
  services: ConsultationService[];
  paying: boolean;
  onBooked: (b: Booking) => Promise<void>;
}) {
  const f = useBookingForm(services);

  async function submit() {
    const booking = await f.submit();
    if (booking) {
      f.reset();
      await onBooked(booking);
    }
  }

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.sm }}>
        <Label>Consultation</Label>
        {services.map((s) => {
          const active = f.service?.id === s.id;
          return (
            <Pressable
              key={s.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => f.chooseService(s.id)}
              style={[styles.service, active && styles.serviceActive]}
            >
              <View style={styles.serviceTop}>
                <Text style={styles.serviceName}>{s.name}</Text>
                <Text style={[styles.servicePrice, tabular]}>{formatMoney(s.price)}</Text>
              </View>
              <Text style={styles.hint}>
                {s.durationMinutes} min · {s.description}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ChipSelect
        label="Day"
        value={f.day ?? ""}
        options={f.days.map((d) => ({ value: d.key, label: d.label }))}
        onChange={f.chooseDay}
      />

      <View>
        <Label>Time (Kuwait)</Label>
        {!f.loadingSlots && f.slots.length === 0 ? (
          <Text style={styles.hint}>No times left on this day.</Text>
        ) : (
          <View style={[styles.slots, f.loadingSlots && { opacity: 0.4 }]}>
            {f.slots.map((slot) => {
              const active = f.startsAt === slot.startsAt;
              return (
                <Pressable
                  key={slot.startsAt}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active, disabled: !slot.available }}
                  disabled={!slot.available}
                  onPress={() => f.setStartsAt(slot.startsAt)}
                  style={[styles.slot, active && styles.slotActive, !slot.available && styles.slotTaken]}
                >
                  <Text
                    style={[
                      styles.slotText,
                      tabular,
                      active && { color: "#fff", fontWeight: "600" },
                      !slot.available && styles.slotTakenText,
                    ]}
                  >
                    {slot.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <TextField
        label="What would you like help with? (optional)"
        value={f.notes}
        onChangeText={f.setNotes}
        maxLength={MAX_NOTES_LENGTH}
        multiline
        placeholder="e.g. I want to start saving for a car"
        style={{ minHeight: 80, textAlignVertical: "top" }}
      />

      <FormError>{f.error}</FormError>

      <Button
        variant="primary"
        block
        loading={f.submitting || paying}
        title={f.service ? `Book and pay ${formatMoney(f.service.price)}` : "Book"}
        onPress={() => void submit()}
      />
      <Text style={[styles.hint, { textAlign: "center" }]}>
        You&apos;ll pay on Tap&apos;s secure page. The time is held for you for 15 minutes.
      </Text>
    </View>
  );
}

function BookingRow({
  booking: b,
  service,
  now,
  working,
  mine,
  onPay,
  onCheck,
  onDelete,
}: {
  booking: Booking;
  service?: ConsultationService;
  now: number;
  working: boolean;
  mine: boolean;
  onPay: () => void;
  onCheck: () => void;
  onDelete: () => void;
}) {
  const state = bookingState(b, now);
  const info = BOOKING_STATES[state];
  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <Text style={styles.serviceName}>{service?.name ?? b.serviceId}</Text>
        <Badge tone={info.tone}>{info.label}</Badge>
        {!mine && <Badge tone="violet">Customer booking</Badge>}
      </View>
      <Text style={styles.rowTime}>{formatBookingTime(b)}</Text>
      <Text style={styles.hint}>
        {formatMoney(b.amount)}
        {state === "failed" && b.failureReason ? ` · ${b.failureReason}` : ""}
      </Text>
      {mine && (info.canPay || state === "pending" || canDeleteBooking(b)) && (
        <View style={styles.rowActions}>
          {info.canPay && (
            <Button
              variant="primary"
              loading={working}
              title={state === "pending" ? "Continue payment" : state === "unpaid" ? "Pay now" : "Try again"}
              onPress={onPay}
            />
          )}
          {state === "pending" && <Button variant="link" title="Check status" disabled={working} onPress={onCheck} />}
          {canDeleteBooking(b) && <Button variant="link" title="Delete" disabled={working} onPress={onDelete} />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, width: "100%", maxWidth: 1100, alignSelf: "center" },
  title: { fontSize: font.lg, fontWeight: "600", color: colors.text },
  hint: { fontSize: font.sm, color: colors.textMuted, lineHeight: 20 },
  service: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: space.md, gap: 2 },
  serviceActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  serviceTop: { flexDirection: "row", justifyContent: "space-between", gap: space.md },
  serviceName: { fontSize: font.md, fontWeight: "600", color: colors.text },
  servicePrice: { fontSize: font.sm, fontWeight: "700", color: colors.text },
  slots: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  slot: {
    minWidth: 92,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.sm,
  },
  slotActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotTaken: { borderStyle: "dashed" },
  slotText: { fontSize: font.sm, color: colors.label },
  slotTakenText: { color: colors.textSubtle, textDecorationLine: "line-through" },
  row: { paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: 4 },
  rowTop: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  rowTime: { fontSize: font.sm, color: colors.label },
  rowActions: { flexDirection: "row", alignItems: "center", gap: space.lg, marginTop: space.sm },
});
