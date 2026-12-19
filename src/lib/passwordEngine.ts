export interface PasswordGeneratorOptions {
  length: number; // 8..128
  includeUppercase: boolean;
  includeLowercase: boolean;
  includeNumbers: boolean;
  includeSymbols: boolean;
  excludeSimilar: boolean;
}

export interface PassphraseOptions {
  wordCount: number; // 4..8
  separator?: string;
  capitalize?: boolean;
  includeNumber?: boolean;
}

export type PasswordStrengthTier = 'weak' | 'medium' | 'strong' | 'very-strong';

export interface PasswordStrengthReport {
  score: number; // 0..100
  tier: PasswordStrengthTier;
  labelAr: string;
  labelEn: string;
  entropyBits: number;
  poolSize: number;
  crackSeconds: number;
  crackTimeAr: string;
  crackTimeEn: string;
  tipsAr: string[];
  tipsEn: string[];
  hasLower: boolean;
  hasUpper: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
}

export const CHAR_SETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*',
} as const;

export const SIMILAR_CHARS = new Set(['0', 'O', 'o', 'l', '1', 'I']);

// 256 clean, distinct, easy-to-remember English words (8.0 bits of entropy per word)
export const PASSPHRASE_WORDS: readonly string[] = [
  'acorn', 'actor', 'adobe', 'agent', 'agree', 'alarm', 'album', 'alert',
  'amber', 'angel', 'angle', 'apple', 'apron', 'arena', 'argue', 'armor',
  'arrow', 'asset', 'atlas', 'audio', 'avert', 'awake', 'badge', 'baker',
  'basic', 'basin', 'beach', 'beard', 'beast', 'bench', 'berry', 'bible',
  'birth', 'bison', 'blade', 'blank', 'blast', 'blaze', 'blend', 'bless',
  'blink', 'block', 'bloom', 'board', 'bonus', 'booth', 'bound', 'brain',
  'brake', 'brand', 'brass', 'brave', 'bread', 'brick', 'bride', 'brief',
  'bring', 'broad', 'brook', 'brush', 'buddy', 'build', 'burst', 'cabin',
  'cable', 'camel', 'canal', 'candy', 'canoe', 'cargo', 'carry', 'carve',
  'cause', 'cedar', 'chain', 'chair', 'chalk', 'charm', 'chart', 'chase',
  'cheek', 'chess', 'chest', 'chief', 'child', 'chill', 'china', 'chord',
  'cider', 'cigar', 'claim', 'clamp', 'class', 'clean', 'clear', 'clerk',
  'cliff', 'climb', 'clock', 'close', 'cloud', 'clown', 'coach', 'coast',
  'cobra', 'color', 'comet', 'comic', 'coral', 'couch', 'count', 'court',
  'cover', 'craft', 'crane', 'crash', 'crate', 'cream', 'creek', 'crest',
  'crisp', 'cross', 'crowd', 'crown', 'crush', 'crust', 'curve', 'cycle',
  'dance', 'delta', 'depot', 'depth', 'derby', 'diary', 'disco', 'dodge',
  'donor', 'donut', 'doubt', 'draft', 'drain', 'drama', 'dream', 'dress',
  'drift', 'drill', 'drink', 'drive', 'eagle', 'earth', 'elbow', 'elder',
  'ember', 'empty', 'enemy', 'enjoy', 'entry', 'equal', 'error', 'event',
  'exact', 'extra', 'fable', 'facet', 'faith', 'fancy', 'feast', 'fence',
  'ferry', 'fetch', 'fiber', 'field', 'fifth', 'final', 'flame', 'flash',
  'fleet', 'float', 'flock', 'flood', 'floor', 'flora', 'flour', 'fluid',
  'flute', 'focus', 'force', 'forge', 'found', 'frame', 'frank', 'fresh',
  'front', 'frost', 'fruit', 'gamma', 'giant', 'glade', 'glass', 'glide',
  'globe', 'glory', 'glove', 'grain', 'grand', 'grant', 'grape', 'graph',
  'grass', 'grave', 'great', 'green', 'grill', 'group', 'grove', 'guard',
  'guest', 'guide', 'habit', 'happy', 'harbor', 'haven', 'heart', 'heavy',
  'hedge', 'hello', 'honey', 'honor', 'horse', 'hotel', 'house', 'humor',
  'ideal', 'image', 'index', 'inner', 'input', 'ivory', 'jelly', 'jewel',
  'joint', 'joker', 'judge', 'juice', 'kayak', 'karma', 'kiosk', 'knack',
  'knife', 'knock', 'label', 'labor', 'latch', 'laugh', 'layer', 'lemon',
];

