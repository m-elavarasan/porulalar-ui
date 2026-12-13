export interface ParsedQuickSplit {
  description: string;
  amount: number;
  tag: string;
  channel: string;
  category: string;
}

const KEYWORD_TAG_RULES: Array<{ pattern: RegExp; tag: string; category: string }> = [
  { pattern: /\b(groww|sip|mutual|mf|zerodha|coin|nifty|index)\b/i, tag: '#sip', category: 'Investments' },
  { pattern: /\b(emi|loan|education loan|home loan|car loan)\b/i, tag: '#emi', category: 'Loans & EMIs' },
  { pattern: /\b(credit card|cc|amazon pay|icici|axis|hdfc|sbi card|super\s*card)\b/i, tag: '#card', category: 'Credit Card' },
  { pattern: /\b(chit|chitty|kuri)\b/i, tag: '#chit', category: 'Chits' },
  { pattern: /\b(rent|cbe|house|pg|hostel)\b/i, tag: '#rent', category: 'Rent' },
  { pattern: /\b(split|share|cricket|turf|friends)\b/i, tag: '#share', category: 'Shared' },
  { pattern: /\b(lunch|dinner|breakfast|food|swiggy|zomato|tea|coffee)\b/i, tag: '#lunch', category: 'Food' },
  { pattern: /\b(home|mom|dad|family|transfer)\b/i, tag: '#home', category: 'Family' },
];

const CHANNEL_RULES: Array<{ pattern: RegExp; channel: string }> = [
  { pattern: /\b(gpay|google\s*pay)\b/i, channel: 'GPay' },
  { pattern: /\b(phonepe|paytm|upi)\b/i, channel: 'UPI' },
  { pattern: /\b(auto\s*debit|autopay|nach|mandate)\b/i, channel: 'Auto Debit' },
  { pattern: /\b(card|credit|debit)\b/i, channel: 'Card' },
  { pattern: /\b(bank|neft|imps|rtgs|transfer)\b/i, channel: 'Bank Transfer' },
];

/**
 * Parses natural-language quick entry like "Lunch 240 #lunch gpay" or "Cricket Share 1500 #share".
 */
export function parseQuickSplitInput(raw: string): ParsedQuickSplit {
  const trimmed = raw.trim();
  let working = trimmed;

  // Extract explicit #tag
  const tagMatch = working.match(/#([a-zA-Z0-9_-]+)/);
  let tag = tagMatch ? `#${tagMatch[1].toLowerCase()}` : '';
  if (tagMatch) {
    working = working.replace(tagMatch[0], ' ');
  }

  // Extract channel keyword
  let channel = 'GPay';
  for (const rule of CHANNEL_RULES) {
    const m = working.match(rule.pattern);
    if (m) {
      channel = rule.channel;
      working = working.replace(m[0], ' ');
      break;
    }
  }

  // Extract numeric amount (supports decimals and commas)
  const amountMatch = working.match(/(?:₹|rs\.?\s*)?(\d+(?:,\d+)*(?:\.\d{1,2})?)/i);
  const amount = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, '')) : 0;
  if (amountMatch) {
    working = working.replace(amountMatch[0], ' ');
  }

  // Clean common SMS boilerplate words
  const cleaned = working
    .replace(/\b(debited|credited|via|from|to|for|paid|spent|using|on|at|a\/c|acct|xx\d+)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const description = cleaned || working.replace(/\s+/g, ' ').trim() || trimmed;

  // Infer tag & category if not explicitly provided
  let category = 'General';
  for (const rule of KEYWORD_TAG_RULES) {
    if (rule.pattern.test(trimmed)) {
      if (!tag) tag = rule.tag;
      category = rule.category;
      break;
    }
  }

  if (!tag) tag = '#general';

  return {
    description,
    amount: Number.isFinite(amount) ? amount : 0,
    tag,
    channel,
    category,
  };
}

/**
 * Advances a YYYY-MM-DD date string by one month safely.
 */
export function advanceOneMonth(dateStr?: string): string {
  const base = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(`${dateStr}T00:00:00`) : new Date();
  const next = new Date(base);
  next.setMonth(next.getMonth() + 1);
  return next.toISOString().split('T')[0];
}
