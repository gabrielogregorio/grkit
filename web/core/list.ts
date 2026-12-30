/** `list.at(-1)` does not exist in the WebView 91 of Android 12. */
export function last<T>(list: readonly T[]): T | undefined {
  return list[list.length - 1];
}
