import { useWindowDimensions } from "react-native";
import { MAX_CONTENT_WIDTH, TABLET_MIN_WIDTH } from "@/theme";

/** Responsive breakpoints: phones get one column, tablets and landscape get two. */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const isWide = width >= TABLET_MIN_WIDTH;
  return {
    width,
    height,
    isWide,
    /** Summary cards per row */
    statColumns: isWide ? 4 : 2,
    /** Media thumbnails per row */
    mediaColumns: width >= 1000 ? 5 : isWide ? 4 : width >= 420 ? 3 : 2,
    contentWidth: Math.min(width, MAX_CONTENT_WIDTH),
  };
}
