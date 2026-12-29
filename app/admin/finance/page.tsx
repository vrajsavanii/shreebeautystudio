'use client';

import { useState, useMemo, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Plus,
  Search,
  Calendar,
  DollarSign,
  TrendingDown,
  TrendingUp,
  Receipt,
  ShoppingBag,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Landmark,
  Building2,
  Package,
  FileText,
  User,
  Users,
  PieChart as PieIcon,
  BarChart3,
  RefreshCw,
  Printer,
  MessageCircle,
  Eye,
  Pencil,
  Trash2,
  Phone,
  Filter,
  CheckCircle2,
  Clock,
  ChevronRight,
  X,
  CreditCard,
  Banknote,
  Send,
  Download,
  AlertCircle,
  Sparkles,
  Scale,
  Calculator,
} from 'lucide-react';
import { useSalonStore } from '@/lib/store';
import { scheduleSave } from '@/lib/sync';
import { uid, todayISO, money, fmtDate, fmtExpiry, formatEstimateNo } from '@/lib/utils';
import { computePurchaseAccounting } from '@/lib/purchase-accounting';
import {
  Invoice,
  InvoiceLine,
  Purchase,
  Expense,
  PaymentVoucher,
  Customer,
  Supplier,
  InventoryItem,
  BankAccount,
  SalonData,
} from '@/types/salon';
import Modal from '@/components/ui/Modal';
import InvoiceReceiptModal from '@/components/billing/InvoiceReceiptModal';
import { useToast } from '@/components/ui/Toast';
import { format, isToday, isThisMonth, parseISO } from 'date-fns';
import { getPaymentOptions, getDefaultPaymentOption, getPaymentOptionIcon } from '@/lib/payments';

type TabType =
  | 'transactions'
  | 'advances'
  | 'parties'
  | 'invoices'
  | 'purchases'
  | 'rojmel'
  | 'reports';

type TxTypeFilter =
  | 'All'
  | 'Sale'
  | 'Purchase'
  | 'Payment In'
  | 'Payment Out'
  | 'Expense';

type TimeFilter = 'all' | 'today' | 'month';

interface UnifiedTransaction {
  id: string;
  date: string;
  type: 'Sale' | 'Purchase' | 'Payment In' | 'Payment Out' | 'Expense';
  billNo: string;
  partyName: string;
  partyMobile?: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentMode: string;
  status: 'Paid' | 'Partial' | 'Unpaid' | 'Completed';
  category?: string;
  notes?: string;
  itemsCount?: number;
  rawItem: any;
}

const EXPENSE_CATEGORIES = [
  'Staff Tea & Refreshments',
  'Electricity & Utilities',
  'Rent',
  'Laundry & Towels',
  'Housekeeping & Cleaning',
  'Marketing & Ads',
  'Salon Maintenance',
  'Staff Bonus / Incentives',
  'Other Expense',
] as const;

