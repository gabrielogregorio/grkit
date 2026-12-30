export function prettyCode(code: string): string {
  return code.replace(/\./g, '•').replace(/-/g, '━');
}
