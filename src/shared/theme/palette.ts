export interface Palette {
  readonly background: string;
  readonly panel: string;
  readonly well: string;
  readonly ink: string;
  readonly mute: string;
  readonly line: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly ok: string;
  readonly warn: string;
  readonly mark: string;
}

export const LIGHT: Palette = {
  background: '#E3E4E0',
  panel: '#F2F2EF',
  well: '#D5D7D2',
  ink: '#17191A',
  mute: '#575D61',
  line: '#C2C5C0',
  accent: '#CC3D08',
  onAccent: '#FFFFFF',
  ok: '#1B7345',
  warn: '#8F5600',
  mark: '#2459BD',
};

export const DARK: Palette = {
  background: '#1A1C1E',
  panel: '#26292C',
  well: '#121415',
  ink: '#ECEDEA',
  mute: '#A3AAAE',
  line: '#3B4044',
  accent: '#FF7440',
  onAccent: '#1A1C1E',
  ok: '#55CB91',
  warn: '#F0B04A',
  mark: '#7FAAFF',
};
