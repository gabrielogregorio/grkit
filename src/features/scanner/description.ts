export type Field = readonly [name: string, value: string | null | undefined | false];

/** What a tool shows and offers for one code. */
export interface Description {
  readonly title: string;
  readonly fields: readonly (readonly [name: string, value: string])[];
  readonly copy: string;
  readonly copyLabel: string;
  readonly link?: { readonly address: string; readonly label: string };
  readonly wifi?: boolean;
}
export type Draft = Partial<Omit<Description, 'fields'>> & { readonly fields?: readonly Field[] };