export default function FinanceAccountingPage() {
  const { data, updateData } = useSalonStore();
  const { toast } = useToast();

  // Active Main Tab
  const [activeTab, setActiveTab] = useState<TabType>('transactions');

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TxTypeFilter>('All');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [customerKhataFilter, setCustomerKhataFilter] = useState<'due' | 'all'>('due');
  const [supplierKhataFilter, setSupplierKhataFilter] = useState<'due' | 'all'>('due');
  const [advanceFilter, setAdvanceFilter] = useState<'all' | 'active' | 'converted'>('active');

  // Modals
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [paymentInModalOpen, setPaymentInModalOpen] = useState(false);
  const [paymentOutModalOpen, setPaymentOutModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [totalBalanceModalOpen, setTotalBalanceModalOpen] = useState(false);

  // Receipt Modal
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [viewPurchase, setViewPurchase] = useState<any | null>(null);

  // Edit Transaction Modal
  const [editTxModalOpen, setEditTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<UnifiedTransaction | null>(null);
  const [editForm, setEditForm] = useState({
    partyName: '',
    partyMobile: '',
    date: todayISO(),
    totalAmount: 0,
    paidAmount: 0,
    balanceDue: 0,
    paymentMode: 'Cash',
    notes: '',
    category: '',
    supplierInvoice: '',
  });

  // Daily Cashbook Date & Filters
  const [rojmelDate, setRojmelDate] = useState(todayISO());
  const [rojmelModeFilter, setRojmelModeFilter] = useState<'all' | 'cash' | 'online' | 'bank'>('all');
  const [rojmelSearch, setRojmelSearch] = useState('');

  // Auto-open requested modal if ?new=... is in URL
  const searchParams = useSearchParams();
  useEffect(() => {
    const action = searchParams?.get('new');
    if (action === 'expense' || action === '1') {
      setExpenseModalOpen(true);
      setActiveTab('rojmel');
    } else if (action === 'sale') {
      setSaleModalOpen(true);
    } else if (action === 'in' || action === 'paymentin') {
      setPaymentInModalOpen(true);
    } else if (action === 'out' || action === 'paymentout') {
      setPaymentOutModalOpen(true);
    } else if (action === 'purchase') {
      setPurchaseModalOpen(true);
    }
  }, [searchParams]);

  // Auto-reconcile and fix any legacy double-deducted invoices on load
  useEffect(() => {
    let hasChanges = false;
    const updatedInvoices = (data?.invoices || []).map((inv) => {
      const total = Number(inv.total || 0);
      const adv = Number(inv.advance || 0);
      const paid = Number(inv.paid || 0);
      const bal = Number(inv.balance || 0);

      const cleanInvCustomer = (inv.customer || '').replace(/^Z\d{2}\s+/i, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase().trim();
      const cleanInvMobile = (inv.mobile || '').replace(/\D/g, '').slice(-10);

      const linkedBridal = (data?.bridal || []).find((b) => {
        if (b.id && inv.bridalBookingId && b.id === inv.bridalBookingId) return true;
        const cleanBName = (b.name || '').replace(/^Z\d{2}\s+/i, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase().trim();
        const cleanBMobile = (b.mobile || '').replace(/\D/g, '').slice(-10);
        if (cleanInvMobile && cleanBMobile && cleanInvMobile === cleanBMobile) return true;
        if (cleanInvCustomer && cleanBName && cleanInvCustomer === cleanBName) return true;
        return false;
      });

      if (linkedBridal) {
        const bridalAdv = Number(linkedBridal.advance || 0);
        const bridalTotal = Number(linkedBridal.package || linkedBridal.totalAmount || total);
        const bridalBal = linkedBridal.balance !== undefined ? Number(linkedBridal.balance) : Math.max(0, bridalTotal - bridalAdv);
        if (inv.advance !== bridalAdv || inv.balance !== bridalBal || inv.paid !== 0) {
          hasChanges = true;
          return {
            ...inv,
            bridalBookingId: linkedBridal.id,
            total: bridalTotal,
            advance: bridalAdv,
            paid: 0,
            balance: bridalBal,
          };
        }
      } else if (adv > 0 && paid > 0 && (paid === adv || bal === total - adv * 2)) {
        hasChanges = true;
        return {
          ...inv,
          advance: adv,
          paid: 0,
          balance: Math.max(0, total - adv),
        };
      }
      return inv;
    });

    if (hasChanges) {
      updateData((d) => ({
        ...d,
        invoices: updatedInvoices,
      }));
      scheduleSave();
    }
  }, [data?.invoices, data?.bridal]);

  // ── Form States ─────────────────────────────────────────────────────────────

  // Active Payment Modes configured in Studio Settings (+ custom Bank Accounts)
  const defaultFinanceMode = getDefaultPaymentOption(data?.settings?.payments);
  const paymentModes = useMemo(() => {
    const bankNames = (data?.bankAccounts || []).map((b: BankAccount) => b.name);
    return getPaymentOptions(data?.settings?.payments, bankNames);
  }, [data?.settings?.payments, data?.bankAccounts]);

  // Quick Sale Form
  const [saleForm, setSaleForm] = useState({
    customer: '',
    mobile: '',
    serviceName: '',
    total: '',
    paid: '',
    mode: defaultFinanceMode,
    notes: '',
  });

  // Quick Purchase Form
  const [purchaseForm, setPurchaseForm] = useState({
    supplierId: '',
    supplierName: '',
    supplierInvoice: '',
    productName: '',
    qty: '1',
    rate: '',
    paid: '',
    mode: defaultFinanceMode,
    notes: '',
  });

  // Payment In Form
  const [paymentInForm, setPaymentInForm] = useState({
    partyType: 'Customer' as 'Customer' | 'Supplier',
    partyId: '',
    partyName: '',
    partyMobile: '',
    amount: '',
    mode: defaultFinanceMode,
    referenceNo: '',
    notes: '',
  });

  // Payment Out Form
  const [paymentOutForm, setPaymentOutForm] = useState({
    partyType: 'Supplier' as 'Customer' | 'Supplier',
    partyId: '',
    partyName: '',
    partyMobile: '',
    amount: '',
    mode: defaultFinanceMode,
    referenceNo: '',
    notes: '',
  });

  // Expense Form
  const [expenseForm, setExpenseForm] = useState({
    category: 'Staff Tea & Refreshments',
    amount: '',
    paidTo: '',
    mode: defaultFinanceMode,
    notes: '',
  });

  // Party Form
  const [partyForm, setPartyForm] = useState({
    type: 'Customer' as 'Customer' | 'Supplier',
    name: '',
    mobile: '',
    openingBalance: '',
    openingType: 'To Receive' as 'To Receive' | 'To Pay',
    address: '',
    gstin: '',
  });

  // Bank Form
  const [bankForm, setBankForm] = useState({
    name: '',
    accountNo: '',
    ifsc: '',
    branch: '',
    upiId: '',
    openingBalance: '',
  });

  // ── Unified Transactions Compiler ──────────────────────────────────────────
  const unifiedTransactions = useMemo<UnifiedTransaction[]>(() => {
    const list: UnifiedTransaction[] = [];

    // 1. Invoices (Sales)
    (data.invoices || []).forEach((inv) => {
      const total = Number(inv.total || 0);
      let adv = Number(inv.advance || 0);
      let rawPaid = Number(inv.paid || 0);
      let balance = Number(inv.balance !== undefined ? inv.balance : total - adv - rawPaid);

      const cleanInvCustomer = (inv.customer || '').replace(/^Z\d{2}\s+/i, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase().trim();
      const cleanInvMobile = (inv.mobile || '').replace(/\D/g, '').slice(-10);

      // Check if linked bridal booking exists to verify real advance & balance
      const linkedBridal = (data.bridal || []).find((b) => {
        if (b.id && inv.bridalBookingId && b.id === inv.bridalBookingId) return true;
        const cleanBName = (b.name || '').replace(/^Z\d{2}\s+/i, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase().trim();
        const cleanBMobile = (b.mobile || '').replace(/\D/g, '').slice(-10);
        if (cleanInvMobile && cleanBMobile && cleanInvMobile === cleanBMobile) return true;
        if (cleanInvCustomer && cleanBName && cleanInvCustomer === cleanBName) return true;
        return false;
      });

      if (linkedBridal) {
        const bridalAdv = Number(linkedBridal.advance || 0);
        const bridalTotal = Number(linkedBridal.package || linkedBridal.totalAmount || total);
        const bridalBal = linkedBridal.balance !== undefined ? Number(linkedBridal.balance) : Math.max(0, bridalTotal - bridalAdv);
        adv = bridalAdv;
        balance = bridalBal;
        rawPaid = 0;
      } else if (
        adv > 0 &&
        (rawPaid === adv || balance === total - adv * 2)
      ) {
        rawPaid = 0;
        balance = Math.max(0, total - adv);
      }

      const effectiveBalance = Math.max(0, balance);
      const paid = Math.max(0, total - effectiveBalance);
      let status: 'Paid' | 'Partial' | 'Unpaid' = 'Unpaid';
      if (effectiveBalance <= 0) status = 'Paid';
      else if (paid > 0) status = 'Partial';

      list.push({
        id: `sale-${inv.id}`,
        date: inv.date || todayISO(),
        type: 'Sale',
        billNo: inv.no,
        partyName: inv.customer || 'Walk-in Client',
        partyMobile: inv.mobile || '',
        totalAmount: total,
        paidAmount: paid,
        balanceDue: effectiveBalance,
        paymentMode: inv.mode || 'Cash',
        status,
        itemsCount: (inv.lines || []).length,
        notes: (inv.lines || []).map((i: InvoiceLine) => i.name).join(', '),
        rawItem: inv,
      });
    });

    // 2. Purchases
    (data.purchases || []).forEach((pur) => {
      const total = Number(pur.total || 0);
      const paid = Number(pur.paid || 0);
      const balance = Math.max(0, total - paid);
      let status: 'Paid' | 'Partial' | 'Unpaid' = 'Unpaid';
      if (balance <= 0) status = 'Paid';
      else if (paid > 0) status = 'Partial';

      list.push({
        id: `pur-${pur.id}`,
        date: pur.date || todayISO(),
        type: 'Purchase',
        billNo: pur.no || pur.supplierInvoice || 'PO-NEW',
        partyName: pur.supplier || 'Vendor',
        totalAmount: total,
        paidAmount: paid,
        balanceDue: balance,
        paymentMode: pur.mode || 'Cash',
        status,
        itemsCount: (pur.lines || []).length,
        notes: (pur.lines || []).map((l) => l.name).join(', '),
        rawItem: pur,
      });
    });

    // 3. Payment Vouchers
    (data.vouchers || []).forEach((v: PaymentVoucher) => {
      list.push({
        id: `voucher-${v.id}`,
        date: v.date || todayISO(),
        type: v.type === 'Payment-In' ? 'Payment In' : 'Payment Out',
        billNo: v.voucherNo,
        partyName: v.partyName,
        partyMobile: v.partyMobile,
        totalAmount: Number(v.amount || 0),
        paidAmount: Number(v.amount || 0),
        balanceDue: 0,
        paymentMode: v.mode || 'Cash',
        status: 'Completed',
        notes: v.notes || v.referenceNo || '',
        rawItem: v,
      });
    });

    // 4. Expenses
    (data.expenses || []).forEach((exp) => {
      list.push({
        id: `exp-${exp.id}`,
        date: exp.date || todayISO(),
        type: 'Expense',
        billNo: exp.expenseNo || 'EXP',
        partyName: exp.paidTo || exp.category,
        totalAmount: Number(exp.amount || 0),
        paidAmount: Number(exp.amount || 0),
        balanceDue: 0,
        paymentMode: exp.mode || 'Cash',
        status: 'Completed',
        category: exp.category,
        notes: exp.notes || '',
        rawItem: exp,
      });
    });

    // Sort newest date first
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [data.invoices, data.purchases, data.vouchers, data.expenses, data.bridal, data.appointments]);

  // ── Unified Supplier Payables (Opening + Bills - Direct Paid - Payment-Out Vouchers) ──
  const purchaseAccounting = useMemo(
    () => computePurchaseAccounting(data.purchases || [], data.suppliers || [], data.vouchers || []),
    [data.purchases, data.suppliers, data.vouchers]
  );

  // ── KPI Metrics Calculations ───────────────────────────────────────────────
  const metrics = useMemo(() => {
    let receivables = 0;
    const dueCustomers = new Set<string>();

    (data.invoices || []).forEach((inv) => {
      const bal = Number(inv.balance || 0);
      if (bal > 0) {
        receivables += bal;
        if (inv.customer) dueCustomers.add(inv.customer);
      }
    });

    (data.customers || []).forEach((c) => {
      if (c.openingBalance && c.openingBalanceType === 'To Receive') {
        receivables += Number(c.openingBalance);
        dueCustomers.add(c.name);
      }
    });

    const payables = purchaseAccounting.totalDue;

    // Cash & Bank In/Out Calculation
    let cashIn = 0;
    let cashOut = 0;
    let bankIn = 0;
    let bankOut = 0;
    let bankUpiBalance = 0;

    // Sales
    (data.invoices || []).forEach((inv) => {
      const total = Number(inv.total || 0);
      const adv = Number(inv.advance || 0);
      const rawPaid = Number(inv.paid || 0);
      const bal =
        inv.balance !== undefined
          ? Math.max(0, Number(inv.balance))
          : Math.max(0, total - adv - rawPaid);
      const actualPaid = Math.max(0, total - bal);
      const mode = (inv.mode || 'Cash').toLowerCase();
      if (mode.includes('cash')) {
        cashIn += actualPaid;
      } else {
        bankIn += actualPaid;
        bankUpiBalance += actualPaid;
      }
    });

    // Payment Vouchers
    (data.vouchers || []).forEach((v: PaymentVoucher) => {
      const amt = Number(v.amount || 0);
      const mode = (v.mode || 'Cash').toLowerCase();
      if (v.type === 'Payment-In') {
        if (mode.includes('cash')) cashIn += amt;
        else {
          bankIn += amt;
          bankUpiBalance += amt;
        }
      } else {
        if (mode.includes('cash')) cashOut += amt;
        else {
          bankOut += amt;
          bankUpiBalance -= amt;
        }
      }
    });

    // Purchases
    (data.purchases || []).forEach((p) => {
      const paid = Number(p.paid || 0);
      const mode = (p.mode || 'Cash').toLowerCase();
      if (mode.includes('cash')) cashOut += paid;
      else {
        bankOut += paid;
        bankUpiBalance -= paid;
      }
    });

    // Expenses
    (data.expenses || []).forEach((e) => {
      const amt = Number(e.amount || 0);
      const mode = (e.mode || 'Cash').toLowerCase();
      if (mode.includes('cash')) cashOut += amt;
      else {
        bankOut += amt;
        bankUpiBalance -= amt;
      }
    });

    // Advance Payments tracking (Appointments & Bridal)
    let activeAdvances = 0;
    let totalAdvancesCollected = 0;
    let activeAdvanceCount = 0;
    let activeBalanceDue = 0;
    let activeTotalDeal = 0;
    const advanceItems: {
      id: string;
      bookingType: 'Appointment' | 'Bridal';
      customer: string;
      mobile: string;
      service: string;
      date: string;
      advance: number;
      totalPrice: number;
      balance: number;
      mode: string;
      isConverted: boolean;
      invoiceId?: string;
      status: string;
      raw: any;
    }[] = [];

    (data.appointments || []).forEach((a) => {
      const adv = Number(a.advance || 0);
      if (adv > 0 && a.status !== 'Cancelled') {
        totalAdvancesCollected += adv;
        const isConverted = !!(
          a.invoiceId ||
          a.workStatus === 'Billed' ||
          a.status === 'Completed' ||
          (data.invoices || []).some(
            (i) =>
              i.appointmentId === a.id ||
              (i.customer &&
                i.customer.toLowerCase().trim() === (a.customer || '').toLowerCase().trim() &&
                i.date === a.date)
          )
        );
        const apptPrice = Number(a.price || 0);
        const apptBal = Math.max(0, apptPrice - adv);
        if (!isConverted) {
          activeAdvances += adv;
          activeAdvanceCount++;
          activeBalanceDue += apptBal;
          activeTotalDeal += apptPrice;
        }
        advanceItems.push({
          id: `appt-adv-${a.id}`,
          bookingType: 'Appointment',
          customer: a.customer || 'Customer',
          mobile: a.mobile || '',
          service: a.service || 'Service',
          date: a.date || todayISO(),
          advance: adv,
          totalPrice: apptPrice,
          balance: apptBal,
          mode: a.advanceMode || 'Cash',
          isConverted,
          invoiceId: a.invoiceId,
          status: isConverted ? 'Converted to Sale' : (a.workStatus || a.status || 'Active'),
          raw: a,
        });

        // Advances are only added to cashIn/bankIn after an invoice/bill is created (per user requirement)
      }
    });

    (data.bridal || []).forEach((b) => {
      const adv = Number(b.advance || 0);
      if (adv > 0 && b.status !== 'Cancelled') {
        totalAdvancesCollected += adv;
        const isConverted = !!(
          b.invoiceId ||
          b.isCompleted ||
          (data.invoices || []).some(
            (i) =>
              i.bridalBookingId === b.id ||
              (i.customer &&
                i.customer.toLowerCase().trim() === (b.name || '').toLowerCase().trim())
          )
        );
        const bridalPrice = Number(b.package || b.totalAmount || 0);
        const bridalBal = Math.max(0, bridalPrice - adv);
        if (!isConverted) {
          activeAdvances += adv;
          activeAdvanceCount++;
          activeBalanceDue += bridalBal;
          activeTotalDeal += bridalPrice;
        }
        advanceItems.push({
          id: `bridal-adv-${b.id}`,
          bookingType: 'Bridal',
          customer: b.name || 'Bride',
          mobile: b.mobile || '',
          service: `${b.packageType || 'Bridal'} — ${b.packageName || 'Package'}`,
          date: b.weddingDate || b.date || todayISO(),
          advance: adv,
          totalPrice: bridalPrice,
          balance: bridalBal,
          mode: b.advanceAccount || 'Cash',
          isConverted,
          invoiceId: b.invoiceId,
          status: isConverted ? 'Converted to Sale' : 'Active',
          raw: b,
        });

        // Advances are only added to cashIn/bankIn after an invoice/bill is created (per user requirement)
      }
    });

    const cashInHand = Math.max(0, cashIn - cashOut);
    const safeBankBalance = Math.max(0, bankUpiBalance);

    // Sales Today & This Month
    const today = todayISO();
    let todaySales = 0;
    let thisMonthSales = 0;

    (data.invoices || []).forEach((inv) => {
      const total = Number(inv.total || 0);
      if (inv.date === today) {
        todaySales += total;
      }
      try {
        if (isThisMonth(parseISO(inv.date))) {
          thisMonthSales += total;
        }
      } catch {}
    });

    // Stock Valuation
    let stockValuation = 0;
    (data.inventory || []).forEach((p: InventoryItem) => {
      const qty = Number(p.stock || 0);
      const cost = Number(p.buy || p.sell || 0);
      stockValuation += qty * cost;
    });

    // Total Balance = Ready Liquid Cash + Bank (Net in Hand)
    const totalLiquidBalance = cashInHand + safeBankBalance;
    const totalBalance = totalLiquidBalance;

    // Net Position = (Cash + Bank + Stock Valuation + Receivables) - Payables
    const netPosition = (totalLiquidBalance + stockValuation + receivables) - payables;
    const netBalance = netPosition;

    return {
      receivables,
      dueCustomerCount: dueCustomers.size,
      payables,
      dueSupplierCount: purchaseAccounting.dueSupplierCount,
      activeAdvances,
      activeAdvanceCount,
      activeBalanceDue,
      activeTotalDeal,
      totalAdvancesCollected,
      advanceItems,
      cashInHand,
      bankUpiBalance: safeBankBalance,
      totalLiquidBalance,
      totalBalance,
      netPosition,
      netBalance,
      totalCashIn: cashIn,
      totalCashOut: cashOut,
      totalBankIn: bankIn,
      totalBankOut: bankOut,
      totalInflow: cashIn + bankIn,
      totalOutflow: cashOut + bankOut,
      todaySales,
      thisMonthSales,
      stockValuation,
    };
  }, [
    data.invoices,
    data.customers,
    data.purchases,
    data.suppliers,
    data.vouchers,
    data.expenses,
    data.inventory,
    data.appointments,
    data.bridal,
    purchaseAccounting,
  ]);

  // ── Filtered Advances Memo ──────────────────────────────────────────────────
  const filteredAdvances = useMemo(() => {
    return (metrics.advanceItems || []).filter((item) => {
      if (advanceFilter === 'active' && item.isConverted) return false;
      if (advanceFilter === 'converted' && !item.isConverted) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const mName = item.customer.toLowerCase().includes(q);
        const mMob = item.mobile.includes(q);
        const mSvc = item.service.toLowerCase().includes(q);
        if (!mName && !mMob && !mSvc) return false;
      }
      return true;
    });
  }, [metrics.advanceItems, advanceFilter, search]);

  // ── Parties List with Balance Calculation & Filter ─────────────────────────
  const customerListWithBalance = useMemo(() => {
    const list = (data.customers || []).map((c) => {
      let balance = 0;
      (data.invoices || []).forEach((inv) => {
        if (inv.customer === c.name || (c.mobile && inv.mobile === c.mobile)) {
          balance += Number(inv.balance || 0);
        }
      });
      if (c.openingBalance && c.openingBalanceType === 'To Receive') {
        balance += Number(c.openingBalance);
      }
      return { ...c, balance };
    });

    // Sort highest balance first
    list.sort((a, b) => b.balance - a.balance);

    if (customerKhataFilter === 'due') {
      return list.filter((c) => c.balance > 0);
    }
    return list;
  }, [data.customers, data.invoices, customerKhataFilter]);

  const supplierListWithBalance = useMemo(() => {
    const list = (data.suppliers || []).map((s) => {
      const balance = purchaseAccounting.dueBySupplierKey[s.id] ?? 0;
      return { ...s, balance };
    });

    // Sort highest balance first
    list.sort((a, b) => b.balance - a.balance);

    if (supplierKhataFilter === 'due') {
      return list.filter((s) => s.balance > 0);
    }
    return list;
  }, [data.suppliers, purchaseAccounting, supplierKhataFilter]);

  // ── Filtered Transactions ──────────────────────────────────────────────────
  const filteredTransactions = useMemo(() => {
    return unifiedTransactions.filter((tx) => {
      // Type Filter
      if (typeFilter !== 'All' && tx.type !== typeFilter) return false;

      // Time Filter
      if (timeFilter === 'today') {
        if (tx.date !== todayISO()) return false;
      } else if (timeFilter === 'month') {
        try {
          if (!isThisMonth(parseISO(tx.date))) return false;
        } catch {
          return false;
        }
      }

      // Search Query
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchBill = tx.billNo.toLowerCase().includes(q);
        const matchParty = tx.partyName.toLowerCase().includes(q);
        const matchNotes = (tx.notes || '').toLowerCase().includes(q);
        const matchMobile = (tx.partyMobile || '').includes(q);
        if (!matchBill && !matchParty && !matchNotes && !matchMobile) return false;
      }

      return true;
    });
  }, [unifiedTransactions, typeFilter, timeFilter, search]);

  // ── Rojmel (Daily Cashbook / Day Book) Comprehensive Calculations ───────────
  const rojmelData = useMemo(() => {
    const d = rojmelDate;

    interface RojmelEntry {
      id: string;
      type: 'sale' | 'voucher-in' | 'appt-advance' | 'bridal-advance' | 'expense' | 'purchase' | 'voucher-out';
      direction: 'in' | 'out';
      title: string;
      subtitle: string;
      amount: number;
      mode: string;
      time?: string;
      category?: string;
      refNo?: string;
    }

    const allInList: RojmelEntry[] = [];
    const allOutList: RojmelEntry[] = [];

    // 1. Invoices / Sales (Bill Receipts)
    (data.invoices || []).forEach((inv) => {
      if (inv.date === d) {
        const paid = Number(inv.paid !== undefined ? inv.paid : (inv.total - (inv.balance || 0)));
        if (paid > 0) {
          allInList.push({
            id: `inv-${inv.id}`,
            type: 'sale',
            direction: 'in',
            title: `Bill #${inv.no || 'INV'} — ${inv.customer || 'Walk-in Client'}`,
            subtitle: (inv.lines || []).map((i: InvoiceLine) => i.name).join(', ') || 'Salon Services & Products',
            amount: paid,
            mode: inv.mode || 'Cash',
            time: (inv as any).time || '12:00',
            refNo: inv.no,
          });
        }
      }
    });

    // 2. Payment-In Vouchers (Customer Receipts & Settlements)
    (data.vouchers || []).forEach((v: PaymentVoucher) => {
      if (v.date === d && (v.type === 'Payment-In' || (v as any).type === 'Income')) {
        allInList.push({
          id: `v-in-${v.id}`,
          type: 'voucher-in',
          direction: 'in',
          title: `Receipt — ${v.partyName || 'Customer'}`,
          subtitle: v.notes || v.referenceNo || 'Payment Received',
          amount: Number(v.amount || 0),
          mode: v.mode || 'Cash',
          refNo: v.referenceNo,
        });
      }
    });

    // 3. Appointment Advances (Direct bookings on that date without duplicated invoice)
    (data.appointments || []).forEach((a) => {
      const isToday = a.date === d;
      const adv = Number(a.advance || 0);
      if (isToday && adv > 0 && a.status !== 'Cancelled') {
        const alreadyInvoiced = (data.invoices || []).some(
          (inv) => inv.date === d && inv.customer === a.customer && (inv.advance === adv || inv.paid === adv)
        );
        if (!alreadyInvoiced) {
          allInList.push({
            id: `appt-${a.id}`,
            type: 'appt-advance',
            direction: 'in',
            title: `Appt Advance — ${a.customer}`,
            subtitle: `💅 ${a.service || 'Service'} • +91 ${a.mobile || ''}`,
            amount: adv,
            mode: a.advanceMode || 'Cash',
            time: a.time,
            refNo: a.id.slice(-6),
          });
        }
      }
    });

    // 4. Bridal Booking Advances (Direct bridal bookings on that date without duplicated invoice)
    (data.bridal || []).forEach((b) => {
      const isDate = b.weddingDate === d || b.date === d || b.mandapDate === d || b.musicDate === d || b.sagaiDate === d;
      const adv = Number(b.advance || 0);
      if (isDate && adv > 0 && b.status !== 'Cancelled') {
        const alreadyInvoiced = (data.invoices || []).some(
          (inv) => (inv.bridalBookingId === b.id || (inv.customer === b.name && inv.date === d)) && (inv.advance === adv || inv.paid === adv)
        );
        if (!alreadyInvoiced) {
          allInList.push({
            id: `bridal-${b.id}`,
            type: 'bridal-advance',
            direction: 'in',
            title: `Bridal Advance — ${b.name}`,
            subtitle: `👑 ${b.packageName || 'Bridal Package'} • +91 ${b.mobile || ''}`,
            amount: adv,
            mode: b.advanceAccount || 'Cash',
            refNo: b.id.slice(-6),
          });
        }
      }
    });

    // 5. Purchases (Stock & Inventory Payments)
    (data.purchases || []).forEach((p) => {
      if (p.date === d) {
        const paid = Number(p.paid !== undefined ? p.paid : (p.total - (p.balance || 0)));
        if (paid > 0) {
          allOutList.push({
            id: `pur-${p.id}`,
            type: 'purchase',
            direction: 'out',
            title: `Purchase #${p.no || 'PUR'} — ${p.supplier || 'Vendor'}`,
            subtitle: (p.lines || []).map((l) => l.name).join(', ') || 'Stock inventory items',
            amount: paid,
            mode: p.mode || 'Cash',
            refNo: p.no,
          });
        }
      }
    });

    // 6. Expenses (Salon Operating & Misc Expenses)
    (data.expenses || []).forEach((e) => {
      if (e.date === d) {
        allOutList.push({
          id: `exp-${e.id}`,
          type: 'expense',
          direction: 'out',
          title: `${e.category || 'Expense'} ${e.paidTo ? `(${e.paidTo})` : ''}`,
          subtitle: e.notes || 'Operating expense payout',
          amount: Number(e.amount || 0),
          mode: e.mode || 'Cash',
          category: e.category,
        });
      }
    });

    // 7. Payment-Out Vouchers (Vendor & Supplier Settlements)
    (data.vouchers || []).forEach((v: PaymentVoucher) => {
      if (v.date === d && (v.type === 'Payment-Out' || (v as any).type === 'Expense')) {
        allOutList.push({
          id: `v-out-${v.id}`,
          type: 'voucher-out',
          direction: 'out',
          title: `Payment Made — ${v.partyName || 'Vendor'}`,
          subtitle: v.notes || v.referenceNo || 'Vendor settlement payout',
          amount: Number(v.amount || 0),
          mode: v.mode || 'Cash',
          refNo: v.referenceNo,
        });
      }
    });

    // ── Mode filtering ──
    const filterByMode = (item: RojmelEntry) => {
      if (rojmelModeFilter === 'all') return true;
      const m = (item.mode || 'cash').toLowerCase();
      if (rojmelModeFilter === 'cash') return m.includes('cash') || m.includes('રોકડ');
      if (rojmelModeFilter === 'online') return m.includes('upi') || m.includes('gpay') || m.includes('online') || m.includes('paytm') || m.includes('phonepe') || m.includes('qr') || m.includes('card');
      if (rojmelModeFilter === 'bank') return m.includes('bank') || m.includes('cheque') || m.includes('neft') || m.includes('rtgs') || m.includes('transfer');
      return true;
    };

    const filterBySearch = (item: RojmelEntry) => {
      if (!rojmelSearch.trim()) return true;
      const q = rojmelSearch.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        (item.mode || '').toLowerCase().includes(q) ||
        (item.refNo || '').toLowerCase().includes(q)
      );
    };

    const cashInList = allInList.filter((item) => filterByMode(item) && filterBySearch(item));
    const cashOutList = allOutList.filter((item) => filterByMode(item) && filterBySearch(item));

    const totalIn = cashInList.reduce((acc, i) => acc + i.amount, 0);
    const totalOut = cashOutList.reduce((acc, i) => acc + i.amount, 0);
    const netDayChange = totalIn - totalOut;

    // Mode-specific Breakdown for today
    let todayCashIn = 0, todayCashOut = 0;
    let todayUpiIn = 0, todayUpiOut = 0;
    let todayBankIn = 0, todayBankOut = 0;

    allInList.forEach((item) => {
      const m = (item.mode || 'cash').toLowerCase();
      if (m.includes('cash') || m.includes('રોકડ')) todayCashIn += item.amount;
      else if (m.includes('bank') || m.includes('cheque') || m.includes('neft') || m.includes('rtgs')) todayBankIn += item.amount;
      else todayUpiIn += item.amount;
    });

    allOutList.forEach((item) => {
      const m = (item.mode || 'cash').toLowerCase();
      if (m.includes('cash') || m.includes('રોકડ')) todayCashOut += item.amount;
      else if (m.includes('bank') || m.includes('cheque') || m.includes('neft') || m.includes('rtgs')) todayBankOut += item.amount;
      else todayUpiOut += item.amount;
    });

    // ── Opening Balance (Cumulative prior to date d) ──
    let openingIn = 0;
    let openingOut = 0;

    (data.invoices || []).forEach((inv) => {
      if (inv.date && inv.date < d) {
        openingIn += Number(inv.paid !== undefined ? inv.paid : (inv.total - (inv.balance || 0)));
      }
    });
    (data.vouchers || []).forEach((v: PaymentVoucher) => {
      if (v.date && v.date < d) {
        if (v.type === 'Payment-In' || (v as any).type === 'Income') openingIn += Number(v.amount || 0);
        if (v.type === 'Payment-Out' || (v as any).type === 'Expense') openingOut += Number(v.amount || 0);
      }
    });
    (data.expenses || []).forEach((e) => {
      if (e.date && e.date < d) openingOut += Number(e.amount || 0);
    });
    (data.purchases || []).forEach((p) => {
      if (p.date && p.date < d) {
        openingOut += Number(p.paid !== undefined ? p.paid : (p.total - (p.balance || 0)));
      }
    });

    const openingBalance = openingIn - openingOut;
    const closingBalance = openingBalance + netDayChange;

    return {
      cashInList,
      cashOutList,
      totalIn,
      totalOut,
      netDayChange,
      openingBalance,
      closingBalance,
      allInCount: allInList.length,
      allOutCount: allOutList.length,
      todayCashIn,
      todayCashOut,
      todayCashNet: todayCashIn - todayCashOut,
      todayUpiIn,
      todayUpiOut,
      todayUpiNet: todayUpiIn - todayUpiOut,
      todayBankIn,
      todayBankOut,
      todayBankNet: todayBankIn - todayBankOut,
    };
  }, [
    rojmelDate,
    rojmelModeFilter,
    rojmelSearch,
    data.invoices,
    data.vouchers,
    data.purchases,
    data.expenses,
    data.appointments,
    data.bridal,
    purchaseAccounting,
  ]);

  // ── Action Handlers ─────────────────────────────────────────────────────────

  const handleCreateSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleForm.total || Number(saleForm.total) <= 0) {
      toast('Please enter a valid total sale amount', 'error');
      return;
    }

    const totalAmt = Number(saleForm.total);
    const paidAmt = saleForm.paid === '' ? totalAmt : Number(saleForm.paid);
    const balanceAmt = Math.max(0, totalAmt - paidAmt);
    const invNo = `EST-${format(new Date(), 'yyyyMM')}-${String((data.invoices || []).length + 1).padStart(3, '0')}`;

    const newInvoice: Invoice = {
      id: uid(),
      no: invNo,
      date: todayISO(),
      customer: saleForm.customer || 'Walk-in Client',
      mobile: saleForm.mobile || '',
      lines: [
        {
          type: 'S',
          name: saleForm.serviceName || 'General Salon Service',
          qty: 1,
          price: totalAmt,
        },
      ],
      subtotal: totalAmt,
      discount: 0,
      total: totalAmt,
      advance: 0,
      paid: paidAmt,
      balance: balanceAmt,
      mode: saleForm.mode,
      notes: saleForm.notes,
    };

    updateData((prev: SalonData) => ({
      ...prev,
      invoices: [newInvoice, ...(prev.invoices || [])],
      invoiceSeq: (prev.invoiceSeq || 1000) + 1,
    }));
    scheduleSave();

    toast(`✅ Sale recorded successfully! Estimate #${invNo}`);
    setSaleModalOpen(false);
    setSaleForm({
      customer: '',
      mobile: '',
      serviceName: '',
      total: '',
      paid: '',
      mode: defaultFinanceMode,
      notes: '',
    });
  };

  const handleCreatePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseForm.rate || Number(purchaseForm.rate) <= 0) {
      toast('Please enter purchase rate/amount', 'error');
      return;
    }

    const qty = Number(purchaseForm.qty || 1);
    const rate = Number(purchaseForm.rate);
    const total = qty * rate;
    const paid = purchaseForm.paid === '' ? total : Number(purchaseForm.paid);
    const balance = Math.max(0, total - paid);
    const purNo = `PO-${String((data.purchases || []).length + 1).padStart(4, '0')}`;

    const newPur: Purchase = {
      id: uid(),
      no: purNo,
      date: todayISO(),
      supplierId: purchaseForm.supplierId || uid(),
      supplier: purchaseForm.supplierName || 'Vendor',
      supplierInvoice: purchaseForm.supplierInvoice,
      lines: [
        {
          name: purchaseForm.productName || 'Salon Product / Material',
          qty,
          rate,
        },
      ],
      subtotal: total,
      gst: 0,
      discount: 0,
      total,
      paid,
      balance,
      mode: purchaseForm.mode,
      notes: purchaseForm.notes,
    };

    updateData((prev: SalonData) => ({
      ...prev,
      purchases: [newPur, ...(prev.purchases || [])],
      purchaseSeq: (prev.purchaseSeq || 1000) + 1,
    }));
    scheduleSave();

    toast(`✅ Purchase recorded! #${purNo}`);
    setPurchaseModalOpen(false);
    setPurchaseForm({
      supplierId: '',
      supplierName: '',
      supplierInvoice: '',
      productName: '',
      qty: '1',
      rate: '',
      paid: '',
      mode: defaultFinanceMode,
      notes: '',
    });
  };

  const handleCreatePaymentIn = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(paymentInForm.amount);
    if (!amt || amt <= 0) {
      toast('Please enter a valid received amount', 'error');
      return;
    }

    const voucherNo = `RCV-${String((data.vouchers || []).length + 1).padStart(4, '0')}`;

    const newVoucher: PaymentVoucher = {
      id: uid(),
      voucherNo,
      type: 'Payment-In',
      partyType: paymentInForm.partyType,
      partyId: paymentInForm.partyId || uid(),
      partyName: paymentInForm.partyName || 'Customer',
      partyMobile: paymentInForm.partyMobile,
      date: todayISO(),
      amount: amt,
      mode: paymentInForm.mode,
      referenceNo: paymentInForm.referenceNo,
      notes: paymentInForm.notes,
    };

    updateData((prev: SalonData) => ({
      ...prev,
      vouchers: [newVoucher, ...(prev.vouchers || [])],
      voucherSeq: (prev.voucherSeq || 1000) + 1,
    }));
    scheduleSave();

    toast(`✅ Payment received recorded! Voucher #${voucherNo}`);
    setPaymentInModalOpen(false);
    setPaymentInForm({
      partyType: 'Customer',
      partyId: '',
      partyName: '',
      partyMobile: '',
      amount: '',
      mode: defaultFinanceMode,
      referenceNo: '',
      notes: '',
    });
  };

  const handleCreatePaymentOut = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(paymentOutForm.amount);
    if (!amt || amt <= 0) {
      toast('Please enter a valid payment amount', 'error');
      return;
    }

    const voucherNo = `PAY-${String((data.vouchers || []).length + 1).padStart(4, '0')}`;

    const newVoucher: PaymentVoucher = {
      id: uid(),
      voucherNo,
      type: 'Payment-Out',
      partyType: paymentOutForm.partyType,
      partyId: paymentOutForm.partyId || uid(),
      partyName: paymentOutForm.partyName || 'Supplier / Vendor',
      partyMobile: paymentOutForm.partyMobile,
      date: todayISO(),
      amount: amt,
      mode: paymentOutForm.mode,
      referenceNo: paymentOutForm.referenceNo,
      notes: paymentOutForm.notes,
    };

    updateData((prev: SalonData) => ({
      ...prev,
      vouchers: [newVoucher, ...(prev.vouchers || [])],
      voucherSeq: (prev.voucherSeq || 1000) + 1,
    }));
    scheduleSave();

    toast(`✅ Payment Made recorded! Voucher #${voucherNo}`);
    setPaymentOutModalOpen(false);
    setPaymentOutForm({
      partyType: 'Supplier',
      partyId: '',
      partyName: '',
      partyMobile: '',
      amount: '',
      mode: defaultFinanceMode,
      referenceNo: '',
      notes: '',
    });
  };

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expenseForm.amount);
    if (!amt || amt <= 0) {
      toast('Please enter a valid expense amount', 'error');
      return;
    }

    const expNo = `EXP-${String((data.expenses || []).length + 1).padStart(4, '0')}`;

    const newExp: Expense = {
      id: uid(),
      expenseNo: expNo,
      date: todayISO(),
      category: expenseForm.category as any,
      amount: amt,
      mode: expenseForm.mode,
      paidTo: expenseForm.paidTo,
      notes: expenseForm.notes,
    };

    updateData((prev: SalonData) => ({
      ...prev,
      expenses: [newExp, ...(prev.expenses || [])],
      expenseSeq: (prev.expenseSeq || 1000) + 1,
    }));
    scheduleSave();

    toast(`✅ Expense recorded! #${expNo}`);
    setExpenseModalOpen(false);
    setExpenseForm({
      category: 'Staff Tea & Refreshments',
      amount: '',
      paidTo: '',
      mode: defaultFinanceMode,
      notes: '',
    });
  };

  const handleCreateParty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyForm.name.trim()) {
      toast('Please enter party name', 'error');
      return;
    }

    if (partyForm.type === 'Customer') {
      const newCust: Customer = {
        id: uid(),
        name: partyForm.name.trim(),
        mobile: partyForm.mobile.trim(),
        address: partyForm.address,
        gstin: partyForm.gstin,
        openingBalance: Number(partyForm.openingBalance || 0),
        openingBalanceType: partyForm.openingType,
      };
      updateData((prev: SalonData) => ({
        ...prev,
        customers: [newCust, ...(prev.customers || [])],
      }));
    } else {
      const newSupp: Supplier = {
        id: uid(),
        name: partyForm.name.trim(),
        mobile: partyForm.mobile.trim(),
        address: partyForm.address,
        gstin: partyForm.gstin,
        opening: Number(partyForm.openingBalance || 0),
        openingBalanceType: partyForm.openingType === 'To Receive' ? 'To Receive' : 'To Pay',
      };
      updateData((prev: SalonData) => ({
        ...prev,
        suppliers: [newSupp, ...(prev.suppliers || [])],
      }));
    }
    scheduleSave();

    toast(`✅ Party "${partyForm.name}" created successfully!`);
    setPartyModalOpen(false);
    setPartyForm({
      type: 'Customer',
      name: '',
      mobile: '',
      openingBalance: '',
      openingType: 'To Receive',
      address: '',
      gstin: '',
    });
  };

  const handleCreateBank = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankForm.name.trim()) {
      toast('Please enter bank / account name', 'error');
      return;
    }
    const newBank: BankAccount = {
      id: uid(),
      name: bankForm.name.trim(),
      bankName: bankForm.name.trim(),
      accountNo: bankForm.accountNo.trim(),
      ifsc: bankForm.ifsc.trim().toUpperCase(),
      branch: bankForm.branch.trim(),
      upiId: bankForm.upiId.trim(),
      openingBalance: Number(bankForm.openingBalance || 0),
      isActive: true,
    };
    updateData((prev: SalonData) => ({
      ...prev,
      bankAccounts: [newBank, ...(prev.bankAccounts || [])],
    }));
    scheduleSave();
    toast(`✅ Bank Account "${bankForm.name}" added successfully!`);
    setBankModalOpen(false);
    setBankForm({
      name: '',
      accountNo: '',
      ifsc: '',
      branch: '',
      upiId: '',
      openingBalance: '',
    });
  };

  const handleDeleteBank = (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete bank account "${name}"?`)) return;
    updateData((prev: SalonData) => ({
      ...prev,
      bankAccounts: (prev.bankAccounts || []).filter((b: BankAccount) => b.id !== id),
    }));
    scheduleSave();
    toast(`Deleted bank account "${name}"`);
  };

  const openEditTx = (tx: UnifiedTransaction) => {
    setEditingTx(tx);
    const tot = Number(tx.totalAmount || 0);
    const pd = Number(tx.paidAmount || 0);
    const bal = tx.balanceDue !== undefined ? Number(tx.balanceDue) : Math.max(0, tot - pd);
    setEditForm({
      partyName: tx.partyName || '',
      partyMobile: tx.partyMobile || tx.rawItem?.mobile || '',
      date: tx.date || todayISO(),
      totalAmount: tot,
      paidAmount: pd,
      balanceDue: bal,
      paymentMode: tx.paymentMode || 'Cash',
      notes: tx.notes || '',
      category: tx.category || tx.rawItem?.category || '',
      supplierInvoice: tx.rawItem?.supplierInvoice || '',
    });
    setEditTxModalOpen(true);
  };

  const handleSaveEditTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;

    const tot = Number(editForm.totalAmount || 0);
    const pd = Number(editForm.paidAmount || 0);
    const bal = Math.max(0, tot - pd);

    if (editingTx.type === 'Purchase') {
      updateData((prev: SalonData) => ({
        ...prev,
        purchases: (prev.purchases || []).map((p) => {
          if (p.id !== editingTx.rawItem?.id) return p;
          return {
            ...p,
            supplier: editForm.partyName.trim() || p.supplier,
            date: editForm.date || p.date,
            supplierInvoice: editForm.supplierInvoice !== undefined ? editForm.supplierInvoice : p.supplierInvoice,
            total: tot,
            subtotal: tot,
            paid: pd,
            balance: bal,
            mode: editForm.paymentMode || p.mode,
            notes: editForm.notes,
          };
        }),
      }));
    } else if (editingTx.type === 'Payment In' || editingTx.type === 'Payment Out') {
      const amt = Number(editForm.paidAmount || editForm.totalAmount || 0);
      updateData((prev: SalonData) => ({
        ...prev,
        vouchers: (prev.vouchers || []).map((v: PaymentVoucher) => {
          if (v.id !== editingTx.rawItem?.id) return v;
          return {
            ...v,
            partyName: editForm.partyName.trim() || v.partyName,
            partyMobile: editForm.partyMobile || v.partyMobile,
            date: editForm.date || v.date,
            amount: amt,
            mode: editForm.paymentMode || v.mode,
            notes: editForm.notes,
          };
        }),
      }));
    } else if (editingTx.type === 'Sale') {
      updateData((prev: SalonData) => ({
        ...prev,
        invoices: (prev.invoices || []).map((inv) => {
          if (inv.id !== editingTx.rawItem?.id) return inv;
          return {
            ...inv,
            customer: editForm.partyName.trim() || inv.customer,
            mobile: editForm.partyMobile || inv.mobile,
            date: editForm.date || inv.date,
            total: tot,
            paid: pd,
            balance: bal,
            mode: editForm.paymentMode || inv.mode,
            notes: editForm.notes,
          };
        }),
      }));
    } else if (editingTx.type === 'Expense') {
      const amt = Number(editForm.totalAmount || 0);
      updateData((prev: SalonData) => ({
        ...prev,
        expenses: (prev.expenses || []).map((exp) => {
          if (exp.id !== editingTx.rawItem?.id) return exp;
          return {
            ...exp,
            paidTo: editForm.partyName.trim() || exp.paidTo,
            amount: amt,
            date: editForm.date || exp.date,
            category: (editForm.category as Expense['category']) || exp.category,
            mode: editForm.paymentMode || exp.mode,
            notes: editForm.notes || exp.notes,
          };
        }),
      }));
    }

    scheduleSave();
    toast(`✅ Updated ${editingTx.type} #${editingTx.billNo} successfully!`);
    setEditTxModalOpen(false);
    setEditingTx(null);
  };

  const handleDeleteTx = (tx: UnifiedTransaction) => {
    if (!window.confirm(`Are you sure you want to delete ${tx.type} #${tx.billNo}?`)) return;

    if (tx.type === 'Sale') {
      updateData((prev: SalonData) => ({
        ...prev,
        invoices: (prev.invoices || []).filter((i) => i.id !== tx.rawItem.id),
      }));
    } else if (tx.type === 'Purchase') {
      updateData((prev: SalonData) => {
        let inventory = [...(prev.inventory || [])];
        if (tx.rawItem?.lines) {
          (tx.rawItem.lines || []).forEach((l: any) => {
            inventory = inventory.map((item) =>
              item.name === l.name || (l.barcode && item.barcode === l.barcode)
                ? { ...item, stock: Math.max(0, item.stock - Number(l.qty || 0)) }
                : item
            );
          });
        }
        return {
          ...prev,
          purchases: (prev.purchases || []).filter((p) => p.id !== tx.rawItem.id),
          inventory,
        };
      });
    } else if (tx.type === 'Payment In' || tx.type === 'Payment Out') {
      updateData((prev: SalonData) => ({
        ...prev,
        vouchers: (prev.vouchers || []).filter((v: PaymentVoucher) => v.id !== tx.rawItem.id),
      }));
    } else if (tx.type === 'Expense') {
      updateData((prev: SalonData) => ({
        ...prev,
        expenses: (prev.expenses || []).filter((e) => e.id !== tx.rawItem.id),
      }));
    }
    scheduleSave();
    toast(`Deleted ${tx.type} #${tx.billNo}`);
  };

  const handleSendWhatsAppReminder = (name: string, mobile: string, balance: number) => {
    const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
    if (!cleanMobile) {
      toast('No mobile number available for this party', 'error');
      return;
    }
    const salonName = data.settings?.salon || 'Shree Beauty Studio';
    const text = `✨ *${salonName.toUpperCase()} — Balance Reminder* ✨\n\nDear ${name},\nThis is a gentle reminder regarding your outstanding balance of *${money(balance)}* with ${salonName}.\n\nKindly clear the payment at your earliest convenience. Thank you! 🙏\n📞 ${data.settings?.whatsapp || '98241 83769'}`;
    window.open(`https://wa.me/91${cleanMobile}?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div style={{ padding: '8px 4px', width: '100%', maxWidth: '100%', margin: 0, color: '#1e293b' }}>
      {/* ─── 7 QUICK ACTION BUTTONS (SINGLE HORIZONTAL ROW) ─── */}
      <div
        className="no-scrollbar"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: 10,
          marginBottom: 20,
        }}
      >
        <button
          onClick={() => setSaleModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '10px 10px',
            borderRadius: 10,
            background: '#05424A',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 12.5,
            border: 'none',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(5, 66, 74, 0.2)',
            transition: 'transform 0.15s ease',
          }}
          onMouseOver={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
          onMouseOut={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
        >
          <Plus size={14} /> + Sale
        </button>

        <button
          onClick={() => setPurchaseModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '10px 10px',
            borderRadius: 10,
            background: '#05424A',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 12.5,
            border: 'none',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(5, 66, 74, 0.2)',
            transition: 'transform 0.15s ease',
          }}
          onMouseOver={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
          onMouseOut={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
        >
          <Plus size={14} /> + Purchase
        </button>

        <button
          onClick={() => setPaymentInModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '10px 10px',
            borderRadius: 10,
            background: '#05424A',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 12.5,
            border: 'none',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(5, 66, 74, 0.2)',
            transition: 'transform 0.15s ease',
          }}
          onMouseOver={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
          onMouseOut={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
        >
          <ArrowDownLeft size={14} /> + Payment In
        </button>

        <button
          onClick={() => setPaymentOutModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '10px 10px',
            borderRadius: 10,
            background: '#05424A',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 12.5,
            border: 'none',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(5, 66, 74, 0.2)',
            transition: 'transform 0.15s ease',
          }}
          onMouseOver={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
          onMouseOut={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
        >
          <ArrowUpRight size={14} /> + Payment Out
        </button>

        <button
          onClick={() => setExpenseModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '10px 10px',
            borderRadius: 10,
            background: '#05424A',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 12.5,
            border: 'none',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.2)',
            transition: 'transform 0.15s ease',
          }}
          onMouseOver={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
          onMouseOut={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
        >
          <Plus size={14} /> + Expense
        </button>

        <button
          onClick={() => setPartyModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '10px 10px',
            borderRadius: 10,
            background: '#ffffff',
            color: '#05424A',
            fontWeight: 700,
            fontSize: 12.5,
            border: '1.5px solid #c2d7da',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 8px rgba(5, 66, 74, 0.08)',
            transition: 'transform 0.15s ease',
          }}
          onMouseOver={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
          onMouseOut={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
        >
          <Users size={14} /> + Party
        </button>

        <button
          onClick={() => setBankModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '10px 10px',
            borderRadius: 10,
            background: '#ffffff',
            color: '#05424A',
            fontWeight: 700,
            fontSize: 12.5,
            border: '1.5px solid #c2d7da',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 8px rgba(5, 66, 74, 0.08)',
            transition: 'transform 0.15s ease',
          }}
          onMouseOver={(e) => (e.currentTarget.style.transform = 'translateY(-1px)')}
          onMouseOut={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
        >
          <Landmark size={14} /> + Bank
        </button>
      </div>

      {/* ─── 9 COLORFUL KPI METRIC CARDS (COMPACT SINGLE ROW FIT) ─── */}
      <div
        className="finance-kpis-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(9, minmax(0, 1fr))',
          gap: 7,
          marginBottom: 20,
        }}
      >
        {/* 1. YOU'LL GET (RECEIVABLES) */}
        <div
          onClick={() => setActiveTab('parties')}
          title="Click to view Customers & Receivables"
          style={{
            background: '#eef5f6',
            border: activeTab === 'parties' ? '2px solid #05424A' : '1.5px solid #c2d7da',
            borderRadius: 12,
            padding: '10px 8px',
            position: 'relative',
            boxShadow: activeTab === 'parties' ? '0 4px 12px rgba(5, 66, 74, 0.18)' : '0 2px 6px rgba(5, 66, 74, 0.05)',
            minWidth: 0,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: '#032B30', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              YOU&apos;LL GET
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                minWidth: 20,
                borderRadius: '50%',
                background: '#eef5f6',
                color: '#05424A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ArrowDownLeft size={11} />
            </div>
          </div>
          <div style={{ fontSize: 'clamp(15px, 1.2vw, 18px)', fontWeight: 900, color: '#032B30', margin: '4px 0 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {money(metrics.receivables)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: '#05424A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {metrics.dueCustomerCount} Customers Due
          </div>
        </div>

        {/* 2. YOU'LL PAY (PAYABLES) */}
        <div
          onClick={() => setActiveTab('purchases')}
          title="Click to view Purchases & Payables"
          style={{
            background: '#f1f5f9',
            border: activeTab === 'purchases' ? '2px solid #05424A' : '1.5px solid #cbd5e1',
            borderRadius: 12,
            padding: '10px 8px',
            position: 'relative',
            boxShadow: activeTab === 'purchases' ? '0 4px 12px rgba(15, 23, 42, 0.18)' : '0 2px 6px rgba(15, 23, 42, 0.05)',
            minWidth: 0,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              YOU&apos;LL PAY
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                minWidth: 20,
                borderRadius: '50%',
                background: '#f1f5f9',
                color: '#05424A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ArrowUpRight size={11} />
            </div>
          </div>
          <div style={{ fontSize: 'clamp(15px, 1.2vw, 18px)', fontWeight: 900, color: '#0f172a', margin: '4px 0 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {money(metrics.payables)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: '#032B30', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {metrics.dueSupplierCount} Suppliers Due
          </div>
        </div>

        {/* 3. ADVANCE RECEIVED */}
        <div
          onClick={() => setActiveTab('advances')}
          title="Click to view Advance Bookings & Deposits"
          style={{
            background: 'linear-gradient(180deg, #eef5f6 0%, #eef5f6 100%)',
            border: activeTab === 'advances' ? '2px solid #05424A' : '1.5px solid #c2d7da',
            borderRadius: 12,
            padding: '10px 8px',
            position: 'relative',
            boxShadow: activeTab === 'advances' ? '0 4px 12px rgba(5, 66, 74, 0.25)' : '0 2px 6px rgba(5, 66, 74, 0.08)',
            minWidth: 0,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: '#032B30', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              ADVANCE REC.
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                minWidth: 20,
                borderRadius: '50%',
                background: '#eef5f6',
                color: '#05424A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={11} />
            </div>
          </div>
          <div style={{ fontSize: 'clamp(15px, 1.2vw, 18px)', fontWeight: 900, color: '#032B30', margin: '4px 0 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {money(metrics.activeAdvances)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: '#05424A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {metrics.activeAdvanceCount} Active Bookings
          </div>
        </div>

        {/* 4. BALANCE DUE (TOTAL IN BOOKINGS) */}
        <div
          onClick={() => setActiveTab('advances')}
          title="Click to view Bookings Balance Due"
          style={{
            background: 'linear-gradient(180deg, #f1f5f9 0%, #f1f5f9 100%)',
            border: activeTab === 'advances' ? '2px solid #05424A' : '1.5px solid #cbd5e1',
            borderRadius: 12,
            padding: '10px 8px',
            position: 'relative',
            boxShadow: activeTab === 'advances' ? '0 4px 12px rgba(15, 23, 42, 0.22)' : '0 2px 6px rgba(15, 23, 42, 0.08)',
            minWidth: 0,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              BALANCE DUE
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                minWidth: 20,
                borderRadius: '50%',
                background: '#f1f5f9',
                color: '#05424A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Clock size={11} />
            </div>
          </div>
          <div style={{ fontSize: 'clamp(15px, 1.2vw, 18px)', fontWeight: 900, color: '#0f172a', margin: '4px 0 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {money(metrics.activeBalanceDue)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: '#032B30', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Total in Booking
          </div>
        </div>

        {/* 4. CASH IN HAND */}
        <div
          onClick={() => setActiveTab('rojmel')}
          title="Click to view Daily Rojmel & Cash Book"
          style={{
            background: '#eef5f6',
            border: activeTab === 'rojmel' ? '2px solid #05424A' : '1.5px solid #c2d7da',
            borderRadius: 12,
            padding: '10px 8px',
            position: 'relative',
            boxShadow: activeTab === 'rojmel' ? '0 4px 12px rgba(5, 66, 74, 0.18)' : '0 2px 6px rgba(5, 66, 74, 0.05)',
            minWidth: 0,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: '#032B30', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              CASH IN HAND
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                minWidth: 20,
                borderRadius: '50%',
                background: '#eef5f6',
                color: '#05424A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Wallet size={11} />
            </div>
          </div>
          <div style={{ fontSize: 'clamp(15px, 1.2vw, 18px)', fontWeight: 900, color: '#032B30', margin: '4px 0 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {money(metrics.cashInHand)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: '#05424A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Counter &amp; Drawer
          </div>
        </div>

        {/* 5. BANK & UPI BALANCE */}
        <div
          onClick={() => {
            setActiveTab('transactions');
            setTypeFilter('All');
            setTimeFilter('all');
            setSearch('');
          }}
          title="Click to view Bank, UPI & Online transactions"
          style={{
            background: '#eef5f6',
            border: activeTab === 'transactions' && typeFilter === 'All' ? '2px solid #05424A' : '1.5px solid #c2d7da',
            borderRadius: 12,
            padding: '10px 8px',
            position: 'relative',
            boxShadow: activeTab === 'transactions' && typeFilter === 'All' ? '0 4px 12px rgba(5, 66, 74, 0.18)' : '0 2px 6px rgba(5, 66, 74, 0.05)',
            minWidth: 0,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: '#032B30', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              BANK &amp; UPI
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                minWidth: 20,
                borderRadius: '50%',
                background: '#eef5f6',
                color: '#05424A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Landmark size={11} />
            </div>
          </div>
          <div style={{ fontSize: 'clamp(15px, 1.2vw, 18px)', fontWeight: 900, color: '#032B30', margin: '4px 0 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {money(metrics.bankUpiBalance)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: '#05424A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Online &amp; Account
          </div>
        </div>

        {/* 7. TOTAL BALANCE */}
        <div
          onClick={() => setTotalBalanceModalOpen(true)}
          title="Click to view Total Balance Breakdown"
          style={{
            background: 'linear-gradient(180deg, #eef5f6 0%, #eef5f6 100%)',
            border: totalBalanceModalOpen ? '2px solid #05424A' : '1.5px solid #c2d7da',
            borderRadius: 12,
            padding: '10px 8px',
            position: 'relative',
            boxShadow: totalBalanceModalOpen ? '0 4px 14px rgba(5, 66, 74, 0.25)' : '0 2px 6px rgba(5, 66, 74, 0.08)',
            minWidth: 0,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = '0 4px 14px rgba(5, 66, 74, 0.22)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = totalBalanceModalOpen ? '0 4px 14px rgba(5, 66, 74, 0.25)' : '0 2px 6px rgba(5, 66, 74, 0.08)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: '#032B30', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              TOTAL BALANCE
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                minWidth: 20,
                borderRadius: '50%',
                background: '#eef5f6',
                color: '#05424A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Scale size={11} />
            </div>
          </div>
          <div style={{ fontSize: 'clamp(15px, 1.2vw, 18px)', fontWeight: 900, color: '#032B30', margin: '4px 0 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {money(metrics.totalBalance)}
          </div>
          <div style={{ fontSize: 9.5, fontWeight: 700, color: '#05424A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={`Cash In Hand (${money(metrics.cashInHand)}) + Bank & UPI (${money(metrics.bankUpiBalance)})`}>
            Liquid Cash &amp; Bank
          </div>
        </div>

        {/* 8. NET POSITION */}
        <div
          onClick={() => setTotalBalanceModalOpen(true)}
          title="Click to view Net Position Breakdown"
          style={{
            background: metrics.netPosition >= 0 ? 'linear-gradient(180deg, #eef5f6 0%, #eef5f6 100%)' : 'linear-gradient(180deg, #f1f5f9 0%, #f1f5f9 100%)',
            border: metrics.netPosition >= 0 ? '1.5px solid #c2d7da' : '1.5px solid #cbd5e1',
            borderRadius: 12,
            padding: '10px 8px',
            position: 'relative',
            boxShadow: metrics.netPosition >= 0 ? '0 2px 6px rgba(5, 66, 74, 0.08)' : '0 2px 6px rgba(15, 23, 42, 0.08)',
            minWidth: 0,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
            e.currentTarget.style.boxShadow = metrics.netPosition >= 0 ? '0 4px 14px rgba(5, 66, 74, 0.22)' : '0 4px 14px rgba(15, 23, 42, 0.22)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = metrics.netPosition >= 0 ? '0 2px 6px rgba(5, 66, 74, 0.08)' : '0 2px 6px rgba(15, 23, 42, 0.08)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: metrics.netPosition >= 0 ? '#032B30' : '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              NET POSITION
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                minWidth: 20,
                borderRadius: '50%',
                background: metrics.netPosition >= 0 ? '#c2d7da' : '#cbd5e1',
                color: metrics.netPosition >= 0 ? '#05424A' : '#05424A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Scale size={11} />
            </div>
          </div>
          <div style={{ fontSize: 'clamp(15px, 1.2vw, 18px)', fontWeight: 900, color: metrics.netPosition >= 0 ? '#032B30' : '#0f172a', margin: '4px 0 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {metrics.netPosition >= 0 ? `+${money(metrics.netPosition)}` : money(metrics.netPosition)}
          </div>
          <div style={{ fontSize: 9.5, fontWeight: 700, color: metrics.netPosition >= 0 ? '#05424A' : '#032B30', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title="Assets (Stock + Liquid Balance) minus Supplier Liabilities">
            {metrics.netPosition >= 0 ? 'Assets Equal Liabilities' : 'Net Business Deficit'}
          </div>
        </div>

        {/* 7. STOCK VALUE */}
        <div
          onClick={() => setActiveTab('reports')}
          title="Click to view Stock & Valuation Reports"
          style={{
            background: '#eef5f6',
            border: activeTab === 'reports' ? '2px solid #05424A' : '1.5px solid #c2d7da',
            borderRadius: 12,
            padding: '10px 8px',
            position: 'relative',
            boxShadow: activeTab === 'reports' ? '0 4px 12px rgba(5, 66, 74, 0.18)' : '0 2px 6px rgba(5, 66, 74, 0.05)',
            minWidth: 0,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: 9.5, fontWeight: 800, color: '#032B30', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              STOCK VALUE
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                minWidth: 20,
                borderRadius: '50%',
                background: '#eef5f6',
                color: '#05424A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Package size={11} />
            </div>
          </div>
          <div style={{ fontSize: 'clamp(15px, 1.2vw, 18px)', fontWeight: 900, color: '#032B30', margin: '4px 0 1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {money(metrics.stockValuation)}
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: '#05424A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Warehouse Stock
          </div>
        </div>
      </div>

      {/* ─── NAVIGATION TABS (NO SCROLL SINGLE ROW) ─── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gap: 6,
          borderBottom: '1px solid #e2e8f0',
          paddingBottom: 10,
          marginBottom: 20,
          overflow: 'visible',
        }}
      >
        <button
          onClick={() => setActiveTab('transactions')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            padding: '7px 4px',
            borderRadius: 9,
            fontSize: 'clamp(11px, 0.9vw, 12.5px)',
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            background: activeTab === 'transactions' ? '#0f172a' : 'transparent',
            color: activeTab === 'transactions' ? '#ffffff' : '#64748b',
            boxShadow: activeTab === 'transactions' ? '0 3px 10px rgba(15, 23, 42, 0.15)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <Receipt size={14} /> <span>Txns ({unifiedTransactions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('advances')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            padding: '7px 4px',
            borderRadius: 9,
            fontSize: 'clamp(11px, 0.9vw, 12.5px)',
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            background: activeTab === 'advances' ? '#05424A' : 'transparent',
            color: activeTab === 'advances' ? '#ffffff' : '#05424A',
            boxShadow: activeTab === 'advances' ? '0 3px 10px rgba(5, 66, 74, 0.25)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <Sparkles size={14} /> <span>Advances ({metrics.activeAdvanceCount})</span>
        </button>

        <button
          onClick={() => setActiveTab('parties')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            padding: '7px 4px',
            borderRadius: 9,
            fontSize: 'clamp(11px, 0.9vw, 12.5px)',
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            background: activeTab === 'parties' ? '#0f172a' : 'transparent',
            color: activeTab === 'parties' ? '#ffffff' : '#64748b',
            boxShadow: activeTab === 'parties' ? '0 3px 10px rgba(15, 23, 42, 0.15)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <Users size={14} /> <span>Khata ({(data.customers || []).length + (data.suppliers || []).length})</span>
        </button>

        <button
          onClick={() => setActiveTab('invoices')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            padding: '7px 4px',
            borderRadius: 9,
            fontSize: 'clamp(11px, 0.9vw, 12.5px)',
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            background: activeTab === 'invoices' ? '#0f172a' : 'transparent',
            color: activeTab === 'invoices' ? '#ffffff' : '#64748b',
            boxShadow: activeTab === 'invoices' ? '0 3px 10px rgba(15, 23, 42, 0.15)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <FileText size={14} /> <span>Estimates ({(data.invoices || []).length})</span>
        </button>

        <button
          onClick={() => setActiveTab('purchases')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            padding: '7px 4px',
            borderRadius: 9,
            fontSize: 'clamp(11px, 0.9vw, 12.5px)',
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            background: activeTab === 'purchases' ? '#0f172a' : 'transparent',
            color: activeTab === 'purchases' ? '#ffffff' : '#64748b',
            boxShadow: activeTab === 'purchases' ? '0 3px 10px rgba(15, 23, 42, 0.15)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <ShoppingBag size={14} /> <span>Purchases ({(data.purchases || []).length})</span>
        </button>

        <button
          onClick={() => setActiveTab('rojmel')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            padding: '7px 4px',
            borderRadius: 9,
            fontSize: 'clamp(11px, 0.9vw, 12.5px)',
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            background: activeTab === 'rojmel' ? '#0f172a' : 'transparent',
            color: activeTab === 'rojmel' ? '#ffffff' : '#64748b',
            boxShadow: activeTab === 'rojmel' ? '0 3px 10px rgba(15, 23, 42, 0.15)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <BookOpen size={14} /> <span>Rojmel</span>
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            padding: '7px 4px',
            borderRadius: 9,
            fontSize: 'clamp(11px, 0.9vw, 12.5px)',
            fontWeight: 700,
            cursor: 'pointer',
            border: 'none',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            background: activeTab === 'reports' ? '#0f172a' : 'transparent',
            color: activeTab === 'reports' ? '#ffffff' : '#64748b',
            boxShadow: activeTab === 'reports' ? '0 3px 10px rgba(15, 23, 42, 0.15)' : 'none',
            transition: 'all 0.15s ease',
          }}
        >
          <BarChart3 size={14} /> <span>Reports</span>
        </button>
      </div>

      {/* ─── TAB CONTENT 1: ALL TRANSACTIONS ─── */}
      {activeTab === 'transactions' && (
        <div style={{ background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          {/* Filters Bar (Single Line) */}
          <div
            className="no-scrollbar"
            style={{
              padding: '14px 20px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              flexWrap: 'nowrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              background: '#f8fafc',
              overflowX: 'auto',
            }}
          >
            {/* Search Input */}
            <div style={{ position: 'relative', minWidth: 260, flex: '1 1 280px' }}>
              <Search
                size={16}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
              />
              <input
                type="text"
                placeholder="Search Bill No, Party, Notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px 8px 36px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                  fontSize: 13,
                  background: '#ffffff',
                  outline: 'none',
                }}
              />
            </div>

            {/* Filters Group (Type & Time Dropdowns) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              {/* Type Filter Dropdown */}
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as TxTypeFilter)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#1e293b',
                  outline: 'none',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                }}
              >
                <option value="All">All Types</option>
                <option value="Sale">Sale</option>
                <option value="Purchase">Purchase</option>
                <option value="Payment In">Payment In</option>
                <option value="Payment Out">Payment Out</option>
                <option value="Expense">Expense</option>
              </select>

              {/* Time Filter Dropdown */}
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#1e293b',
                  outline: 'none',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                }}
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="month">This Month</option>
              </select>
            </div>
          </div>

          {/* Transactions Table */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', fontWeight: 700, borderBottom: '1px solid #e2e8f0', fontSize: 10.5, letterSpacing: '0.02em' }}>
                  <th style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>DATE</th>
                  <th style={{ padding: '8px 5px', whiteSpace: 'nowrap' }}>TYPE</th>
                  <th style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>BILL #</th>
                  <th style={{ padding: '8px 6px' }}>PARTY NAME</th>
                  <th style={{ padding: '8px 6px', textAlign: 'right', whiteSpace: 'nowrap' }}>TOTAL</th>
                  <th style={{ padding: '8px 6px', textAlign: 'right', whiteSpace: 'nowrap' }}>PAID</th>
                  <th style={{ padding: '8px 6px', textAlign: 'right', whiteSpace: 'nowrap' }}>BALANCE</th>
                  <th style={{ padding: '8px 5px', whiteSpace: 'nowrap' }}>MODE</th>
                  <th style={{ padding: '8px 5px', whiteSpace: 'nowrap' }}>STATUS</th>
                  <th style={{ padding: '8px 6px', textAlign: 'center', whiteSpace: 'nowrap' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: 'center', padding: '40px 16px', color: '#94a3b8' }}>
                      <FileText size={36} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#64748b' }}>No Transactions Found</div>
                      <div style={{ fontSize: 12, marginTop: 4 }}>Click the buttons above to record a new Sale, Purchase, or Payment.</div>
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => {
                    const typeColors: Record<string, { bg: string; text: string; border: string }> = {
                      Sale: { bg: '#eef5f6', text: '#05424A', border: '#c2d7da' },
                      Purchase: { bg: '#eef5f6', text: '#05424A', border: '#c2d7da' },
                      'Payment In': { bg: '#eef5f6', text: '#05424A', border: '#c2d7da' },
                      'Payment Out': { bg: '#eef5f6', text: '#05424A', border: '#c2d7da' },
                      Expense: { bg: '#f1f5f9', text: '#032B30', border: '#cbd5e1' },
                    };
                    const badge = typeColors[tx.type] || { bg: '#f1f5f9', text: '#475569', border: '#e2e8f0' };

                    return (
                      <tr key={tx.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '7px 6px', color: '#64748b', fontWeight: 600, whiteSpace: 'nowrap', fontSize: 11.5 }}>
                          {fmtDate(tx.date)}
                        </td>
                        <td style={{ padding: '7px 5px', whiteSpace: 'nowrap' }}>
                          <span
                            style={{
                              padding: '1.5px 6px',
                              borderRadius: 4,
                              fontSize: 10,
                              fontWeight: 800,
                              background: badge.bg,
                              color: badge.text,
                              border: `1px solid ${badge.border}`,
                            }}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td style={{ padding: '7px 6px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', fontSize: 11.5 }}>
                          {tx.billNo}
                        </td>
                        <td style={{ padding: '7px 6px', minWidth: 100, maxWidth: 170 }}>
                          <div style={{ fontWeight: 700, color: '#1e293b', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={tx.partyName}>
                            {tx.partyName}
                          </div>
                          {tx.itemsCount ? (
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 2,
                                marginTop: 1,
                                fontSize: 10,
                                color: '#475569',
                                background: '#f8fafc',
                                padding: '1px 5px',
                                borderRadius: 4,
                                border: '1px solid #e2e8f0',
                                maxWidth: '100%',
                              }}
                              title={tx.notes}
                            >
                              <span style={{ fontWeight: 700, color: '#05424A', whiteSpace: 'nowrap' }}>
                                📦 {tx.itemsCount} {tx.itemsCount === 1 ? 'item' : 'items'}
                              </span>
                              {tx.notes && (
                                <span
                                  style={{
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    color: '#64748b',
                                  }}
                                >
                                  · {tx.notes}
                                </span>
                              )}
                            </div>
                          ) : tx.notes ? (
                            <div
                              style={{
                                fontSize: 10.5,
                                color: '#94a3b8',
                                maxWidth: 160,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                marginTop: 1,
                              }}
                              title={tx.notes}
                            >
                              {tx.notes}
                            </div>
                          ) : null}
                        </td>
                        <td style={{ padding: '7px 6px', textAlign: 'right', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', fontSize: 12 }}>
                          {money(tx.totalAmount)}
                        </td>
                        <td style={{ padding: '7px 6px', textAlign: 'right', fontWeight: 700, color: '#05424A', whiteSpace: 'nowrap', fontSize: 12 }}>
                          {money(tx.paidAmount)}
                        </td>
                        <td style={{ padding: '7px 6px', textAlign: 'right', fontWeight: 700, color: tx.balanceDue > 0 ? '#0f172a' : '#94a3b8', whiteSpace: 'nowrap', fontSize: 12 }}>
                          {tx.balanceDue > 0 ? money(tx.balanceDue) : '₹0'}
                        </td>
                        <td style={{ padding: '7px 5px', whiteSpace: 'nowrap' }}>
                          <span style={{ fontSize: 10.5, fontWeight: 600, color: '#475569', background: '#f8fafc', padding: '1.5px 5px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                            {tx.paidAmount === 0 && tx.balanceDue > 0
                              ? 'Credit / Due'
                              : tx.paidAmount > 0 && tx.balanceDue > 0
                              ? `${tx.paymentMode} (Partial)`
                              : tx.paymentMode}
                          </span>
                        </td>
                        <td style={{ padding: '7px 5px', whiteSpace: 'nowrap' }}>
                          <span
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              color:
                                tx.status === 'Paid' || tx.status === 'Completed'
                                  ? '#05424A'
                                  : tx.status === 'Partial'
                                  ? '#05424A'
                                  : '#0f172a',
                            }}
                          >
                            ● {tx.status}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: '5px 4px',
                            textAlign: 'center',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                            {tx.type === 'Sale' && (
                              <button
                                type="button"
                                onClick={() => setViewInvoice(tx.rawItem)}
                                title="View & Print Invoice Receipt"
                                style={{
                                  padding: '4px 6px',
                                  borderRadius: 4,
                                  background: '#f1f5f9',
                                  border: '1px solid #cbd5e1',
                                  color: '#334155',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                              >
                                <Eye size={12} />
                              </button>
                            )}
                            {tx.type === 'Purchase' && (
                              <button
                                type="button"
                                onClick={() => setViewPurchase(tx.rawItem)}
                                title="View Purchase Bill Receipt"
                                style={{
                                  padding: '4px 6px',
                                  borderRadius: 4,
                                  background: '#f1f5f9',
                                  border: '1px solid #cbd5e1',
                                  color: '#334155',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                              >
                                <Eye size={12} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditTx(tx)}
                              title="Edit Transaction"
                              style={{
                                padding: '4px 6px',
                                borderRadius: 4,
                                background: '#eef5f6',
                                border: '1px solid #c2d7da',
                                color: '#05424A',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                              }}
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTx(tx)}
                              title="Delete Transaction"
                              style={{
                                padding: '4px 6px',
                                borderRadius: 4,
                                background: '#f1f5f9',
                                border: '1px solid #cbd5e1',
                                color: '#0f172a',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── TAB CONTENT 1.5: ADVANCE BOOKINGS & DEPOSITS ─── */}
      {activeTab === 'advances' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Summary KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #eef5f6 0%, #eef5f6 100%)',
                border: '1.5px solid #c2d7da',
                borderRadius: 14,
                padding: '14px 18px',
                boxShadow: '0 2px 10px rgba(5, 66, 74, 0.08)',
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 800, color: '#032B30', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Active Unadjusted Advances
              </div>
              <div style={{ fontSize: 24, fontWeight: 900, color: '#032B30', margin: '6px 0 2px' }}>
                {money(metrics.activeAdvances)}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#05424A' }}>
                {metrics.activeAdvanceCount} Bookings pending service / billing
              </div>
            </div>

            {/* NEW: BALANCE DUE (TOTAL IN BOOKING) */}
            <div
              style={{
                background: 'linear-gradient(135deg, #f1f5f9 0%, #f1f5f9 100%)',
                border: '1.5px solid #cbd5e1',
                borderRadius: 14,
                padding: '14px 18px',
                boxShadow: '0 2px 10px rgba(15, 23, 42, 0.08)',
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: '#0f172a',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>Balance Due</span>
                <span
                  style={{
                    fontSize: 9.5,
                    background: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    color: '#032B30',
                    padding: '1px 6px',
                    borderRadius: 99,
                    fontWeight: 800,
                  }}
                >
                  TOTAL IN BOOKING
                </span>
              </div>
              <div style={{ fontSize: 24, fontWeight: 900, color: '#032B30', margin: '6px 0 2px' }}>
                {money(metrics.activeBalanceDue)}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>
                {metrics.activeAdvanceCount} Bookings Pending Balance • Deal: {money(metrics.activeTotalDeal)}
              </div>
            </div>

            <div
              style={{
                background: 'linear-gradient(135deg, #eef5f6 0%, #eef5f6 100%)',
                border: '1.5px solid #c2d7da',
                borderRadius: 14,
                padding: '14px 18px',
                boxShadow: '0 2px 10px rgba(5, 66, 74, 0.08)',
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 800, color: '#032B30', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Converted to Completed Sales
              </div>
              <div style={{ fontSize: 24, fontWeight: 900, color: '#032B30', margin: '6px 0 2px' }}>
                {money(metrics.totalAdvancesCollected - metrics.activeAdvances)}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#05424A' }}>
                {metrics.advanceItems.filter((i) => i.isConverted).length} Bookings fulfilled &amp; billed
              </div>
            </div>

            <div
              style={{
                background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                border: '1.5px solid #e2e8f0',
                borderRadius: 14,
                padding: '14px 18px',
                boxShadow: '0 2px 10px rgba(0, 0, 0, 0.04)',
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Total Lifetime Advances Received
              </div>
              <div style={{ fontSize: 24, fontWeight: 900, color: '#0f172a', margin: '6px 0 2px' }}>
                {money(metrics.totalAdvancesCollected)}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>
                {metrics.advanceItems.length} Total advance records
              </div>
            </div>
          </div>

          {/* Advances Table Card */}
          <div style={{ background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            {/* Filters Bar */}
            <div
              className="no-scrollbar"
              style={{
                padding: '14px 20px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                flexWrap: 'nowrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                background: '#f8fafc',
                overflowX: 'auto',
              }}
            >
              {/* Search */}
              <div style={{ position: 'relative', minWidth: 260, flex: '1 1 280px' }}>
                <Search
                  size={16}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
                />
                <input
                  type="text"
                  placeholder="Search customer, mobile, service, package..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 36px',
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    fontSize: 13,
                    background: '#ffffff',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Status Filter Buttons */}
              <div style={{ display: 'flex', background: '#e2e8f0', padding: 2, borderRadius: 8, flexShrink: 0 }}>
                <button
                  onClick={() => setAdvanceFilter('active')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                    background: advanceFilter === 'active' ? '#05424A' : 'transparent',
                    color: advanceFilter === 'active' ? '#ffffff' : '#475569',
                    transition: 'all 0.15s ease',
                  }}
                >
                  ⏳ Active Advances ({metrics.activeAdvanceCount})
                </button>
                <button
                  onClick={() => setAdvanceFilter('converted')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                    background: advanceFilter === 'converted' ? '#05424A' : 'transparent',
                    color: advanceFilter === 'converted' ? '#ffffff' : '#475569',
                    transition: 'all 0.15s ease',
                  }}
                >
                  ✅ Converted to Sale ({metrics.advanceItems.filter((i) => i.isConverted).length})
                </button>
                <button
                  onClick={() => setAdvanceFilter('all')}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                    background: advanceFilter === 'all' ? '#0f172a' : 'transparent',
                    color: advanceFilter === 'all' ? '#ffffff' : '#475569',
                    transition: 'all 0.15s ease',
                  }}
                >
                  All ({metrics.advanceItems.length})
                </button>
              </div>
            </div>

            {/* Table */}
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', fontWeight: 700, borderBottom: '1px solid #e2e8f0', fontSize: 11, letterSpacing: '0.02em' }}>
                    <th style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>DATE</th>
                    <th style={{ padding: '10px 6px', whiteSpace: 'nowrap' }}>TYPE</th>
                    <th style={{ padding: '10px 8px' }}>CUSTOMER / CONTACT</th>
                    <th style={{ padding: '10px 8px' }}>SERVICE / PACKAGE</th>
                    <th style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>ADVANCE PAID</th>
                    <th style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>TOTAL DEAL</th>
                    <th style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>BALANCE DUE</th>
                    <th style={{ padding: '10px 6px', whiteSpace: 'nowrap' }}>STATUS</th>
                    <th style={{ padding: '10px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAdvances.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: '36px 16px', color: '#94a3b8' }}>
                        No advance records found matching your filter
                      </td>
                    </tr>
                  ) : (
                    filteredAdvances.map((item) => {
                      return (
                        <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.1s ease' }}>
                          <td style={{ padding: '8px 8px', fontWeight: 600, color: '#334155', whiteSpace: 'nowrap' }}>
                            {fmtDate(item.date)}
                          </td>
                          <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>
                            <span
                              style={{
                                padding: '2px 7px',
                                borderRadius: 5,
                                fontSize: 10.5,
                                fontWeight: 700,
                                background: item.bookingType === 'Bridal' ? '#f1f5f9' : '#eef5f6',
                                color: item.bookingType === 'Bridal' ? '#05424A' : '#05424A',
                              }}
                            >
                              {item.bookingType === 'Bridal' ? '👰 Bridal Booking' : '💅 Appointment'}
                            </span>
                          </td>
                          <td style={{ padding: '8px 8px' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.customer}</div>
                            {item.mobile && (
                              <div style={{ fontSize: 11, color: '#64748b' }}>📞 {item.mobile}</div>
                            )}
                          </td>
                          <td style={{ padding: '8px 8px', color: '#334155', fontWeight: 600, maxWidth: 200 }}>
                            {item.service}
                          </td>
                          <td style={{ padding: '8px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <div style={{ fontSize: 13, fontWeight: 800, color: '#05424A' }}>
                              {money(item.advance)}
                            </div>
                            <span
                              style={{
                                fontSize: 9.5,
                                fontWeight: 700,
                                padding: '1px 5px',
                                borderRadius: 4,
                                background: '#eef5f6',
                                color: '#032B30',
                              }}
                            >
                              {item.mode}
                            </span>
                          </td>
                          <td style={{ padding: '8px 8px', textAlign: 'right', fontWeight: 700, color: '#1e293b' }}>
                            {money(item.totalPrice)}
                          </td>
                          <td style={{ padding: '8px 8px', textAlign: 'right', fontWeight: 700, color: item.balance > 0 ? '#0f172a' : '#05424A' }}>
                            {money(item.balance)}
                          </td>
                          <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>
                            {item.isConverted ? (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  padding: '2px 7px',
                                  borderRadius: 99,
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  background: '#eef5f6',
                                  color: '#05424A',
                                }}
                              >
                                ● Converted to Sale {item.invoiceId ? `(#${item.invoiceId})` : ''}
                              </span>
                            ) : (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  padding: '2px 7px',
                                  borderRadius: 99,
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  background: '#eef5f6',
                                  color: '#05424A',
                                }}
                              >
                                ● Active Advance ({item.status})
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '8px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                              {!item.isConverted && (
                                <button
                                  onClick={() => {
                                    if (item.bookingType === 'Appointment') {
                                      window.location.href = `/admin/billing?convertApptId=${item.raw.id}`;
                                    } else {
                                      window.location.href = `/admin/bridal`;
                                    }
                                  }}
                                  title="Complete & Convert Advance to Final Bill"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    padding: '5px 9px',
                                    borderRadius: 6,
                                    background: '#05424A',
                                    color: '#ffffff',
                                    fontWeight: 700,
                                    fontSize: 11,
                                    border: 'none',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <Receipt size={12} /> Complete &amp; Bill
                                </button>
                              )}

                              {item.mobile && (
                                <button
                                  onClick={() => {
                                    const cleanMobile = item.mobile.replace(/\D/g, '').slice(-10);
                                    const salon = data.settings?.salon || 'Shree Beauty Studio';
                                    const text = `✨ *${salon.toUpperCase()} — Advance Booking Receipt* ✨\n\nNamaste *${item.customer}*,\nThank you for booking with us! We have received your advance payment of *${money(item.advance)}* for *${item.service}* (${fmtDate(item.date)}).\n\nTotal: ${money(item.totalPrice)}\nAdvance Paid: ${money(item.advance)}\nRemaining Balance: ${money(item.balance)}\n\nSee you soon! 🌸\n📞 ${data.settings?.whatsapp || '98241 83769'}`;
                                    window.open(`https://wa.me/91${cleanMobile}?text=${encodeURIComponent(text)}`, '_blank');
                                  }}
                                  title="Send WhatsApp Advance Receipt"
                                  style={{
                                    padding: '5px 8px',
                                    borderRadius: 6,
                                    background: '#eef5f6',
                                    border: '1px solid #c2d7da',
                                    color: '#05424A',
                                    cursor: 'pointer',
                                  }}
                                >
                                  <MessageCircle size={13} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredAdvances.length > 0 && (
                  <tfoot>
                    <tr style={{ background: '#f8fafc', borderTop: '2px solid #e2e8f0', fontWeight: 800 }}>
                      <td colSpan={4} style={{ padding: '12px 16px', color: '#0f172a', textAlign: 'right', fontSize: 12 }}>
                        TOTAL IN BOOKING ({filteredAdvances.length} Records):
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', color: '#05424A', fontSize: 14 }}>
                        {money(filteredAdvances.reduce((s, i) => s + Number(i.advance || 0), 0))}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', color: '#0f172a', fontSize: 14 }}>
                        {money(filteredAdvances.reduce((s, i) => s + Number(i.totalPrice || 0), 0))}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', color: '#0f172a', fontSize: 14 }}>
                        {money(filteredAdvances.reduce((s, i) => s + Number(i.balance || 0), 0))}
                      </td>
                      <td colSpan={2} style={{ padding: '12px 16px', color: '#64748b', fontSize: 11 }}>
                        Total Remaining Due
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB CONTENT 2: PARTIES / KHATA BOOK ─── */}
      {activeTab === 'parties' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          {/* Customers Khata */}
          <div style={{ background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0', padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} color="#05424A" />
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                  Customers Khata ({customerKhataFilter === 'due' ? `${metrics.dueCustomerCount} Due` : (data.customers || []).length})
                </h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', background: '#f1f5f9', padding: 2, borderRadius: 8 }}>
                  <button
                    onClick={() => setCustomerKhataFilter('due')}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 6,
                      fontSize: 11.5,
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                      background: customerKhataFilter === 'due' ? '#05424A' : 'transparent',
                      color: customerKhataFilter === 'due' ? '#ffffff' : '#64748b',
                    }}
                  >
                    Only Due ({metrics.dueCustomerCount})
                  </button>
                  <button
                    onClick={() => setCustomerKhataFilter('all')}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 6,
                      fontSize: 11.5,
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                      background: customerKhataFilter === 'all' ? '#05424A' : 'transparent',
                      color: customerKhataFilter === 'all' ? '#ffffff' : '#64748b',
                    }}
                  >
                    All ({(data.customers || []).length})
                  </button>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#05424A' }}>
                  Receivables: {money(metrics.receivables)}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {customerListWithBalance.length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', color: '#032B30', background: '#eef5f6', borderRadius: 10, border: '1px solid #c2d7da' }}>
                  <CheckCircle2 size={24} color="#05424A" style={{ margin: '0 auto 6px' }} />
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>All Customer Accounts Clear!</div>
                  <div style={{ fontSize: 12, color: '#05424A', marginTop: 2 }}>No pending receivables.</div>
                </div>
              ) : (
                customerListWithBalance.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      border: '1.5px solid',
                      borderColor: c.balance > 0 ? '#cbd5e1' : '#e2e8f0',
                      background: c.balance > 0 ? '#f8fafc' : '#f8fafc',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 14 }}>{c.name}</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>📞 {c.mobile || 'No mobile'}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 900, fontSize: 14, color: c.balance > 0 ? '#0f172a' : '#05424A' }}>
                        {c.balance > 0 ? `To Receive: ${money(c.balance)}` : 'Clear (₹0)'}
                      </div>
                      {c.balance > 0 && c.mobile && (
                        <button
                          onClick={() => handleSendWhatsAppReminder(c.name, c.mobile, c.balance)}
                          style={{
                            marginTop: 4,
                            padding: '5px 9px',
                            borderRadius: 6,
                            background: '#05424A',
                            color: '#ffffff',
                            fontSize: 11,
                            fontWeight: 700,
                            border: 'none',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <MessageCircle size={12} /> Send WhatsApp Alert
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Suppliers Khata */}
          <div style={{ background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0', padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building2 size={18} color="#05424A" />
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                  Suppliers &amp; Vendors ({supplierKhataFilter === 'due' ? `${metrics.dueSupplierCount} Due` : (data.suppliers || []).length})
                </h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', background: '#f1f5f9', padding: 2, borderRadius: 8 }}>
                  <button
                    onClick={() => setSupplierKhataFilter('due')}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 6,
                      fontSize: 11.5,
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                      background: supplierKhataFilter === 'due' ? '#05424A' : 'transparent',
                      color: supplierKhataFilter === 'due' ? '#ffffff' : '#64748b',
                    }}
                  >
                    Only Due ({metrics.dueSupplierCount})
                  </button>
                  <button
                    onClick={() => setSupplierKhataFilter('all')}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 6,
                      fontSize: 11.5,
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                      background: supplierKhataFilter === 'all' ? '#05424A' : 'transparent',
                      color: supplierKhataFilter === 'all' ? '#ffffff' : '#64748b',
                    }}
                  >
                    All ({(data.suppliers || []).length})
                  </button>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#0f172a' }}>
                  Payables: {money(metrics.payables)}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {supplierListWithBalance.length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', color: '#032B30', background: '#eef5f6', borderRadius: 10, border: '1px solid #c2d7da' }}>
                  <CheckCircle2 size={24} color="#05424A" style={{ margin: '0 auto 6px' }} />
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>All Supplier Accounts Clear!</div>
                  <div style={{ fontSize: 12, color: '#05424A', marginTop: 2 }}>No pending payables / dues.</div>
                </div>
              ) : (
                supplierListWithBalance.map((s) => (
                  <div
                    key={s.id}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      border: '1.5px solid',
                      borderColor: s.balance > 0 ? '#c2d7da' : '#e2e8f0',
                      background: s.balance > 0 ? '#eef5f6' : '#f8fafc',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 14 }}>{s.name}</div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>📞 {s.mobile || s.contact || 'No phone'}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 900, fontSize: 14, color: s.balance > 0 ? '#0f172a' : '#05424A' }}>
                        {s.balance > 0 ? `To Pay: ${money(s.balance)}` : 'Clear (₹0)'}
                      </div>
                      <button
                        onClick={() => {
                          setPaymentOutForm({
                            partyType: 'Supplier',
                            partyId: s.id,
                            partyName: s.name,
                            partyMobile: s.mobile || '',
                            amount: s.balance > 0 ? String(s.balance) : '',
                            mode: 'Cash',
                            referenceNo: '',
                            notes: `Payment for ${s.name}`,
                          });
                          setPaymentOutModalOpen(true);
                        }}
                        style={{
                          marginTop: 4,
                          padding: '5px 9px',
                          borderRadius: 6,
                          background: '#05424A',
                          color: '#ffffff',
                          fontSize: 11,
                          fontWeight: 700,
                          border: 'none',
                          cursor: 'pointer',
                        }}
                      >
                        + Pay Supplier
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB CONTENT 3: SALES INVOICES ─── */}
      {activeTab === 'invoices' && (
        <div style={{ background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0', padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
              Sales Estimates ({(data.invoices || []).length})
            </h3>
            <button
              onClick={() => setSaleModalOpen(true)}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                background: '#05424A',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: 13,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              + New Sale Estimate
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'left', fontWeight: 700 }}>
                  <th style={{ padding: '10px 14px' }}>Estimate No</th>
                  <th style={{ padding: '10px 14px' }}>Date</th>
                  <th style={{ padding: '10px 14px' }}>Customer</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Total</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Paid</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Balance</th>
                  <th style={{ padding: '10px 14px', textAlign: 'center' }}>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {(data.invoices || []).map((inv) => (
                  <tr key={inv.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 700, color: '#0f172a' }}>{formatEstimateNo(inv.no)}</td>
                    <td style={{ padding: '10px 14px', color: '#64748b' }}>{fmtDate(inv.date)}</td>
                    <td style={{ padding: '10px 14px', fontWeight: 600 }}>{inv.customer}</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800 }}>{money(inv.total)}</td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', color: '#05424A', fontWeight: 700 }}>
                      {money((inv.paid || 0) + (inv.advance || 0))}
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', color: (inv.balance || 0) > 0 ? '#0f172a' : '#94a3b8', fontWeight: 700 }}>
                      {money(inv.balance || 0)}
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                      <button
                        onClick={() => setViewInvoice(inv)}
                        style={{
                          padding: '5px 12px',
                          borderRadius: 6,
                          background: '#f1f5f9',
                          border: '1px solid #cbd5e1',
                          fontSize: 12,
                          fontWeight: 700,
                          color: '#334155',
                          cursor: 'pointer',
                        }}
                      >
                        Receipt &amp; WhatsApp
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── TAB CONTENT 4: PURCHASES ─── */}
      {activeTab === 'purchases' && (
        <div style={{ background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0', padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
              Purchases &amp; Vendor Bills ({(data.purchases || []).length})
            </h3>
            <button
              onClick={() => setPurchaseModalOpen(true)}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                background: '#05424A',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: 13,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              + New Purchase Bill
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'left', fontWeight: 700 }}>
                  <th style={{ padding: '10px 14px' }}>Purchase No</th>
                  <th style={{ padding: '10px 14px' }}>Date</th>
                  <th style={{ padding: '10px 14px' }}>Supplier</th>
                  <th style={{ padding: '10px 14px' }}>Supplier Bill #</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Total</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Paid</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Balance</th>
                </tr>
              </thead>
              <tbody>
                {[...(data.purchases || [])]
                  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.no || '').localeCompare(a.no || ''))
                  .map((p) => {
                    const acc = purchaseAccounting.byPurchaseId[p.id];
                    const effPaid = acc ? acc.effectivePaid : Number(p.paid || 0);
                    const effDue = acc ? acc.effectiveDue : Number(p.balance || 0);
                    return (
                      <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px 14px', fontWeight: 700, color: '#0f172a' }}>{p.no}</td>
                        <td style={{ padding: '10px 14px', color: '#64748b' }}>{fmtDate(p.date)}</td>
                        <td style={{ padding: '10px 14px', fontWeight: 600 }}>{p.supplier}</td>
                        <td style={{ padding: '10px 14px', color: '#64748b' }}>{p.supplierInvoice || '—'}</td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 800 }}>{money(p.total)}</td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', color: '#05424A', fontWeight: 700 }}>
                          {money(effPaid)}
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'right', color: effDue > 0 ? '#0f172a' : '#94a3b8', fontWeight: 700 }}>
                          {effDue > 0 ? money(effDue) : 'Settled'}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── TAB CONTENT 5: DAILY CASH BOOK (ROJMEL) ─── */}
      {activeTab === 'rojmel' && (
        <div style={{ background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0', padding: 24, boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
          {/* Rojmel Header & Date / Mode Selector */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 16,
              marginBottom: 20,
              paddingBottom: 16,
              borderBottom: '1px solid #e2e8f0',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                <BookOpen size={22} color="#05424A" /> Daily Cash Book (Rojmel)
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                Daily record of cash inflows, expenses, and closing balance.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#f8fafc', padding: '4px 8px', borderRadius: 10, border: '1px solid #cbd5e1' }}>
                <Calendar size={15} color="#05424A" />
                <input
                  type="date"
                  value={rojmelDate}
                  onChange={(e) => setRojmelDate(e.target.value)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    fontSize: 13.5,
                    fontWeight: 700,
                    color: '#0f172a',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                />
              </div>

              <button
                onClick={() => window.print()}
                style={{
                  padding: '8px 16px',
                  borderRadius: 10,
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  color: '#334155',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Printer size={15} /> Print Rojmel
              </button>
            </div>
          </div>

          {/* Mode Filter & Search Bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 20,
              padding: '12px 16px',
              background: '#f8fafc',
              borderRadius: 12,
              border: '1px solid #e2e8f0',
            }}
          >
            {/* Mode Tabs */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#64748b', marginRight: 4 }}>
                <Filter size={13} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
                Payment Mode:
              </span>
              {[
                { id: 'all', label: '🔘 All Payments', color: '#0f172a' },
                { id: 'cash', label: '💵 Cash Only', color: '#032B30' },
                { id: 'online', label: '📱 UPI / Online', color: '#05424A' },
                { id: 'bank', label: '🏦 Bank Transfer', color: '#05424A' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRojmelModeFilter(tab.id as any)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    border: rojmelModeFilter === tab.id ? `1.5px solid ${tab.color}` : '1px solid #cbd5e1',
                    background: rojmelModeFilter === tab.id ? tab.color : '#ffffff',
                    color: rojmelModeFilter === tab.id ? '#ffffff' : '#475569',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, padding: '4px 10px', width: 220 }}>
              <Search size={14} color="#94a3b8" />
              <input
                type="text"
                placeholder="Search entries / bills..."
                value={rojmelSearch}
                onChange={(e) => setRojmelSearch(e.target.value)}
                style={{ border: 'none', outline: 'none', fontSize: 12, width: '100%', color: '#0f172a' }}
              />
              {rojmelSearch && (
                <button type="button" onClick={() => setRojmelSearch('')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}>
                  <X size={12} color="#94a3b8" />
                </button>
              )}
            </div>
          </div>

          {/* ─── 3-COLUMN ROJMEL GRID (JAMA | BALANCE | UDHAR) ─── */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: 16,
              alignItems: 'stretch',
            }}
          >
            {/* 📥 COLUMN 1 (LEFT): JAMA / CASH & ONLINE IN */}
            <div
              style={{
                background: '#eef5f6',
                borderRadius: 14,
                border: '1.5px solid #c2d7da',
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 14,
                  paddingBottom: 10,
                  borderBottom: '1px dashed #c2d7da',
                }}
              >
                <div>
                  <span style={{ fontSize: 13.5, fontWeight: 800, color: '#032B30', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ArrowDownLeft size={16} color="#05424A" /> 📥 JAMA / CASH &amp; ONLINE IN
                  </span>
                  <div style={{ fontSize: 11.5, color: '#05424A', marginTop: 2 }}>
                    {rojmelData.cashInList.length} Inflow Transactions
                  </div>
                </div>
                <span style={{ fontSize: 18, fontWeight: 900, color: '#032B30' }}>
                  +{money(rojmelData.totalIn)}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 460, overflowY: 'auto', flex: 1, paddingRight: 4 }}>
                {rojmelData.cashInList.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#c2d7da', textAlign: 'center', padding: '40px 0' }}>
                    No inflow entries recorded for this date.
                  </div>
                ) : (
                  rojmelData.cashInList.map((item) => {
                    const isCash = (item.mode || 'cash').toLowerCase().includes('cash') || (item.mode || '').includes('રોકડ');
                    const isUpi = (item.mode || '').toLowerCase().includes('upi') || (item.mode || '').toLowerCase().includes('gpay');
                    const isBank = (item.mode || '').toLowerCase().includes('bank');

                    return (
                      <div
                        key={item.id}
                        style={{
                          padding: '10px 12px',
                          background: '#ffffff',
                          borderRadius: 10,
                          border: '1px solid #eef5f6',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: 13, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.title}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.subtitle}
                          </div>
                          <div style={{ marginTop: 4, display: 'flex', gap: 6, alignItems: 'center' }}>
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '2px 6px',
                                borderRadius: 4,
                                background: isCash ? '#eef5f6' : isUpi ? '#eef5f6' : isBank ? '#eef5f6' : '#f1f5f9',
                                color: isCash ? '#032B30' : isUpi ? '#05424A' : isBank ? '#032B30' : '#334155',
                              }}
                            >
                              {isCash ? '💵 Cash' : isUpi ? '📱 UPI / Online' : isBank ? '🏦 Bank' : `💳 ${item.mode}`}
                            </span>
                            {item.time && <span style={{ fontSize: 10.5, color: '#94a3b8' }}>🕒 {item.time}</span>}
                          </div>
                        </div>
                        <div style={{ fontWeight: 900, fontSize: 14, color: '#05424A', whiteSpace: 'nowrap' }}>
                          +{money(item.amount)}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* ⚖️ COLUMN 2 (MIDDLE): NET DAILY BALANCE */}
            <div
              style={{
                background: 'linear-gradient(180deg, #eef5f6 0%, #eef5f6 100%)',
                borderRadius: 14,
                border: '1.5px solid #c2d7da',
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 14,
                    paddingBottom: 10,
                    borderBottom: '1px dashed #c2d7da',
                  }}
                >
                  <span style={{ fontSize: 13.5, fontWeight: 800, color: '#05424A', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Scale size={16} color="#05424A" /> ⚖️ NET DAILY BALANCE
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: 6,
                      background: '#ffffff',
                      color: '#05424A',
                      border: '1px solid #c2d7da',
                    }}
                  >
                    {fmtDate(rojmelDate)}
                  </span>
                </div>

                {/* Big Net Balance Highlight Box */}
                <div
                  style={{
                    background: '#ffffff',
                    borderRadius: 12,
                    padding: '16px 14px',
                    border: '1.5px solid #c2d7da',
                    textAlign: 'center',
                    marginBottom: 12,
                    boxShadow: '0 2px 8px rgba(5, 66, 74,0.08)',
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Today's Net Movement
                  </div>
                  <div
                    style={{
                      fontSize: 26,
                      fontWeight: 900,
                      color: rojmelData.netDayChange >= 0 ? '#05424A' : '#0f172a',
                      marginTop: 4,
                    }}
                  >
                    {rojmelData.netDayChange >= 0 ? `+${money(rojmelData.netDayChange)}` : money(rojmelData.netDayChange)}
                  </div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                    Inflow (+{money(rojmelData.totalIn)}) — Outflow (-{money(rojmelData.totalOut)})
                  </div>
                </div>

                {/* Opening & Closing Balance Badges */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                  <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: 10, border: '1px solid #eef5f6' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>Opening Balance</div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: '#334155', marginTop: 2 }}>
                      {money(rojmelData.openingBalance)}
                    </div>
                  </div>
                  <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: 10, border: '1px solid #eef5f6' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#05424A' }}>Closing Balance</div>
                    <div style={{ fontSize: 13.5, fontWeight: 900, color: rojmelData.closingBalance >= 0 ? '#05424A' : '#0f172a', marginTop: 2 }}>
                      {money(rojmelData.closingBalance)}
                    </div>
                  </div>
                </div>

                {/* Mode Breakdown Mini-Cards */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                  {/* Cash in Hand */}
                  <div style={{ background: '#ffffff', padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>💵 Cash In Drawer:</span>
                    <span style={{ fontSize: 13, fontWeight: 800, color: rojmelData.todayCashNet >= 0 ? '#05424A' : '#0f172a' }}>
                      {rojmelData.todayCashNet >= 0 ? `+${money(rojmelData.todayCashNet)}` : money(rojmelData.todayCashNet)}
                    </span>
                  </div>

                  {/* UPI / Online */}
                  <div style={{ background: '#ffffff', padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>📱 UPI / Online:</span>
                    <span style={{ fontSize: 13, fontWeight: 800, color: rojmelData.todayUpiNet >= 0 ? '#05424A' : '#0f172a' }}>
                      {rojmelData.todayUpiNet >= 0 ? `+${money(rojmelData.todayUpiNet)}` : money(rojmelData.todayUpiNet)}
                    </span>
                  </div>

                  {/* Bank Account */}
                  <div style={{ background: '#ffffff', padding: '8px 12px', borderRadius: 8, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>🏦 Bank Account:</span>
                    <span style={{ fontSize: 13, fontWeight: 800, color: rojmelData.todayBankNet >= 0 ? '#05424A' : '#0f172a' }}>
                      {rojmelData.todayBankNet >= 0 ? `+${money(rojmelData.todayBankNet)}` : money(rojmelData.todayBankNet)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Quick Footer */}
              <div style={{ padding: '8px 10px', background: '#ffffff', borderRadius: 8, border: '1px dashed #c2d7da', fontSize: 11.5, color: '#05424A', textAlign: 'center', fontWeight: 700 }}>
                📊 Total {rojmelData.cashInList.length} Inflows • {rojmelData.cashOutList.length} Outflows
              </div>
            </div>

            {/* 📤 COLUMN 3 (RIGHT): UDHAR / CASH & ONLINE OUT */}
            <div
              style={{
                background: '#f1f5f9',
                borderRadius: 14,
                border: '1.5px solid #cbd5e1',
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 14,
                  paddingBottom: 10,
                  borderBottom: '1px dashed #cbd5e1',
                }}
              >
                <div>
                  <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ArrowUpRight size={16} color="#05424A" /> 📤 UDHAR / CASH &amp; ONLINE OUT
                  </span>
                  <div style={{ fontSize: 11.5, color: '#032B30', marginTop: 2 }}>
                    {rojmelData.cashOutList.length} Outflow Transactions
                  </div>
                </div>
                <span style={{ fontSize: 18, fontWeight: 900, color: '#0f172a' }}>
                  -{money(rojmelData.totalOut)}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 460, overflowY: 'auto', flex: 1, paddingRight: 4 }}>
                {rojmelData.cashOutList.length === 0 ? (
                  <div style={{ fontSize: 13, color: '#cbd5e1', textAlign: 'center', padding: '40px 0' }}>
                    No outflow entries recorded for this date.
                  </div>
                ) : (
                  rojmelData.cashOutList.map((item) => {
                    const isCash = (item.mode || 'cash').toLowerCase().includes('cash') || (item.mode || '').includes('રોકડ');
                    const isUpi = (item.mode || '').toLowerCase().includes('upi') || (item.mode || '').toLowerCase().includes('gpay');
                    const isBank = (item.mode || '').toLowerCase().includes('bank');

                    return (
                      <div
                        key={item.id}
                        style={{
                          padding: '10px 12px',
                          background: '#ffffff',
                          borderRadius: 10,
                          border: '1px solid #f1f5f9',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: 13, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.title}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.subtitle}
                          </div>
                          <div style={{ marginTop: 4, display: 'flex', gap: 6, alignItems: 'center' }}>
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '2px 6px',
                                borderRadius: 4,
                                background: isCash ? '#eef5f6' : isUpi ? '#eef5f6' : isBank ? '#eef5f6' : '#f1f5f9',
                                color: isCash ? '#032B30' : isUpi ? '#05424A' : isBank ? '#032B30' : '#334155',
                              }}
                            >
                              {isCash ? '💵 Cash' : isUpi ? '📱 UPI / Online' : isBank ? '🏦 Bank' : `💳 ${item.mode}`}
                            </span>
                            {item.category && <span style={{ fontSize: 10.5, color: '#94a3b8' }}>🏷️ {item.category}</span>}
                          </div>
                        </div>
                        <div style={{ fontWeight: 900, fontSize: 14, color: '#0f172a', whiteSpace: 'nowrap' }}>
                          -{money(item.amount)}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB CONTENT 6: FINANCIAL REPORTS (P&L) ─── */}
      {activeTab === 'reports' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
          {/* P&L Statement */}
          <div style={{ background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0', padding: 24 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              Profit &amp; Loss Overview (P&amp;L)
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#475569', fontWeight: 600 }}>Total Revenue / Sales:</span>
                <span style={{ fontWeight: 800, color: '#05424A' }}>
                  {money((data.invoices || []).reduce((acc, i) => acc + Number(i.total || 0), 0))}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#475569', fontWeight: 600 }}>Total Purchases (COGS):</span>
                <span style={{ fontWeight: 800, color: '#0f172a' }}>
                  -{money((data.purchases || []).reduce((acc, p) => acc + Number(p.total || 0), 0))}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ color: '#475569', fontWeight: 600 }}>Operating Expenses:</span>
                <span style={{ fontWeight: 800, color: '#0f172a' }}>
                  -{money((data.expenses || []).reduce((acc, e) => acc + Number(e.amount || 0), 0))}
                </span>
              </div>

              {(() => {
                const rev = (data.invoices || []).reduce((acc, i) => acc + Number(i.total || 0), 0);
                const cogs = (data.purchases || []).reduce((acc, p) => acc + Number(p.total || 0), 0);
                const exp = (data.expenses || []).reduce((acc, e) => acc + Number(e.amount || 0), 0);
                const net = rev - cogs - exp;

                return (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '16px 14px',
                      borderRadius: 10,
                      background: net >= 0 ? '#eef5f6' : '#f1f5f9',
                      border: `1.5px solid ${net >= 0 ? '#c2d7da' : '#cbd5e1'}`,
                      marginTop: 10,
                    }}
                  >
                    <span style={{ fontWeight: 800, color: net >= 0 ? '#032B30' : '#0f172a' }}>
                      Net Salon Profit:
                    </span>
                    <span style={{ fontWeight: 900, fontSize: 18, color: net >= 0 ? '#05424A' : '#032B30' }}>
                      {money(net)}
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Expense Category Breakdown */}
          <div style={{ background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0', padding: 24 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              Expense Breakdown by Category
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {EXPENSE_CATEGORIES.map((cat) => {
                const total = (data.expenses || [])
                  .filter((e) => e.category === cat)
                  .reduce((acc, e) => acc + Number(e.amount || 0), 0);

                if (total <= 0) return null;

                return (
                  <div
                    key={cat}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 8,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontWeight: 600, color: '#334155' }}>{cat}</span>
                    <span style={{ fontWeight: 800, color: '#0f172a' }}>{money(total)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL 1: QUICK SALE ─── */}
      <Modal isOpen={saleModalOpen} onClose={() => setSaleModalOpen(false)} title="Record New Sale (Vyapar Pro)">
        <form onSubmit={handleCreateSale} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Customer Name</label>
            <input
              type="text"
              placeholder="e.g. Pooja Patel"
              value={saleForm.customer}
              onChange={(e) => setSaleForm({ ...saleForm, customer: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Customer Mobile</label>
            <input
              type="tel"
              placeholder="10-digit number"
              value={saleForm.mobile}
              onChange={(e) => setSaleForm({ ...saleForm, mobile: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Service / Package Name</label>
            <input
              type="text"
              placeholder="e.g. Bridal HD Makeup + Hair Spa"
              value={saleForm.serviceName}
              onChange={(e) => setSaleForm({ ...saleForm, serviceName: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Total Amount (₹) *</label>
              <input
                type="number"
                placeholder="₹ Amount"
                required
                value={saleForm.total}
                onChange={(e) => setSaleForm({ ...saleForm, total: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Paid Amount (₹)</label>
              <input
                type="number"
                placeholder="Leave blank if fully paid"
                value={saleForm.paid}
                onChange={(e) => setSaleForm({ ...saleForm, paid: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Payment Mode</label>
            <select
              value={saleForm.mode}
              onChange={(e) => setSaleForm({ ...saleForm, mode: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            >
              {getPaymentOptions(paymentModes, [saleForm.mode]).map((p) => (
                <option key={p} value={p}>
                  {getPaymentOptionIcon(p)} {p}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            style={{
              padding: '12px',
              borderRadius: 8,
              background: '#05424A',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: 14,
              border: 'none',
              cursor: 'pointer',
              marginTop: 6,
            }}
          >
            Save Sale Estimate
          </button>
        </form>
      </Modal>

      {/* ─── MODAL 2: QUICK PURCHASE ─── */}
      <Modal isOpen={purchaseModalOpen} onClose={() => setPurchaseModalOpen(false)} title="Record Purchase (Vendor Bill)">
        <form onSubmit={handleCreatePurchase} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Supplier Name</label>
            <input
              type="text"
              placeholder="e.g. L'Oreal Professional / Matrix Distributor"
              value={purchaseForm.supplierName}
              onChange={(e) => setPurchaseForm({ ...purchaseForm, supplierName: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Supplier Bill / Invoice #</label>
            <input
              type="text"
              placeholder="e.g. GST-9982"
              value={purchaseForm.supplierInvoice}
              onChange={(e) => setPurchaseForm({ ...purchaseForm, supplierInvoice: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Product / Item Name</label>
            <input
              type="text"
              placeholder="e.g. Hair Serum Box (10 pcs)"
              value={purchaseForm.productName}
              onChange={(e) => setPurchaseForm({ ...purchaseForm, productName: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Total Amount (₹) *</label>
              <input
                type="number"
                placeholder="₹ Total"
                required
                value={purchaseForm.rate}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, rate: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Paid Amount (₹)</label>
              <input
                type="number"
                placeholder="Leave blank if fully paid"
                value={purchaseForm.paid}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, paid: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Payment Mode</label>
            <select
              value={purchaseForm.mode}
              onChange={(e) => setPurchaseForm({ ...purchaseForm, mode: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            >
              {getPaymentOptions(paymentModes, [purchaseForm.mode]).map((p) => (
                <option key={p} value={p}>
                  {getPaymentOptionIcon(p)} {p}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            style={{
              padding: '12px',
              borderRadius: 8,
              background: '#05424A',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: 14,
              border: 'none',
              cursor: 'pointer',
              marginTop: 6,
            }}
          >
            Save Purchase Bill
          </button>
        </form>
      </Modal>

      {/* ─── MODAL 3: PAYMENT IN ─── */}
      <Modal isOpen={paymentInModalOpen} onClose={() => setPaymentInModalOpen(false)} title="Record Payment Received (Payment-In)">
        <form onSubmit={handleCreatePaymentIn} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Customer / Party Name *</label>
            <input
              type="text"
              placeholder="e.g. Ananya Sharma"
              required
              value={paymentInForm.partyName}
              onChange={(e) => setPaymentInForm({ ...paymentInForm, partyName: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Amount Received (₹) *</label>
            <input
              type="number"
              placeholder="₹ Amount"
              required
              value={paymentInForm.amount}
              onChange={(e) => setPaymentInForm({ ...paymentInForm, amount: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Received Via</label>
            <select
              value={paymentInForm.mode}
              onChange={(e) => setPaymentInForm({ ...paymentInForm, mode: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            >
              {getPaymentOptions(paymentModes, [paymentInForm.mode]).map((p) => (
                <option key={p} value={p}>
                  {getPaymentOptionIcon(p)} {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Notes / Reference</label>
            <input
              type="text"
              placeholder="e.g. Bridal advance / settlement"
              value={paymentInForm.notes}
              onChange={(e) => setPaymentInForm({ ...paymentInForm, notes: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <button
            type="submit"
            style={{
              padding: '12px',
              borderRadius: 8,
              background: '#05424A',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: 14,
              border: 'none',
              cursor: 'pointer',
              marginTop: 6,
            }}
          >
            Save Payment In
          </button>
        </form>
      </Modal>

      {/* ─── MODAL 4: PAYMENT OUT ─── */}
      <Modal isOpen={paymentOutModalOpen} onClose={() => setPaymentOutModalOpen(false)} title="Record Payment Made (Payment-Out)">
        <form onSubmit={handleCreatePaymentOut} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Supplier / Vendor Name *</label>
            <input
              type="text"
              placeholder="e.g. Beauty Wholesale Agency"
              required
              value={paymentOutForm.partyName}
              onChange={(e) => setPaymentOutForm({ ...paymentOutForm, partyName: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Amount Paid (₹) *</label>
            <input
              type="number"
              placeholder="₹ Amount"
              required
              value={paymentOutForm.amount}
              onChange={(e) => setPaymentOutForm({ ...paymentOutForm, amount: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Paid Via</label>
            <select
              value={paymentOutForm.mode}
              onChange={(e) => setPaymentOutForm({ ...paymentOutForm, mode: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            >
              {getPaymentOptions(paymentModes, [paymentOutForm.mode]).map((p) => (
                <option key={p} value={p}>
                  {getPaymentOptionIcon(p)} {p}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            style={{
              padding: '12px',
              borderRadius: 8,
              background: '#05424A',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: 14,
              border: 'none',
              cursor: 'pointer',
              marginTop: 6,
            }}
          >
            Save Payment Out
          </button>
        </form>
      </Modal>

      {/* ─── MODAL 5: EXPENSE ─── */}
      <Modal isOpen={expenseModalOpen} onClose={() => setExpenseModalOpen(false)} title="Record Operating Expense">
        <form onSubmit={handleCreateExpense} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Category *</label>
            <select
              value={expenseForm.category}
              onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Amount (₹) *</label>
            <input
              type="number"
              placeholder="₹ Amount"
              required
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Paid To (Person / Vendor)</label>
            <input
              type="text"
              placeholder="e.g. Tea stall, Torrent Power, Landlord"
              value={expenseForm.paidTo}
              onChange={(e) => setExpenseForm({ ...expenseForm, paidTo: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Payment Source</label>
            <select
              value={expenseForm.mode}
              onChange={(e) => setExpenseForm({ ...expenseForm, mode: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            >
              {getPaymentOptions(paymentModes, [expenseForm.mode]).map((p) => (
                <option key={p} value={p}>
                  {getPaymentOptionIcon(p)} {p}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            style={{
              padding: '12px',
              borderRadius: 8,
              background: '#05424A',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: 14,
              border: 'none',
              cursor: 'pointer',
              marginTop: 6,
            }}
          >
            Save Expense
          </button>
        </form>
      </Modal>

      {/* ─── MODAL 6: PARTY (CUSTOMER / SUPPLIER) ─── */}
      <Modal isOpen={partyModalOpen} onClose={() => setPartyModalOpen(false)} title="Create New Party (Khata Book)">
        <form onSubmit={handleCreateParty} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Party Type</label>
            <div style={{ display: 'flex', gap: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
                <input
                  type="radio"
                  name="partyType"
                  checked={partyForm.type === 'Customer'}
                  onChange={() => setPartyForm({ ...partyForm, type: 'Customer', openingType: 'To Receive' })}
                />
                Customer
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
                <input
                  type="radio"
                  name="partyType"
                  checked={partyForm.type === 'Supplier'}
                  onChange={() => setPartyForm({ ...partyForm, type: 'Supplier', openingType: 'To Pay' })}
                />
                Supplier / Vendor
              </label>
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Party Name *</label>
            <input
              type="text"
              placeholder="e.g. Radhika Bridal Wear"
              required
              value={partyForm.name}
              onChange={(e) => setPartyForm({ ...partyForm, name: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Mobile Number</label>
            <input
              type="tel"
              placeholder="10-digit mobile"
              value={partyForm.mobile}
              onChange={(e) => setPartyForm({ ...partyForm, mobile: e.target.value })}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Opening Balance (₹)</label>
              <input
                type="number"
                placeholder="0"
                value={partyForm.openingBalance}
                onChange={(e) => setPartyForm({ ...partyForm, openingBalance: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Balance Type</label>
              <select
                value={partyForm.openingType}
                onChange={(e) => setPartyForm({ ...partyForm, openingType: e.target.value as any })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              >
                <option value="To Receive">To Receive (Get)</option>
                <option value="To Pay">To Pay (Payable)</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            style={{
              padding: '12px',
              borderRadius: 8,
              background: '#05424A',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: 14,
              border: 'none',
              cursor: 'pointer',
              marginTop: 6,
            }}
          >
            Create Party
          </button>
        </form>
      </Modal>

      {/* ─── MODAL 7: BANK ACCOUNTS & UPI MANAGEMENT ─── */}
      <Modal isOpen={bankModalOpen} onClose={() => setBankModalOpen(false)} title="🏦 Bank Accounts & UPI Management">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Add Bank Form */}
          <form
            onSubmit={handleCreateBank}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              background: '#f8fafc',
              padding: 16,
              borderRadius: 12,
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Landmark size={16} color="#05424A" /> + Add New Bank Account / UPI ID
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Bank / Account Name *</label>
              <input
                type="text"
                placeholder="e.g. HDFC Bank, SBI Current, GPay UPI"
                required
                value={bankForm.name}
                onChange={(e) => setBankForm({ ...bankForm, name: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Account Number</label>
                <input
                  type="text"
                  placeholder="e.g. 50200012345678"
                  value={bankForm.accountNo}
                  onChange={(e) => setBankForm({ ...bankForm, accountNo: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>IFSC Code</label>
                <input
                  type="text"
                  placeholder="e.g. HDFC0001234"
                  value={bankForm.ifsc}
                  onChange={(e) => setBankForm({ ...bankForm, ifsc: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>UPI ID (VPA)</label>
                <input
                  type="text"
                  placeholder="e.g. shreebeauty@okaxis"
                  value={bankForm.upiId}
                  onChange={(e) => setBankForm({ ...bankForm, upiId: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>Opening Balance (₹)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={bankForm.openingBalance}
                  onChange={(e) => setBankForm({ ...bankForm, openingBalance: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                />
              </div>
            </div>
            <button
              type="submit"
              style={{
                padding: '10px 16px',
                borderRadius: 8,
                background: '#05424A',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: 13.5,
                border: 'none',
                cursor: 'pointer',
                marginTop: 4,
              }}
            >
              Add Bank Account
            </button>
          </form>

          {/* Existing Bank Accounts List */}
          <div>
            <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', marginBottom: 10 }}>
              Saved Bank &amp; UPI Accounts ({(data.bankAccounts || []).length})
            </div>
            {(data.bankAccounts || []).length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: 13, background: '#f8fafc', borderRadius: 10 }}>
                No custom bank accounts added yet. (Default: HDFC / ICICI / Online)
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 240, overflowY: 'auto' }}>
                {(data.bankAccounts || []).map((acc: BankAccount) => (
                  <div
                    key={acc.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      background: '#ffffff',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Landmark size={14} color="#05424A" /> {acc.name}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        {acc.accountNo ? `A/c: ${acc.accountNo}` : ''} {acc.ifsc ? `• IFSC: ${acc.ifsc}` : ''} {acc.upiId ? `• UPI: ${acc.upiId}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Opening Bal</div>
                        <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a' }}>{money(acc.openingBalance || 0)}</div>
                      </div>
                      <button
                        onClick={() => handleDeleteBank(acc.id, acc.name)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#0f172a',
                          cursor: 'pointer',
                          padding: 4,
                        }}
                        title="Delete Bank Account"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* ─── PURCHASE BILL RECEIPT MODAL ─── */}
      {viewPurchase && (
        <Modal
          isOpen={!!viewPurchase}
          onClose={() => setViewPurchase(null)}
          title={`🛒 Purchase Bill — ${viewPurchase.no || 'Details'}`}
          wide
          footer={
            <button className="btn btn-primary" onClick={() => setViewPurchase(null)}>
              Close
            </button>
          }
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16, background: '#f8fafc', padding: 14, borderRadius: 10, border: '1px solid var(--border)' }}>
            <div>
              <div><b>Supplier:</b> {viewPurchase.supplier}</div>
              <div><b>Date:</b> {fmtDate(viewPurchase.date)}</div>
              <div><b>Payment Account:</b> {viewPurchase.mode}</div>
            </div>
            <div>
              <div><b>Invoice Ref:</b> {viewPurchase.supplierInvoice || '—'}</div>
              <div><b>Due Date:</b> {fmtDate(viewPurchase.dueDate) || '—'}</div>
              <div><b>Status:</b> {(viewPurchase.balance || 0) <= 0 ? '✓ Fully Paid' : `⚠️ Due ${money(viewPurchase.balance || 0)}`}</div>
            </div>
          </div>

          <div className="table-wrap" style={{ marginBottom: 14 }}>
            <table>
              <thead>
                <tr>
                  <th>Barcode</th>
                  <th>Product</th>
                  <th>Expiry Date</th>
                  <th>Qty</th>
                  <th>Buy Rate</th>
                  <th>MRP</th>
                  <th style={{ textAlign: 'center' }}>Margin %</th>
                  <th>GST %</th>
                  <th style={{ textAlign: 'right' }}>Item Order Total</th>
                </tr>
              </thead>
              <tbody>
                {(viewPurchase.lines || []).map((l: any, i: number) => {
                  const lineSub = Number(l.qty || 0) * Number(l.rate || 0);
                  const lineGst = (lineSub * Number(l.gst || 0)) / 100;
                  return (
                    <tr key={i}>
                      <td style={{ fontFamily: 'monospace', fontSize: 11.5 }}>{l.barcode || '—'}</td>
                      <td style={{ fontWeight: 700 }}>{l.name}</td>
                      <td style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {l.expiry ? fmtExpiry(l.expiry) : '—'}
                      </td>
                      <td style={{ fontWeight: 700, textAlign: 'center' }}>{l.qty}</td>
                      <td>{money(l.rate)}</td>
                      <td style={{ fontWeight: 600 }}>{l.mrp ? money(l.mrp) : '—'}</td>
                      <td style={{ textAlign: 'center' }}>
                        {Number(l.mrp) > 0 && Number(l.rate) > 0 ? (
                          (() => {
                            const margin = ((Number(l.mrp) - Number(l.rate)) / Number(l.mrp)) * 100;
                            const isHigh = margin >= 40;
                            const isMed = margin >= 20;
                            const isLow = margin > 0;
                            const marginText = (Number.isInteger(margin) ? margin.toFixed(0) : margin.toFixed(1)) + "%";
                            return (
                              <span
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: 800,
                                  padding: '2px 7px',
                                  borderRadius: 4,
                                  background: isHigh ? '#eef5f6' : isMed ? '#eef5f6' : isLow ? '#eef5f6' : '#f1f5f9',
                                  color: isHigh ? '#05424A' : isMed ? '#05424A' : isLow ? '#05424A' : '#0f172a',
                                }}
                                title={"Margin: " + margin.toFixed(1) + "% | Profit: ₹" + (Number(l.mrp) - Number(l.rate)).toFixed(2) + " per unit"}
                              >
                                {marginText}
                              </span>
                            );
                          })()
                        ) : '—'}
                      </td>
                      <td>{l.gst || 0}%</td>
                      <td style={{ fontWeight: 800, color: 'var(--teal)', textAlign: 'right' }}>{money(lineSub + lineGst)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
            <div style={{ minWidth: 260 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13 }}>
                <span style={{ color: '#64748b' }}>Order Subtotal</span>
                <span>{money((viewPurchase.lines || []).reduce((s: number, l: any) => s + (l.qty || 0) * (l.rate || 0), 0))}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13 }}>
                <span style={{ color: '#64748b' }}>Total GST</span>
                <span>{money((viewPurchase.lines || []).reduce((s: number, l: any) => s + ((l.qty || 0) * (l.rate || 0) * (l.gst || 0)) / 100, 0))}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 15, fontWeight: 800, borderTop: '1px solid #e2e8f0', marginTop: 4 }}>
                <span>Grand Total</span>
                <span style={{ color: 'var(--teal)' }}>{money(viewPurchase.total)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13, color: '#05424A' }}>
                <span>Paid Amount</span>
                <span>{money(viewPurchase.paid)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13, fontWeight: 700, color: (viewPurchase.balance || 0) > 0 ? '#0f172a' : '#05424A' }}>
                <span>Balance Due</span>
                <span>{money(viewPurchase.balance || 0)}</span>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ─── TOTAL BALANCE BREAKDOWN MODAL ─── */}
      {totalBalanceModalOpen && (
        <Modal
          isOpen={totalBalanceModalOpen}
          onClose={() => setTotalBalanceModalOpen(false)}
          title="TOTAL BALANCE — Mathematical Breakdown"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Top 2 Big Hero Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
              {/* Card 1: Ready Cash, Bank & Stock */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #eef5f6 0%, #eef5f6 100%)',
                  border: '2px solid #0a5a65',
                  borderRadius: 14,
                  padding: '14px 16px',
                  boxShadow: '0 4px 14px rgba(5, 66, 74, 0.15)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#032B30', textTransform: 'uppercase' }}>
                    Total Liquid Balance
                  </span>
                  <div style={{ width: 26, height: 26, borderRadius: '50%', background: '#c2d7da', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#05424A' }}>
                    <Wallet size={14} />
                  </div>
                </div>
                <div style={{ fontSize: 26, fontWeight: 900, color: '#032B30', margin: '6px 0 2px' }}>
                  {money(metrics.totalBalance)}
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#05424A' }}>
                  Liquid Cash &amp; Bank (Net in Hand)
                </div>
                <div style={{ fontSize: 11, color: '#05424A', marginTop: 4, fontWeight: 600 }}>
                  Cash: {money(metrics.cashInHand)} • Bank &amp; UPI: {money(metrics.bankUpiBalance)}
                </div>
              </div>

              {/* Card 2: Net Position after Payables */}
              <div
                style={{
                  background: metrics.netPosition >= 0 ? 'linear-gradient(135deg, #eef5f6 0%, #eef5f6 100%)' : 'linear-gradient(135deg, #f1f5f9 0%, #f1f5f9 100%)',
                  border: metrics.netPosition >= 0 ? '2px solid #c2d7da' : '2px solid #cbd5e1',
                  borderRadius: 14,
                  padding: '14px 16px',
                  boxShadow: metrics.netPosition >= 0 ? '0 4px 14px rgba(5, 66, 74, 0.15)' : '0 4px 14px rgba(15, 23, 42, 0.15)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: metrics.netPosition >= 0 ? '#032B30' : '#0f172a', textTransform: 'uppercase' }}>
                    NET POSITION
                  </span>
                  <div style={{ width: 26, height: 26, borderRadius: '50%', background: metrics.netPosition >= 0 ? '#c2d7da' : '#cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: metrics.netPosition >= 0 ? '#05424A' : '#05424A' }}>
                    <Scale size={14} />
                  </div>
                </div>
                <div style={{ fontSize: 26, fontWeight: 900, color: metrics.netPosition >= 0 ? '#032B30' : '#0f172a', margin: '6px 0 2px' }}>
                  {metrics.netPosition >= 0 ? `+${money(metrics.netPosition)}` : money(metrics.netPosition)}
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: metrics.netPosition >= 0 ? '#05424A' : '#032B30' }}>
                  {metrics.netPosition >= 0 ? 'Surplus / Balanced after all supplier liabilities' : 'Deficit after paying supplier liabilities'}
                </div>
                <div style={{ fontSize: 11, color: metrics.netPosition >= 0 ? '#05424A' : '#0f172a', marginTop: 4, fontWeight: 600 }}>
                  Total Assets (Cash + Stock): +{money(metrics.totalLiquidBalance + metrics.stockValuation)} • Liabilities: -{money(metrics.payables)}
                </div>
              </div>
            </div>

            {/* Step-by-Step Mathematical Formula */}
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                padding: '12px 16px',
                fontSize: 12,
                color: '#334155',
              }}
            >
              <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calculator size={14} color="#05424A" />
                <span>Step-by-Step Mathematical Calculation:</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px dashed #cbd5e1' }}>
                  <span style={{ color: '#05424A', fontWeight: 700 }}>[+] Cash In Hand (Drawer):</span>
                  <span style={{ fontWeight: 800, color: '#05424A' }}>+{money(metrics.cashInHand)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px dashed #cbd5e1' }}>
                  <span style={{ color: '#05424A', fontWeight: 700 }}>[+] Bank &amp; UPI Balance:</span>
                  <span style={{ fontWeight: 800, color: '#05424A' }}>+{money(metrics.bankUpiBalance)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '2px solid #cbd5e1', fontWeight: 800 }}>
                  <span style={{ color: '#032B30' }}>[=] Total Liquid Balance (Net in Hand):</span>
                  <span style={{ color: '#032B30', fontSize: 14 }}>{money(metrics.totalBalance)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px dashed #cbd5e1' }}>
                  <span style={{ color: '#05424A', fontWeight: 700 }}>[+] Warehouse Stock Inventory Value:</span>
                  <span style={{ fontWeight: 800, color: '#05424A' }}>+{money(metrics.stockValuation)}</span>
                </div>
                {metrics.activeAdvances > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px dashed #cbd5e1', fontSize: 11.5, background: '#eef5f6', borderRadius: 6, margin: '2px 0' }}>
                    <span style={{ color: '#05424A', fontWeight: 700 }}>[ℹ] Booking Advances (Added to Cash upon Estimate generation):</span>
                    <span style={{ fontWeight: 800, color: '#05424A' }}>{money(metrics.activeAdvances)} ({metrics.activeAdvanceCount} Bookings)</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px dashed #cbd5e1', fontSize: 11.5 }}>
                  <span style={{ color: '#05424A' }}>[+] Customer Receivables (You'll Get):</span>
                  <span style={{ fontWeight: 700, color: '#05424A' }}>+{money(metrics.receivables)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px dashed #cbd5e1', fontSize: 11.5 }}>
                  <span style={{ color: '#05424A' }}>[+] Booking Balance Due (Future Inflow):</span>
                  <span style={{ fontWeight: 700, color: '#05424A' }}>+{money(metrics.activeBalanceDue)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px dashed #cbd5e1', fontSize: 11.5 }}>
                  <span style={{ color: '#05424A' }}>[-] Supplier Payables (You'll Pay):</span>
                  <span style={{ fontWeight: 700, color: '#05424A' }}>-{money(metrics.payables)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontWeight: 900, fontSize: 13 }}>
                  <span style={{ color: metrics.netPosition >= 0 ? '#05424A' : '#0f172a' }}>
                    [=] NET POSITION:
                  </span>
                  <span style={{ color: metrics.netPosition >= 0 ? '#05424A' : '#0f172a' }}>
                    {metrics.netPosition >= 0 ? `+${money(metrics.netPosition)}` : money(metrics.netPosition)}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 }}>
              <button
                type="button"
                onClick={() => {
                  setTotalBalanceModalOpen(false);
                  setActiveTab('rojmel');
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: '1.5px solid #05424A',
                  background: '#eef5f6',
                  color: '#05424A',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <BookOpen size={14} /> <span>Open Daily Cashbook</span>
              </button>

              <button
                type="button"
                onClick={() => setTotalBalanceModalOpen(false)}
                style={{
                  padding: '8px 20px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#0f172a',
                  color: '#ffffff',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ─── EDIT TRANSACTION MODAL ─── */}
      {editTxModalOpen && editingTx && (
        <Modal
          isOpen={editTxModalOpen}
          onClose={() => {
            setEditTxModalOpen(false);
            setEditingTx(null);
          }}
          title={`✏️ Edit ${editingTx.type} #${editingTx.billNo}`}
        >
          <form onSubmit={handleSaveEditTx} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Party Name */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#334155' }}>
                {editingTx.type === 'Sale'
                  ? 'Customer Name *'
                  : editingTx.type === 'Purchase' || editingTx.type === 'Payment Out'
                  ? 'Supplier / Vendor Name *'
                  : editingTx.type === 'Expense'
                  ? 'Expense Description / Paid To *'
                  : 'Party Name *'}
              </label>
              <input
                type="text"
                required
                value={editForm.partyName}
                onChange={(e) => setEditForm({ ...editForm, partyName: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                placeholder="Enter party / vendor / customer name"
              />
            </div>

            {/* Mobile (for Sale, Payment In, Payment Out) */}
            {(editingTx.type === 'Sale' || editingTx.type === 'Payment In' || editingTx.type === 'Payment Out') && (
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#334155' }}>
                  Mobile Number (Optional)
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={editForm.partyMobile}
                  onChange={(e) => setEditForm({ ...editForm, partyMobile: e.target.value.replace(/\D/g, '') })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                  placeholder="10-digit mobile number"
                />
              </div>
            )}

            {/* Supplier Invoice # for Purchases */}
            {editingTx.type === 'Purchase' && (
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#334155' }}>
                  Supplier Bill / Invoice #
                </label>
                <input
                  type="text"
                  value={editForm.supplierInvoice}
                  onChange={(e) => setEditForm({ ...editForm, supplierInvoice: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                  placeholder="e.g. GST-9982"
                />
              </div>
            )}

            {/* Date */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#334155' }}>
                Transaction Date *
              </label>
              <input
                type="date"
                required
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
            </div>

            {/* Amounts Grid */}
            {editingTx.type === 'Purchase' || editingTx.type === 'Sale' ? (
              <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 10, border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#334155' }}>
                      Total Bill Amount (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={editForm.totalAmount || ''}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setEditForm((prev) => ({
                          ...prev,
                          totalAmount: val,
                          balanceDue: Math.max(0, val - Number(prev.paidAmount || 0)),
                        }));
                      }}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontWeight: 700 }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <label style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                        Paid Amount (₹)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setEditForm((prev) => ({
                            ...prev,
                            paidAmount: prev.totalAmount,
                            balanceDue: 0,
                          }));
                        }}
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: '#05424A',
                          background: '#eef5f6',
                          border: '1px solid #c2d7da',
                          borderRadius: 4,
                          padding: '1px 6px',
                          cursor: 'pointer',
                        }}
                      >
                        ⚡ Full Paid
                      </button>
                    </div>
                    <input
                      type="number"
                      min="0"
                      value={editForm.paidAmount !== undefined ? editForm.paidAmount : ''}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setEditForm((prev) => ({
                          ...prev,
                          paidAmount: val,
                          balanceDue: Math.max(0, Number(prev.totalAmount || 0) - val),
                        }));
                      }}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontWeight: 700, color: '#05424A' }}
                    />
                  </div>
                </div>

                {/* Remaining Balance Due Display */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 8px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 12.5, fontWeight: 700 }}>
                  <span style={{ color: '#64748b' }}>Remaining Balance Due:</span>
                  <span style={{ color: editForm.balanceDue > 0 ? '#0f172a' : '#05424A', fontSize: 13 }}>
                    {money(editForm.balanceDue)}
                  </span>
                </div>
              </div>
            ) : (
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#334155' }}>
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={editForm.totalAmount || ''}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setEditForm((prev) => ({
                      ...prev,
                      totalAmount: val,
                      paidAmount: val,
                      balanceDue: 0,
                    }));
                  }}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontWeight: 700 }}
                />
              </div>
            )}

            {/* Category for Expense */}
            {editingTx.type === 'Expense' && (
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#334155' }}>
                  Expense Category
                </label>
                <select
                  value={editForm.category}
                  onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Payment Mode */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#334155' }}>
                Payment Mode / Account
              </label>
              <select
                value={editForm.paymentMode}
                onChange={(e) => setEditForm({ ...editForm, paymentMode: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              >
                {getPaymentOptions(paymentModes, [editForm.paymentMode]).map((p) => (
                  <option key={p} value={p}>
                    {getPaymentOptionIcon(p)} {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Notes */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: '#334155' }}>
                Notes / Remarks
              </label>
              <input
                type="text"
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
                placeholder="Optional notes or reference details"
              />
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
              <button
                type="button"
                onClick={() => {
                  setEditTxModalOpen(false);
                  setEditingTx(null);
                }}
                style={{
                  padding: '9px 18px',
                  borderRadius: 8,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#475569',
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  padding: '9px 20px',
                  borderRadius: 8,
                  border: 'none',
                  background: 'linear-gradient(135deg, #05424A 0%, #032B30 100%)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(5,66,74,0.25)',
                }}
              >
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ─── INVOICE RECEIPT MODAL ─── */}
      <InvoiceReceiptModal
        isOpen={!!viewInvoice}
        onClose={() => setViewInvoice(null)}
        invoice={viewInvoice}
        salonData={data}
      />
    </div>
  );
}
