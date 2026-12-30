const FORMATS: Readonly<Record<string, string>> = {
  QR_CODE: 'QR Code',
  DATA_MATRIX: 'Data Matrix',
  AZTEC: 'Aztec',
  PDF_417: 'PDF417',
  MAXICODE: 'MaxiCode',
  EAN_13: 'EAN-13',
  EAN_8: 'EAN-8',
  UPC_A: 'UPC-A',
  UPC_E: 'UPC-E',
  CODE_39: 'Code 39',
  CODE_93: 'Code 93',
  CODE_128: 'Code 128',
  CODABAR: 'Codabar',
  ITF: 'ITF',
  RSS_14: 'GS1 DataBar',
  RSS_EXPANDED: 'GS1 DataBar expandido',
  UPC_EAN_EXTENSION: 'Extensão EAN',
};
// These have no mandatory check digit, so one frame alone can misread them.
const WEAK = new Set(['ITF', 'CODABAR', 'CODE_39', 'RSS_14', 'RSS_EXPANDED', 'UPC_E', 'UPC_EAN_EXTENSION']);

export const formatName = (format: string): string => FORMATS[format] ?? format;
export const needsSecondLook = (format: string): boolean => WEAK.has(format);
