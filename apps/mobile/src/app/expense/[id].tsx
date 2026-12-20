import { useState } from "react";
import { Alert, FlatList, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  MEDIA_LIMITS_TEXT,
  MEDIA_TOTAL_BYTES,
  deleteAttachment,
  formatBytes,
  formatMoney,
  isVideo,
  uploadAttachments,
  useAppSelector,
  useExpenseMedia,
  type Attachment,
} from "@budget/core";
import { Button } from "@/components/ui/Button";
import { EmptyState, ProgressBar } from "@/components/ui/feedback";
import { useLayout } from "@/hooks/useLayout";
import { pickMedia } from "@/lib/pickMedia";
import { colors, font, radius, space } from "@/theme";

export default function ExpenseMediaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const expense = useAppSelector((s) => s.expenses.find((e) => e.id === id));
  const { attachments, uploads, urls, mediaUsedBytes } = useExpenseMedia(id);
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const { mediaColumns, contentWidth } = useLayout();
  const insets = useSafeAreaInsets();

  if (!expense) return <EmptyState title="This expense no longer exists." />;

  function confirmDelete(a: Attachment) {
    Alert.alert("Delete file?", `Delete "${a.fileName}"? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          if (viewing?.id === a.id) setViewing(null);
          void deleteAttachment(a);
        },
      },
    ]);
  }

  const tile = (contentWidth - space.lg * 2 - space.md * (mediaColumns - 1)) / mediaColumns;
  const items: ({ kind: "file"; a: Attachment } | { kind: "upload"; key: string; name: string })[] = [
    ...attachments.map((a) => ({ kind: "file" as const, a })),
    ...uploads.map((u) => ({ kind: "upload" as const, key: u.tempId, name: u.fileName })),
  ];

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: expense.description }} />
      <Text style={styles.subtitle}>{formatMoney(expense.amount)} · Pictures & videos</Text>

      {viewing ? (
        <Viewer attachment={viewing} url={urls[viewing.path]} onBack={() => setViewing(null)} onDelete={confirmDelete} />
      ) : (
        <FlatList
          key={mediaColumns}
          data={items}
          numColumns={mediaColumns}
          keyExtractor={(i) => (i.kind === "file" ? i.a.id : i.key)}
          columnWrapperStyle={mediaColumns > 1 ? { gap: space.md } : undefined}
          contentContainerStyle={{ padding: space.lg, gap: space.md, alignSelf: "center", width: contentWidth }}
          ListEmptyComponent={<EmptyState title="No pictures or videos yet" hint="Add a receipt photo or a video of what you bought." />}
          renderItem={({ item }) =>
            item.kind === "upload" ? (
              <View style={[styles.tile, styles.uploading, { width: tile, height: tile }]}>
                <Ionicons name="cloud-upload-outline" size={22} color={colors.primaryText} />
                <Text style={styles.tileCaption} numberOfLines={1}>
                  Uploading…
                </Text>
              </View>
            ) : (
              <Pressable
                accessibilityRole="imagebutton"
                accessibilityLabel={`View ${item.a.fileName}`}
                onPress={() => setViewing(item.a)}
                onLongPress={() => confirmDelete(item.a)}
                style={[styles.tile, { width: tile, height: tile }]}
              >
                {isVideo(item.a.mimeType) ? (
                  <View style={styles.videoTile}>
                    <Ionicons name="play-circle" size={40} color="#fff" />
                  </View>
                ) : (
                  <Image source={urls[item.a.path]} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                )}
              </Pressable>
            )
          }
        />
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.footText}>{MEDIA_LIMITS_TEXT}. Only you can see them. Long-press a file to delete it.</Text>
          {mediaUsedBytes !== null && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <ProgressBar
                pct={(mediaUsedBytes / MEDIA_TOTAL_BYTES) * 100}
                level={mediaUsedBytes >= MEDIA_TOTAL_BYTES ? "over" : mediaUsedBytes >= MEDIA_TOTAL_BYTES * 0.8 ? "warning" : "ok"}
                style={{ width: 90 }}
              />
              <Text style={styles.footText}>{formatBytes(mediaUsedBytes)} of 50 MB used</Text>
            </View>
          )}
        </View>
        <Button variant="primary" title="+ Add files" onPress={async () => void uploadAttachments(expense.id, await pickMedia())} />
      </View>
    </View>
  );
}

function Viewer({
  attachment,
  url,
  onBack,
  onDelete,
}: {
  attachment: Attachment;
  url?: string;
  onBack: () => void;
  onDelete: (a: Attachment) => void;
}) {
  return (
    <View style={{ flex: 1, padding: space.lg, gap: space.md }}>
      <Button variant="link" title="← All files" onPress={onBack} style={{ alignSelf: "flex-start" }} />
      <View style={styles.stage}>
        {url && (isVideo(attachment.mimeType) ? <VideoPlayer url={url} /> : <Image source={url} style={StyleSheet.absoluteFill} contentFit="contain" />)}
      </View>
      <Text style={styles.footText} numberOfLines={1}>
        {attachment.fileName} · {formatBytes(attachment.size)}
      </Text>
      <View style={{ flexDirection: "row", gap: space.md }}>
        {url && <Button title="Open original" onPress={() => void Linking.openURL(url)} />}
        <Button variant="danger" title="Delete" onPress={() => onDelete(attachment)} />
      </View>
    </View>
  );
}

function VideoPlayer({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls contentFit="contain" />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  subtitle: { paddingHorizontal: space.lg, paddingTop: space.md, fontSize: font.sm, color: colors.textMuted },
  tile: { borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.track },
  uploading: {
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
  },
  tileCaption: { fontSize: font.xs, color: colors.primaryText },
  videoTile: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#27272a" },
  stage: { flex: 1, minHeight: 240, borderRadius: radius.lg, overflow: "hidden", backgroundColor: "#09090b" },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  footText: { fontSize: font.xs, color: colors.textMuted },
});