const COMMON_WEAK_SUBSTRINGS = [
  'password', 'pass123', 'qwerty', 'asdfgh', 'zxcvbn', '123456', '12345678',
  'admin', 'welcome', 'letmein', 'iloveyou', 'monkey', 'dragon', 'football',
  'baseball', 'master', 'shadow', 'secret', 'login', 'abc123', '000000',
  '111111', '987654', '654321',
];

/**
 * Cryptographically secure unbiased integer in [0, max).
 * Strictly uses `crypto.getRandomValues` with rejection sampling to eliminate modulo bias.
 */
export function cryptoRandomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error('max must be a positive integer');
  }
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Secure Web Crypto API (crypto.getRandomValues) is unavailable');
  }
  if (max === 1) return 0;

  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  while (true) {
    cryptoObj.getRandomValues(buf);
    const value = buf[0];
    if (value < limit) {
      return value % max;
    }
  }
}

function stripSimilar(chars: string): string {
  return Array.from(chars)
    .filter((ch) => !SIMILAR_CHARS.has(ch))
    .join('');
}

function secureShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function buildActiveCharacterGroups(options: PasswordGeneratorOptions): string[] {
  const groups: string[] = [];
  const filterFn = options.excludeSimilar ? stripSimilar : (s: string) => s;

  if (options.includeUppercase) groups.push(filterFn(CHAR_SETS.uppercase));
  if (options.includeLowercase) groups.push(filterFn(CHAR_SETS.lowercase));
  if (options.includeNumbers) groups.push(filterFn(CHAR_SETS.numbers));
  if (options.includeSymbols) groups.push(filterFn(CHAR_SETS.symbols));

  return groups.filter((g) => g.length > 0);
}

export function generatePassword(options: PasswordGeneratorOptions): string {
  const length = Math.max(8, Math.min(128, Math.round(options.length)));
  const groups = buildActiveCharacterGroups(options);
  if (groups.length === 0) {
    throw new Error('Select at least one character type');
  }

  const combined = groups.join('');
  const chars: string[] = [];

  // Ensure at least one character from each selected group
  for (const group of groups) {
    if (chars.length < length) {
      chars.push(group[cryptoRandomInt(group.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(combined[cryptoRandomInt(combined.length)]);
  }

  return secureShuffle(chars).join('');
}

export function generatePassphrase(options: PassphraseOptions): string {
  const wordCount = Math.max(4, Math.min(8, Math.round(options.wordCount)));
  const separator = options.separator ?? '-';
  const words: string[] = [];

  for (let i = 0; i < wordCount; i++) {
    let word = PASSPHRASE_WORDS[cryptoRandomInt(PASSPHRASE_WORDS.length)];
    if (options.capitalize) {
      word = word.charAt(0).toUpperCase() + word.slice(1);
    }
    words.push(word);
  }

  if (options.includeNumber) {
    const num = cryptoRandomInt(90) + 10; // 2-digit number 10..99
    words.push(String(num));
  }

  return words.join(separator);
}

export function generatePasswordBatch(
  count: number,
  mode: 'password' | 'passphrase',
  passwordOptions: PasswordGeneratorOptions,
  passphraseOptions: PassphraseOptions
): string[] {
  const safeCount = Math.max(1, Math.min(10, Math.round(count)));
  const results: string[] = [];
  for (let i = 0; i < safeCount; i++) {
    results.push(
      mode === 'passphrase'
        ? generatePassphrase(passphraseOptions)
        : generatePassword(passwordOptions)
    );
  }
  return results;
}

export function formatCrackDurationAr(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0.01) return 'فوري (أقل من ثانية)';
  if (seconds < 1) return 'أقل من ثانية';
  if (seconds < 60) return `${Math.round(seconds)} ثانية`;
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.round(minutes)} دقيقة`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)} ساعة`;
  const days = hours / 24;
  if (days < 30) return `${Math.round(days)} يوم`;
  const months = days / 30.44;
  if (months < 12) return `${Math.round(months)} شهر`;
  const years = days / 365.25;
  if (years < 1000) return `${Math.round(years)} سنة`;
  if (years < 1_000_000) return `${Math.round(years / 1000)} ألف سنة`;
  if (years < 1_000_000_000) return `${Math.round(years / 1_000_000)} مليون سنة`;
  if (years < 1_000_000_000_000) return `${Math.round(years / 1_000_000_000)} مليار سنة`;
  return 'أكثر من تريليون سنة';
}

export function formatCrackDurationEn(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0.01) return 'Instant (< 1 second)';
  if (seconds < 1) return 'Less than 1 second';
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.round(minutes)} minutes`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)} hours`;
  const days = hours / 24;
  if (days < 30) return `${Math.round(days)} days`;
  const months = days / 30.44;
  if (months < 12) return `${Math.round(months)} months`;
  const years = days / 365.25;
  if (years < 1000) return `${Math.round(years)} years`;
  if (years < 1_000_000) return `${Math.round(years / 1000)} thousand years`;
  if (years < 1_000_000_000) return `${Math.round(years / 1_000_000)} million years`;
  if (years < 1_000_000_000_000) return `${Math.round(years / 1_000_000_000)} billion years`;
  return 'Over 1 trillion years';
}

