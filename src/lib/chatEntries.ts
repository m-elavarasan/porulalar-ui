export const destinations = {
  expenses: ['Expenses', '/expenses'], income: ['Income', '/income'],
  lent: ['Money lent', '/borrows'], borrowed: ['Money borrowed', '/borrows'],
  investments: ['Investments', '/investments'], assets: ['Assets', '/goals'],
  goals: ['Goals', '/goals'], budgets: ['Monthly budgets', '/expenses'],
  recurringTransactions: ['Monthly expense', '/recurring'],
} as const;

export type Kind = keyof typeof destinations;
export interface Draft {
  kind: Kind; name: string; amount: string; date: string; category: string; method: string;
}
export function localDate(d = new Date()) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
const rules: [Kind,RegExp][] = [
  ['budgets',/\bbudget\b/i], ['goals',/\bgoal\b/i], ['assets',/\basset\b/i],
  ['lent',/\b(lent|lend|loaned)\b/i], ['borrowed',/\b(borrow|borrowed)\b/i],
  ['investments',/\b(invested|invest|investment)\b/i],
  ['recurringTransactions',/\b(recurring|every month|monthly expense)\b/i],
  ['income',/\b(income|salary|earned|received|credited|bonus|got paid)\b/i],
  ['expenses',/\b(spent|paid|expense|bought|debited|cost|spend|purchase)\b/i],
];
export function parseEntry(text: string, now = new Date()): Draft | string | null {
  let line = text.trim();
  if (/^(what|why|would|should|how|can|compare|summarize|show|when|where|is|will|do|did|am)\b/i.test(line) || line.endsWith('?')) return null;
  if (/\b(emi|chit|loan payment|card bill|transfer between|repay|settle)\b/i.test(line))
    return 'Open the matching loan, EMI, card, chit or account to record a payment against its balance.';
  const match = rules.find(([,r])=>r.test(line));
  if (!match && !/\d/.test(line)) return null;
  const kind = match?.[0] || 'expenses';
  const d = new Date(now);
  if (/\byesterday\b/i.test(line)) d.setDate(d.getDate()-1);
  const iso = line.match(/\b\d{4}-\d{2}-\d{2}\b/);
  const date = iso?.[0] || (kind==='goals' ? '' : localDate(d));
  line = line.replace(iso?.[0] || '', ' ').replace(/\b(today|yesterday)\b/ig,' ');
  const numbers = [...line.matchAll(/(?:₹|rs\.?|inr)?\s*([+-]?\d[\d,]*(?:\.\d+)?)(?:\s*(k|lakh|lakhs)\b)?/gi)];
  if (numbers.length!==1 || !/^(?:\d+|\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(numbers[0][1]))
    return 'Enter one positive amount per message. Use YYYY-MM-DD for a date.';
  const [raw, digits, unit] = numbers[0];
  const amount = Number(digits.replace(/,/g,'')) * (!unit ? 1 : /^k$/i.test(unit) ? 1000 : 100000);
  if (!(amount>0 && amount<1e13)) return 'Use a positive amount below ₹10,00,00,00,00,000.';
  const method = line.match(/\b(upi|cash|gpay|phonepe|bank transfer|credit card|debit card)\b/i)?.[0] || 'Other';
  const category = /\b(food|lunch|dinner|coffee|tea|swiggy|zomato|breakfast)\b/i.test(line)?'Food':
    /grocery|groceries/i.test(line)?'Groceries':/rent/i.test(line)?'Rent':
    /fuel|petrol|taxi|bus|uber|ola/i.test(line)?'Transport':/electricity|wifi|internet/i.test(line)?'Utilities':'Other';
  const name = line.replace(raw,' ').replace(method==='Other'?'':method,' ')
    .replace(/^(?:please\s+)?(?:i\s+)?(?:add|record|log|create|set)?\s*(?:a\s+)?/i,'')
    .replace(/\b(expense|paid|spent|spend|bought|received|earned|income|debited|credited|lent|lend|borrowed|borrow|invested|invest|investment|asset|budget|goal|recurring|every month|monthly expense|loaned|got paid)\b/ig,' ')
    .replace(/\b(of|for|at|via|on|from|to|in|by|using|towards)\b/gi,' ').replace(/\s+/g,' ').trim();
  return {kind,name,amount:String(amount),date,category:kind==='budgets'?name:category,method};
}

export function buildRecord(d: Draft) {
  const amount=Number(d.amount), name=d.name.trim(), date=d.date;
  if (!name || !/^\d+(\.\d{1,2})?$/.test(d.amount) || !(amount>0 && amount<1e13) || !date || localDate(new Date(date+'T12:00:00'))!==date)
    throw Error('Check the description, amount and date.');
  const category=d.category.trim() || 'Other';
  switch(d.kind) {
    case 'expenses': return {date, amount, description:name,category, paymentMethod:d.method,tags:['Chat']};
    case 'income': return {date,amount,source:name,description:name,recurring:false};
    case 'lent': case 'borrowed': return {date,amount,personName:name,transactionType:d.kind==='lent'?'Debit':'Credit',status:'Active',amountSettled:0};
    case 'investments': return {investmentName:name,investmentType:/fund|nifty|index/i.test(name)?'Mutual Fund':'Other',investedAmount:amount,currentValue:amount,startDate:date,lastUpdated:date,platform:'Other'};
    case 'assets': return {assetName:name,assetType:'Other',purchaseValue:amount,currentEstimatedValue:amount,purchaseDate:date};
    case 'goals': return {goalName:name,targetAmount:amount,currentAmount:0,targetDate:date};
    case 'budgets': return {category:name,limit:amount,month:Number(date.slice(5,7)),year:Number(date.slice(0,4))};
    case 'recurringTransactions': return {description:name,type:'expense',amount,category,schedule:'monthly',nextDueDate:date,active:true,sourceOrSubCategory:name};
  }
}
