import { crc16 } from './crc16';
import { describeCode } from './describe';
import { paymentSlip } from './payment-slip';

const now = Date.UTC(2026, 11, 30);

test('bank slip gives the published typed line, and a wrong digit is refused', () => {
  expect(paymentSlip('34196166700000123451101234567880057123457000', Date.UTC(2002, 3, 1))).toMatchObject({
    line: '34191.10121 34567.880058 71234.570001 6 16670000012345',
    value: 123.45,
    due: '01/05/2002',
  });
  expect(paymentSlip('34196166700000123451101234567880057123457001', now)).toBeNull();
  expect(paymentSlip('123', now)).toBeNull();
});

test('due date uses the counter restarted in February 2025', () => {
  const free = '1790001043510049102015000';
  const found = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map((digit) => paymentSlip(`3419${digit}14600000026000${free}`, now))
    .find((slip) => slip !== null);
  expect(found?.due).toBe('28/05/2026');
});

test('utility bills use the check digit their third digit asks for', () => {
  const found = ['6', '8'].map((rule) =>
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
      .map((digit) => describeCode(`82${rule}${digit}0000001234512345678901234567890123456789`, 'ITF', now))
      .filter(({ title }) => title === 'Conta ou tributo'),
  );
  found.forEach((slips) => {
    expect(slips).toHaveLength(1);
    expect(slips[0]?.fields).toContainEqual(['Valor', 'R$ 123,45']);
  });
});

test('pix reads the receiver and the checksum', () => {
  expect(crc16('123456789')).toBe('29B1');
  const body =
    '00020126360014br.gov.bcb.pix0114+551199999000052040000530398654041.505802BR5905Maria6009Sao Paulo62070503***6304';
  const fieldsOf = (code: string) => new Map(describeCode(code, 'QR_CODE').fields);
  const fields = fieldsOf(body + crc16(body));
  expect(fields.get('Quem recebe')).toBe('Maria');
  expect(fields.get('Chave')).toBe('+5511999990000');
  expect(fields.get('Valor')).toBe('R$ 1,50');
  expect(fields.get('Código')).toBe('íntegro');
  expect(fieldsOf(`${body}0000`).get('Código')).toMatch(/corrompido/);
  expect(describeCode('000201', 'QR_CODE').title).toBe('Pagamento (EMV)');
});

test('wifi, contact, links and products', () => {
  const wifi = describeCode('WIFI:T:WPA;S:Casa\\;1;P:a\\:b;;', 'QR_CODE');
  expect(wifi.fields.slice(0, 2)).toEqual([
    ['Rede', 'Casa;1'],
    ['Senha', 'a:b'],
  ]);
  expect(wifi.copy).toBe('a:b');
  expect(describeCode('WIFI:S:Aberta;;', 'QR_CODE').copyLabel).toBe('Copiar nome');
  expect(describeCode('BEGIN:VCARD\nFN:Ana\nTEL;TYPE=CELL:+55 11 9999\nEND:VCARD', 'QR_CODE').link?.address).toBe(
    'tel:+55119999',
  );
  expect(describeCode('MECARD:N:Ana;TEL:123;;', 'QR_CODE').link?.address).toBe('tel:123');
  expect(describeCode('https://banco.com@golpe.net/', 'QR_CODE').fields).toContainEqual([
    'Atenção',
    expect.stringMatching(/disfarçar/),
  ]);
  expect(describeCode('http://a.com', 'QR_CODE').fields).toContainEqual(['Atenção', 'sem criptografia (http)']);
  expect(describeCode('http://[', 'QR_CODE').title).toBe('Link inválido');
  expect(describeCode('javascript:alert(1)', 'QR_CODE').link).toBeUndefined();
  expect(describeCode('TEL:190', 'QR_CODE').link).toEqual({ address: 'tel:190', label: 'Ligar' });
  expect(describeCode('7891000315507', 'EAN_13').title).toBe('Produto');
  expect(describeCode('9788535914849', 'EAN_13').title).toBe('Livro (ISBN)');
  expect(describeCode('texto solto', 'QR_CODE').title).toBe('QR Code');
});
