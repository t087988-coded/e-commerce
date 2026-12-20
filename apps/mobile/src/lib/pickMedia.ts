import * as ImagePicker from "expo-image-picker";
import type { MediaFile } from "@budget/core";

/** Opens the photo library for pictures and videos; resolves to [] if the user cancels. */
export async function pickMedia(): Promise<MediaFile[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    selectionLimit: 0,
    quality: 0.8,
  });
  if (result.canceled) return [];
  return result.assets.map((asset, i) => {
    const type = asset.mimeType ?? (asset.type === "video" ? "video/mp4" : "image/jpeg");
    const ext = type.split("/")[1] ?? "bin";
    return {
      name: asset.fileName ?? `${asset.type ?? "file"}-${Date.now()}-${i}.${ext}`,
      type,
      // Some platforms omit the size; Supabase still enforces the limits on upload.
      size: asset.fileSize ?? 1,
      // Read the bytes only when uploading.
      read: () => fetch(asset.uri).then((r) => r.arrayBuffer()),
    };
  });
}
