import assert from 'node:assert/strict';
import test from 'node:test';
import { boleto, crc16, describe } from '../web/core/codes.ts';

const now = Date.UTC(2026, 11, 30);

test('bank slip gives the published typed line, and a wrong digit is refused', () => {
  const slip = boleto('34196166700000123451101234567880057123457000', Date.UTC(2002, 3, 1));
  assert.ok(slip);
  assert.equal(slip.line, '34191.10121 34567.880058 71234.570001 6 16670000012345');
  assert.equal(slip.value, 123.45);
  assert.equal(slip.due, '01/05/2002');
  assert.equal(boleto('34196166700000123451101234567880057123457001', now), null);
});

test('due date uses the counter restarted in February 2025', () => {
  const free = '1790001043510049102015000';
  const found = '123456789'
    .split('')
    .map((digit) => boleto(`3419${digit}14600000026000${free}`, now))
    .find(Boolean);
  assert.equal(found?.due, '28/05/2026');
});

test('pix reads the receiver and the checksum', () => {
  assert.equal(crc16('123456789'), '29B1');
  const body =
    '00020126360014br.gov.bcb.pix0114+551199999000052040000530398654041.505802BR5905Maria6009Sao Paulo62070503***6304';
  const fieldsOf = (code: string) => new Map(describe(code, 'QR_CODE').fields);
  const fields = fieldsOf(body + crc16(body));
  assert.equal(fields.get('Quem recebe'), 'Maria');
  assert.equal(fields.get('Chave'), '+5511999990000');
  assert.equal(fields.get('Valor'), 'R$ 1,50');
  assert.equal(fields.get('Código'), 'íntegro');
  assert.match(fieldsOf(`${body}0000`).get('Código') ?? '', /corrompido/);
});

test('wifi, contact, links and products', () => {
  const wifi = describe('WIFI:T:WPA;S:Casa\\;1;P:a\\:b;;', 'QR_CODE');
  assert.deepEqual(wifi.fields.slice(0, 2), [
    ['Rede', 'Casa;1'],
    ['Senha', 'a:b'],
  ]);
  assert.equal(wifi.copy, 'a:b');
  assert.equal(
    describe('BEGIN:VCARD\nFN:Ana\nTEL;TYPE=CELL:+55 11 9999\nEND:VCARD', 'QR_CODE').link?.address,
    'tel:+55119999',
  );
  assert.match(
    describe('https://banco.com@golpe.net/', 'QR_CODE')
      .fields.map(([, value]) => value)
      .join(' '),
    /disfarçar/,
  );
  assert.equal(describe('javascript:alert(1)', 'QR_CODE').link, undefined);
  assert.equal(describe('7891000315507', 'EAN_13').title, 'Produto');
  assert.equal(describe('texto solto', 'QR_CODE').title, 'QR Code');
});
