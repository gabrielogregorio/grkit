export function errorName(error: unknown): string {
  return error instanceof Error ? error.name : 'desconhecido';
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