function hasSequentialRun(input: string): boolean {
  const lower = input.toLowerCase();
  let run = 1;
  for (let i = 1; i < lower.length; i++) {
    const prev = lower.charCodeAt(i - 1);
    const curr = lower.charCodeAt(i);
    if (curr === prev + 1 || curr === prev - 1) {
      run += 1;
      if (run >= 4) return true;
    } else {
      run = 1;
    }
  }
  return false;
}

export function analyzePasswordStrength(password: string): PasswordStrengthReport {
  if (!password) {
    return {
      score: 0,
      tier: 'weak',
      labelAr: 'ضعيفة',
      labelEn: 'Weak',
      entropyBits: 0,
      poolSize: 0,
      crackSeconds: 0,
      crackTimeAr: 'فوري (أقل من ثانية)',
      crackTimeEn: 'Instant (< 1 second)',
      tipsAr: ['أدخل أو ولّد كلمة مرور لفحص قوتها ومقياس الإنتروبيا.'],
      tipsEn: ['Type or generate a password to inspect its strength and entropy.'],
      hasLower: false,
      hasUpper: false,
      hasNumber: false,
      hasSymbol: false,
    };
  }

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);

  let poolSize = 0;
  if (hasLower) poolSize += 26;
  if (hasUpper) poolSize += 26;
  if (hasNumber) poolSize += 10;
  if (hasSymbol) poolSize += 32;
  if (poolSize === 0) poolSize = 1;

  // Check if looks like a dash-separated passphrase of real words
  const dashTokens = password.split(/[-_\s]+/).filter((t) => t.length >= 3);
  const looksLikePassphrase =
    dashTokens.length >= 4 && dashTokens.every((t) => /^[A-Za-z]+$/.test(t) || /^\d{1,4}$/.test(t));

  let rawEntropy: number;
  if (looksLikePassphrase) {
    const wordTokens = dashTokens.filter((t) => /^[A-Za-z]+$/.test(t));
    const numTokens = dashTokens.filter((t) => /^\d+$/.test(t));
    // Diceware-style realistic estimate ~8 bits/word (matches 256+ curated word pool)
    rawEntropy = wordTokens.length * 8 + numTokens.length * 6.5;
  } else {
    rawEntropy = password.length * Math.log2(poolSize);
  }

  const tipsAr: string[] = [];
  const tipsEn: string[] = [];
  let penaltyBits = 0;

  const lower = password.toLowerCase();
  if (COMMON_WEAK_SUBSTRINGS.some((sub) => lower.includes(sub))) {
    penaltyBits += 28;
    tipsAr.push('تحتوي على نمط أو كلمة شائعة سهلة التخمين — تجنّبها فورًا.');
    tipsEn.push('Contains a common predictable pattern or dictionary word.');
  }

  if (/(.)\1{2,}/.test(password)) {
    penaltyBits += 12;
    tipsAr.push('تحتوي على أحرف متكررة متتالية تقلل من مقاومتها للتخمين.');
    tipsEn.push('Repeated consecutive characters lower guessing resistance.');
  }

  if (hasSequentialRun(password)) {
    penaltyBits += 10;
    tipsAr.push('تجنّب السلاسل المتتابعة مثل 1234 أو abcd.');
    tipsEn.push('Avoid sequential runs like 1234 or abcd.');
  }

  if (password.length < 12 && !looksLikePassphrase) {
    tipsAr.push('زيادة الطول إلى 16 حرفًا أو أكثر ترفع الأمان بشكل هائل.');
    tipsEn.push('Increasing length to 16+ characters dramatically improves resistance.');
  }
  if (!hasUpper && !looksLikePassphrase) {
    tipsAr.push('أضف أحرفًا كبيرة (A-Z) لتوسيع نطاق التوليفات.');
    tipsEn.push('Add uppercase letters (A-Z) to expand the character pool.');
  }
  if (!hasNumber) {
    tipsAr.push('إضافة أرقام تزيد من تعقيد كلمة المرور.');
    tipsEn.push('Include digits (0-9) to add complexity.');
  }
  if (!hasSymbol) {
    tipsAr.push('أضف رموزًا خاصة (!@#$%^&*) لرفع الإنتروبيا.');
    tipsEn.push('Include special symbols (!@#$%^&*) to boost entropy.');
  }

  const entropyBits = Math.max(0, Math.round((rawEntropy - penaltyBits) * 10) / 10);

  // Average guesses = 2^(entropy - 1), attack speed = 10^10 guesses/sec (modern offline GPU rig)
  const guessesPerSecond = 1e10;
  const crackSeconds =
    entropyBits <= 0
      ? 0
      : entropyBits > 120
      ? Number.POSITIVE_INFINITY
      : Math.pow(2, Math.max(0, entropyBits - 1)) / guessesPerSecond;

  let tier: PasswordStrengthTier;
  let labelAr: string;
  let labelEn: string;
  let score: number;

  if (entropyBits < 36) {
    tier = 'weak';
    labelAr = 'ضعيفة';
    labelEn = 'Weak';
    score = Math.min(28, Math.max(8, Math.round((entropyBits / 36) * 28)));
  } else if (entropyBits < 60) {
    tier = 'medium';
    labelAr = 'متوسطة';
    labelEn = 'Medium';
    score = Math.round(30 + ((entropyBits - 36) / 24) * 28);
  } else if (entropyBits < 85) {
    tier = 'strong';
    labelAr = 'قوية';
    labelEn = 'Strong';
    score = Math.round(60 + ((entropyBits - 60) / 25) * 24);
  } else {
    tier = 'very-strong';
    labelAr = 'فائقة الأمان';
    labelEn = 'Very Strong';
    score = Math.min(100, Math.round(86 + Math.min(14, ((entropyBits - 85) / 40) * 14)));
  }

  if (tipsAr.length === 0) {
    tipsAr.push('ممتازة! كلمة مرور قوية ومقاومة لهجمات التخمين الحديثة.');
    tipsEn.push('Excellent! Strong resistance against modern brute-force attacks.');
  }

  return {
    score,
    tier,
    labelAr,
    labelEn,
    entropyBits,
    poolSize,
    crackSeconds,
    crackTimeAr: formatCrackDurationAr(crackSeconds),
    crackTimeEn: formatCrackDurationEn(crackSeconds),
    tipsAr,
    tipsEn,
    hasLower,
    hasUpper,
    hasNumber,
    hasSymbol,
  };
}
