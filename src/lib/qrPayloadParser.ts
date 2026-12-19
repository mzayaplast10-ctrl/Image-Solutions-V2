export type DecodedPayloadType = 'url' | 'wifi' | 'vcard' | 'email' | 'phone' | 'sms' | 'text';

export interface ParsedQrPayload {
  type: DecodedPayloadType;
  raw: string;
  safeUrl?: string;
  wifi?: {
    ssid: string;
    password: string;
    encryption: string;
    hidden: boolean;
  };
  vcard?: {
    fullName: string;
    phone: string;
    email: string;
    org: string;
    url: string;
  };
  email?: string;
  phone?: string;
  sms?: {
    number: string;
    message: string;
  };
}

function unescapeWifiValue(value: string): string {
  return value.replace(/\\([;,: \\"])/g, '$1');
}

export function sanitizeSafeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function parseQrPayload(raw: string): ParsedQrPayload {
  const value = raw.trim();

  // Wi-Fi QR: WIFI:T:WPA;S:MyNetwork;P:Secret;H:false;;
  if (/^WIFI:/i.test(value)) {
    const body = value.slice(5);
    const getField = (key: string) => {
      const m = body.match(new RegExp(`(?:^|;)${key}:((?:\\\\.|[^;])*)`, 'i'));
      return m ? unescapeWifiValue(m[1]) : '';
    };
    return {
      type: 'wifi',
      raw: value,
      wifi: {
        ssid: getField('S'),
        password: getField('P'),
        encryption: getField('T') || 'NOPASS',
        hidden: getField('H').toLowerCase() === 'true',
      },
    };
  }

  // vCard Contact: BEGIN:VCARD ... END:VCARD
  if (/^BEGIN:VCARD/i.test(value)) {
    const lines = value.split(/\r?\n/);
    let fullName = '';
    let phone = '';
    let email = '';
    let org = '';
    let url = '';
    for (const line of lines) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const key = line.slice(0, idx).toUpperCase().split(';')[0];
      const val = line.slice(idx + 1).trim();
      if (key === 'FN' && !fullName) fullName = val;
      else if (key === 'N' && !fullName) {
        const parts = val.split(';').filter(Boolean);
        fullName = parts.reverse().join(' ').trim();
      } else if (key === 'TEL' && !phone) phone = val;
      else if (key === 'EMAIL' && !email) email = val;
      else if (key === 'ORG' && !org) org = val.replace(/;/g, ' ');
      else if (key === 'URL' && !url) url = val;
    }
    const safeUrl = url ? sanitizeSafeExternalUrl(url) ?? undefined : undefined;
    return {
      type: 'vcard',
      raw: value,
      safeUrl,
      vcard: { fullName, phone, email, org, url },
    };
  }

  // Email mailto:
  if (/^mailto:/i.test(value)) {
    const addr = value.slice(7).split('?')[0].trim();
    return { type: 'email', raw: value, email: addr };
  }

  // Phone tel:
  if (/^tel:/i.test(value)) {
    return { type: 'phone', raw: value, phone: value.slice(4).trim() };
  }

  // SMS sms:/smsto:
  if (/^sms(?:to)?:/i.test(value)) {
    const rest = value.replace(/^sms(?:to)?:/i, '');
    const parts = rest.split(':');
    return {
      type: 'sms',
      raw: value,
      sms: {
        number: (parts[0] ?? '').split('?')[0].trim(),
        message: parts.slice(1).join(':').trim(),
      },
    };
  }

  // Safe HTTP/HTTPS URL
  const safeUrl = sanitizeSafeExternalUrl(value);
  if (safeUrl) {
    return { type: 'url', raw: value, safeUrl };
  }

  return { type: 'text', raw: value };
}
