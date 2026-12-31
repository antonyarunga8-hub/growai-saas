export const BIO_THEMES: Record<string, { label: string; background: string; surface: string; text: string; muted: string; border: string }> = {
  midnight: { label: "Midnight", background: "#0b0b10", surface: "#17171f", text: "#f7f7fa", muted: "#a5a5b5", border: "#2a2a36" },
  paper: { label: "Paper", background: "#faf8f4", surface: "#ffffff", text: "#1d1a16", muted: "#6a6358", border: "#e5dfd4" },
  forest: { label: "Forest", background: "#0f1f1a", surface: "#183029", text: "#eef7f1", muted: "#9dbdaf", border: "#27463c" },
  blush: { label: "Blush", background: "#fdf0ef", surface: "#ffffff", text: "#3b1a20", muted: "#85606a", border: "#f1d5d6" },
};
/** Black or white, whichever reads better on the accent colour. */
export function onAccent(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}
