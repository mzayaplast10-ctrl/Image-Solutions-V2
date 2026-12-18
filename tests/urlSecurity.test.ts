import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertSafeRemoteUrl,
  deriveSafeImageFilename,
  detectImageMimeFromBytes,
  isBlockedIp,
  validateUrlSyntax,
} from '../src/lib/urlSecurity.ts';
import {
  clearCustomUploadPlugins,
  getRegisteredUploadSources,
  registerUploadSourcePlugin,
} from '../src/lib/uploadSources.ts';

test('isBlockedIp blocks loopback, private IPv4, metadata, CGNAT, and IPv6 local ranges', () => {
  assert.equal(isBlockedIp('127.0.0.1'), true);
  assert.equal(isBlockedIp('10.0.0.5'), true);
  assert.equal(isBlockedIp('172.16.4.12'), true);
  assert.equal(isBlockedIp('192.168.1.1'), true);
  assert.equal(isBlockedIp('169.254.169.254'), true);
  assert.equal(isBlockedIp('100.64.0.1'), true);
  assert.equal(isBlockedIp('0.0.0.0'), true);
  assert.equal(isBlockedIp('::1'), true);
  assert.equal(isBlockedIp('fe80::1'), true);
  assert.equal(isBlockedIp('fc00::1'), true);
  assert.equal(isBlockedIp('::ffff:127.0.0.1'), true);
  assert.equal(isBlockedIp('::ffff:169.254.169.254'), true);

  assert.equal(isBlockedIp('93.184.216.34'), false);
  assert.equal(isBlockedIp('1.1.1.1'), false);
  assert.equal(isBlockedIp('2606:4700:4700::1111'), false);
});

test('validateUrlSyntax rejects dangerous schemes, credentials, and local hostnames', () => {
  assert.throws(() => validateUrlSyntax('file:///etc/passwd'));
  assert.throws(() => validateUrlSyntax('javascript:alert(1)'));
  assert.throws(() => validateUrlSyntax('ftp://example.com/a.png'));
  assert.throws(() => validateUrlSyntax('https://user:pass@example.com/a.png'));
  assert.throws(() => validateUrlSyntax('http://localhost:3000/img.png'));
  assert.throws(() => validateUrlSyntax('http://metadata.google.internal/computeMetadata/v1/'));

  const ok = validateUrlSyntax('https://images.example.com/photo.jpg');
  assert.equal(ok.hostname, 'images.example.com');
});

test('assertSafeRemoteUrl rejects hostnames resolving to private DNS IPs and allows public ones', async () => {
  await assert.rejects(() =>
    assertSafeRemoteUrl('https://evil.example.com/pic.png', async () => [
      { address: '127.0.0.1', family: 4 },
    ])
  );

  await assert.rejects(() =>
    assertSafeRemoteUrl('https://rebind.example.com/pic.png', async () => [
      { address: '93.184.216.34', family: 4 },
      { address: '10.1.2.3', family: 4 },
    ])
  );

  const safe = await assertSafeRemoteUrl('https://cdn.example.com/pic.png', async () => [
    { address: '93.184.216.34', family: 4 },
  ]);
  assert.deepEqual(safe.addresses, ['93.184.216.34']);
});

test('detectImageMimeFromBytes inspects actual binary headers', () => {
  const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  assert.equal(detectImageMimeFromBytes(pngHeader), 'image/png');

  const jpgHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
  assert.equal(detectImageMimeFromBytes(jpgHeader), 'image/jpeg');

  const webpHeader = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ]);
  assert.equal(detectImageMimeFromBytes(webpHeader), 'image/webp');

  const gifHeader = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
  assert.equal(detectImageMimeFromBytes(gifHeader), 'image/gif');

  const htmlSpoof = new TextEncoder().encode('<html><body>not an image</body></html>');
  assert.equal(detectImageMimeFromBytes(htmlSpoof), null);
});

test('deriveSafeImageFilename strips unsafe path characters and normalizes extension', () => {
  const name = deriveSafeImageFilename(new URL('https://cdn.example.com/a/b/my photo%20(1).unknown'), 'image/webp');
  assert.equal(name, 'my-photo-1.webp');
});

test('uploadSources plugin registry exposes built-in local/url sources and accepts custom plugins', () => {
  clearCustomUploadPlugins();
  const initialIds = getRegisteredUploadSources().map((s) => s.id);
  assert.ok(initialIds.includes('device'));
  assert.ok(initialIds.includes('drop'));
  assert.ok(initialIds.includes('url'));

  registerUploadSourcePlugin({
    id: 'custom-cloud',
    labelAr: 'مخزن تجريبي',
    labelEn: 'Custom Cloud',
    descriptionAr: 'وصف',
    descriptionEn: 'Desc',
    kind: 'cloud-plugin',
    supportsMultiple: true,
    enabled: true,
  });

  const updatedIds = getRegisteredUploadSources().map((s) => s.id);
  assert.ok(updatedIds.includes('custom-cloud'));
  clearCustomUploadPlugins();
});
