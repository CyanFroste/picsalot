import type { Picture } from "@/types";

export const ASPECT_RATIOS = [
  { label: "Free", value: 0 },
  { label: "Square", value: 1 / 1 },
  { label: "16 : 9", value: 16 / 9 },
  { label: "9 : 16", value: 9 / 16 },
  { label: "3 : 4", value: 3 / 4 },
  { label: "4 : 3", value: 4 / 3 },
  { label: "4 : 5", value: 4 / 5 },
  { label: "5 : 4", value: 5 / 4 },
] as const;

export function getExtension(path: string) {
  const fileName = path.split(/[\\/]/).pop() ?? "";
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex > 0 ? fileName.slice(dotIndex) : "";
}

const WINDOWS_RESERVED_NAMES = new Set([
  "CON",
  "PRN",
  "AUX",
  "NUL",
  "COM1",
  "COM2",
  "COM3",
  "COM4",
  "COM5",
  "COM6",
  "COM7",
  "COM8",
  "COM9",
  "LPT1",
  "LPT2",
  "LPT3",
  "LPT4",
  "LPT5",
  "LPT6",
  "LPT7",
  "LPT8",
  "LPT9",
]);

export function validateFileName(raw: string): string | null {
  const name = raw.trim();

  if (!name) return "File name cannot be empty";
  if (name === "." || name === "..") return "Invalid file name";
  if (name.endsWith(".") || raw.endsWith(" "))
    return "File name cannot end with a dot or space";
  if (/[<>:"/\\|?*\x00-\x1f]/.test(name))
    return "File name contains invalid characters";

  const base = name.toUpperCase().split(".")[0];
  if (WINDOWS_RESERVED_NAMES.has(base))
    return "File name is reserved by Windows";

  return null;
}

export function isChanged(a: Picture, b: Picture) {
  return (
    a.path !== b.path ||
    a.name !== b.name ||
    a.flipH !== b.flipH ||
    a.flipV !== b.flipV ||
    a.cropX !== b.cropX ||
    a.cropY !== b.cropY ||
    a.cropW !== b.cropW ||
    a.cropH !== b.cropH ||
    a.resizeH !== b.resizeH ||
    a.resizeW !== b.resizeW
  );
}
