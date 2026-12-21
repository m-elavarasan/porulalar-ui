export interface Expense {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  category: string;
  subCategory: string;
  amount: number;
  paymentMethod: string;
  description: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Income {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  source: string; // Salary, Business, Rent, Other
  amount: number;
  description: string;
  recurring: boolean;
  linkedBankId?: string;
  createdAt: string;
}

export interface Loan {
  id: string;
  userId: string;
  loanName: string;
  loanType: string;
  lenderName: string;
  borrowedAmount: number;
  interestRate: number; // percentage (e.g., 8.5)
  loanStartDate: string; // YYYY-MM-DD
  loanEndDate: string; // YYYY-MM-DD
  tenureMonths: number;
  emiAmount: number;
  totalInterestPayable: number;
  totalAmountPayable: number;
  amountPaidTillDate: number;
  principalOutstanding: number;
  remainingEMIs: number;
  nextDueDate: string; // YYYY-MM-DD
  prepayments: number;
  status: 'Active' | 'Closed';
  notes: string;
  processingFee?: number;
  autoPay?: boolean;
  autoPaySourceId?: string;
  createdAt: string;
}

export interface Chit {
  id: string;
  userId: string;
  chitName: string;
  organizer: string;
  totalChitValue: number;
  numberOfMembers: number;
  monthlyContribution: number;
  totalTenureMonths: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  amountPaidTillDate: number;
  installmentsPaid: number;
  installmentsRemaining: number;
  prizeTaken: boolean;
  prizeAmountReceived: number;
  prizeTakenMonth: number;
  discountReceived: number;
  expectedProfit: number;
  foremanCommission?: number;
  auctionDiscount?: number;
  dividendReceived?: number;
  winningMonth?: number;
  expectedPayout?: number;
  netProfit?: number;
  effectiveIrr?: number;
  nextDueDate: string; // YYYY-MM-DD
  status: 'Active' | 'Completed';
  notes: string;
  createdAt: string;
  isShared?: boolean;
  sharePartnerName?: string;
  mySharePercentage?: number;
  prizeTakenDate?: string;
  autoPay?: boolean;
  autoPaySourceId?: string;
  gapMonths?: number;
}

export interface ChitTransaction {
  id: string;
  chitId: string;
  transactionDate: string; // YYYY-MM-DD
  amount: number;
  type: 'Installment Paid' | 'Prize Received' | 'Bonus' | 'Adjustment';
}

export interface Investment {
  id: string;
  userId: string;
  investmentType: string; // Mutual Fund, Stocks, Gold, FD, RD, PPF, NPS, etc.
  investmentName: string;
  platform: string;
  investedAmount: number;
  currentValue: number;
  monthlyContribution: number;
  startDate: string; // YYYY-MM-DD
  lastUpdated: string; // YYYY-MM-DD
  gainLoss: number;
  returnPercentage: number;
  notes: string;
  isLiveTracked?: boolean;
  units?: number;
  schemeCode?: string;
  tickerSymbol?: string;
  isRecurringSip?: boolean;
  sipDate?: string;
  autoPay?: boolean;
  autoPaySourceId?: string;
}

export interface Asset {
  id: string;
  userId: string;
  assetName: string;
  assetType: string; // Agricultural Land, House, Gold, Vehicle, Bank Balance, Cash, etc.
  purchaseDate: string; // YYYY-MM-DD
  purchaseValue: number;
  currentEstimatedValue: number;
  appreciation: number;
  notes: string;
}

export interface Goal {
  id: string;
  userId: string;
  goalName: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  progress: number; // percentage (e.g., 45)
  notes: string;
}

export interface Budget {
  id: string;
  userId: string;
  category: string;
  limit: number;
  month: number; // 1-12
  year: number; // YYYY
}

export interface RecurringTransaction {
  id: string;
  userId: string;
  type: 'expense' | 'income';
  amount: number;
  schedule: 'daily' | 'weekly' | 'monthly' | 'yearly';
  category: string; // Category for expense, Source for income
  sourceOrSubCategory: string; // Sub-category for expense
  description: string;
  nextDueDate: string; // YYYY-MM-DD
  lastProcessedDate: string | null; // YYYY-MM-DD
  active: boolean;
}

export interface NetWorthSnapshot {
  id: string;
  userId: string;
  monthYear: string; // YYYY-MM
  assetsValue: number;
  investmentsValue: number;
  liabilitiesValue: number;
  netWorth: number;
  createdAt: string;
}

export interface Bank {
  id: string;
  userId: string;
  bankName: string;
  accountType: string;
  accountNumber?: string;
  currentBalance: number;
  minimumBalance?: number;
  availableBalance?: number;
  emergencyBalance?: number;
  autoPayEnabled?: boolean;
  balanceSource?: 'Manual' | 'Gmail' | 'Bank API';
  confidenceScore?: number;
  lastUpdatedSource?: string;
  isPrimary: boolean;
  createdAt: string;
}

export interface Card {
  id: string;
  userId: string;
  cardName: string;
  cardType: 'Credit' | 'Debit';
  cardNumber: string; // Last 4 digits
  expiryDate: string; // MM/YY
  bankName: string;
  creditLimit?: number; // For credit cards
  currentOutstanding?: number; // For credit cards
  statementBalance?: number; // Generated bill amount
  minimumDue?: number;
  fullPaymentAmount?: number;
  availableLimit?: number;
  utilizationRate?: number;
  statementDate?: string; // Day 1-31
  dueDate?: string; // Day 1-31 or YYYY-MM-DD
  status: 'Active' | 'Blocked' | 'Closed';
  autoPay?: boolean;
  autoPaySourceId?: string;
  createdAt: string;
}

export type BankAccount = Bank;
export type CreditCard = Card;

export interface Borrow {
  id: string;
  userId: string;
  personName: string;
  amount: number;
  amountSettled?: number;
  transactionType: 'Credit' | 'Debit';
  linkedBankId: string;
  date: string;
  status: 'Active' | 'Settled';
  notes?: string;
  createdAt: string;
}

export interface EMI {
  id: string;
  userId: string;
  itemName: string;
  lenderName: string;
  financier?: string;
  emiAmount: number;
  totalAmount?: number;
  totalEMIs?: number;
  totalMonths?: number;
  paidEMIs?: number;
  monthsPaid?: number;
  startDate?: string;
  nextDueDate: string;
  processingFee?: number;
  status: 'Active' | 'Completed';
  autoPay?: boolean;
  autoPaySourceId?: string;
  createdAt: string;
}

// ---------- V2 CASH FLOW & CFO ENGINES ----------

export interface MonthlyCashFlowSummary {
  totalMonthlyIncome: number;
  salaryIncome: number;
  businessIncome: number;
  rentalIncome: number;
  otherIncome: number;
  totalFixedObligations: number;
  loanEmiObligations: number;
  itemEmiObligations: number;
  sipObligations: number;
  chitObligations: number;
  creditCardDues: number;
  recurringBills: number;
  remainingCash: number;
  emergencyBuffer: number;
  expectedSurplus: number;
  investmentCapacity: number;
  moneyRequiredNext7Days: number;
  moneyRequiredNext30Days: number;
  totalLiquidBankBalance: number;
  safeToSpend: number;
  expectedCashAfterSalary: number;
  emergencyReserve: number;
  cashRunwayMonths: number;
  monthlyBurn: number;
  financialStabilityScore: number;
}

export interface DecisionRecommendation {
  id: string;
  category: 'DEBT_REDUCTION' | 'CHIT_OPTIMIZATION' | 'CREDIT_HEALTH' | 'INVESTMENT_GROWTH' | 'CASH_FLOW';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  actionSummary: string;
  explainableReason: string;
  impactAmount: number;
  impactMetric: string;
  scoreGain: number;
  confidenceScore: number;
  actionRoute: string;
  steps: string[];
}

export interface ChitLoanComparisonResult {
  chitId: string;
  chitName: string;
  loanId: string;
  loanName: string;
  prizePayout: number;
  currentLoanPrincipal: number;
  loanInterestRate: number;
  remainingTenureMonths: number;
  newPrincipalAfterPay: number;
  interestSaved: number;
  tenureMonthsReduced: number;
  remainingChitPayable: number;
  netFinancialBenefit: number;
  recommendation: 'TAKE_CHIT_NOW' | 'WAIT' | 'NEUTRAL';
  recommendationScore: number;
  confidenceScore: number;
  reasoning: string[];
}

export interface LoanPrepaymentResult {
  originalInterest: number;
  newInterest: number;
  interestSaved: number;
  originalTenure: number;
  newTenure: number;
  tenureReduced: number;
  originalEmi: number;
  newEmi: number;
  emiReduced: number;
}

export interface SIPGrowthResult {
  totalInvested: number;
  estimatedGains: number;
  futureValue: number;
  wealthMultiplier: number;
}

export interface Recommendation {
  id: string;
  userId: string;
  type: 'DEBT_OPTIMIZATION' | 'IDLE_CASH' | 'GOAL_SHORTFALL' | 'ALLOCATION_RISK' | 'LIQUIDITY_RISK' | 'TAX_EFFICIENCY';
  title: string;
  description: string;
  reason: string;
  impact: string;
  impactAmount: number;
  impactMetric: string;
  confidence: number; // 0-100
  urgency: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  estimatedBenefit: number;
  relatedGoalId?: string;
  relatedEntityId?: string;
  suggestedAction: string;
  actionRoute: string;
  simulationType?: string;
  steps?: string[];
  status: 'NEW' | 'VIEWED' | 'SIMULATED' | 'ACCEPTED' | 'DISMISSED' | 'COMPLETED';
  createdAt?: string;
  updatedAt?: string;
}

export interface FinancialSnapshot {
  monthlyExpenses: number;
  netWorth: number;
  liquidCash: number;
  investmentsValue: number;
  assetsValue: number;
  totalAssets: number;
  totalLiabilities: number;
  activeLoansTotal: number;
  activeCardsOutstanding: number;
  activeEmisOutstanding: number;
  monthlyIncome: number;
  monthlyFixedObligations: number;
  monthlyFreeCashFlow: number;
  emergencyBufferRequired: number;
  emergencyBufferActual: number;
  investableCapital: number;
  cashRunwayMonths: number;
  debtToIncomeRatio: number;
  savingsRatePercentage: number;
  netWorthGrowthPct: number;
}

export interface HealthDimension {
  name: string;
  score: number;
  rating: 'Excellent' | 'Good' | 'Fair' | 'At Risk' | 'Critical';
  diagnosis: string;
  impactOnScore: string;
}

export interface FinancialHealthReport {
  overallScore: number;
  overallRating: 'Excellent' | 'Good' | 'Fair' | 'Needs Attention' | 'Critical';
  headline: string;
  summaryDiagnosis: string;
  dimensions: HealthDimension[];
  keyRiskCount: number;
  keyOppCount: number;
}

export interface GoalProjectionSummary {
  goals: Goal[];
  totalTargetAmount: number;
  totalCurrentAmount: number;
  totalMonthlySip: number;
  onTrackCount: number;
  atRiskCount: number;
  offTrackCount: number;
  achievedCount: number;
}

export interface WealthOverviewData {
  snapshot: FinancialSnapshot;
  health: FinancialHealthReport;
  goals: GoalProjectionSummary;
  recommendations: Recommendation[];
}

export interface DebtVsInvestOption {
  name: string;
  description: string;
  endingWealth: number;
  interestSaved: number;
  investmentGains: number;
  netBenefit: number;
}

export interface DebtVsInvestResult {
  loanInterestRate: number;
  expectedReturnRate: number;
  surplusAmount: number;
  timeHorizonYears: number;
  optionA_Prepay: DebtVsInvestOption;
  optionB_Invest: DebtVsInvestOption;
  optionC_Split: DebtVsInvestOption;
  winnerOption: string;
  explainableVerdict: string;
  confidenceScore: number;
}

export interface PurchaseAffordabilityResult {
  itemName: string;
  status: 'AFFORDABLE' | 'STRETCHED' | 'UNSAFE';
  estimatedMonthlyEmi: number;
  postPurchaseBuffer: number;
  postPurchaseCashflow: number;
  affordabilityScore: number;
  explainableReason: string;
  actionSteps: string[];
}

export interface IncomeChangeResult {
  monthlyIncrement: number;
  annualIncrement: number;
  addedWealth10Yr: number;
  acceleratedYearsTo50L: number;
  explainableVerdict: string;
}

