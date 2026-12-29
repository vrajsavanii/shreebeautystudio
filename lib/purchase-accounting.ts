import { PaymentVoucher, Purchase, Supplier } from '@/types/salon';

export interface PurchaseAccountingEntry {
  /** Direct paid on bill + FIFO-allocated Payment-Out vouchers */
  effectivePaid: number;
  /** Unpaid portion remaining on this specific bill after FIFO settlement */
  effectiveDue: number;
  /** Unallocated supplier vouchers explicitly absorbed on this bill */
  voucherPaid: number;
  /** Cumulative unpaid due carried forward from earlier bills/opening + this bill */
  runningDue: number;
}

export interface PurchaseAccountingSummary {
  byPurchaseId: Record<string, PurchaseAccountingEntry>;
  dueBySupplierKey: Record<string, number>;
  dueSupplierCount: number;
  totalPurchases: number;
  totalPaid: number;
  totalDue: number;
  duesCount: number;
  settledCount: number;
}

/**
 * Computes FIFO bill-level settlement and chronological carry-forward running dues
 * across all purchases, supplier opening balances, and Payment-Out vouchers without
 * double-counting purchase-linked expense vouchers.
 */
export function computePurchaseAccounting(
  purchases: Purchase[],
  suppliers: Supplier[],
  vouchers: PaymentVoucher[]
): PurchaseAccountingSummary {
  const byPurchaseId: Record<string, PurchaseAccountingEntry> = {};
  const dueBySupplierKey: Record<string, number> = {};
  const purchaseIds = new Set(purchases.map((p) => p.id));

  const supplierById = new Map<string, Supplier>();
  const supplierByLowerName = new Map<string, Supplier>();
  suppliers.forEach((s) => {
    supplierById.set(s.id, s);
    if (s.name) supplierByLowerName.set(s.name.trim().toLowerCase(), s);
  });

  const resolveSupplierKeyForPurchase = (p: Purchase): string => {
    if (p.supplierId && supplierById.has(p.supplierId)) return p.supplierId;
    const byName = supplierByLowerName.get((p.supplier || '').trim().toLowerCase());
    if (byName) return byName.id;
    return p.supplierId || `name:${(p.supplier || '').trim().toLowerCase()}`;
  };

  const resolveSupplierKeyForVoucher = (v: PaymentVoucher): string | null => {
    if (v.partyId && supplierById.has(v.partyId)) return v.partyId;
    const byName = supplierByLowerName.get((v.partyName || '').trim().toLowerCase());
    if (byName) return byName.id;
    return v.partyId ? v.partyId : v.partyName ? `name:${v.partyName.trim().toLowerCase()}` : null;
  };

  // Group purchases by supplier
  const purchasesBySupplier = new Map<string, Purchase[]>();
  purchases.forEach((p) => {
    const key = resolveSupplierKeyForPurchase(p);
    const list = purchasesBySupplier.get(key) || [];
    list.push(p);
    purchasesBySupplier.set(key, list);
  });

  // Group unlinked Payment-Out vouchers by supplier (linkedDocNo / purchase-id vouchers already update p.paid)
  const voucherPoolBySupplier = new Map<string, number>();
  vouchers.forEach((v) => {
    if (v.type !== 'Payment-Out') return;
    if (v.linkedDocNo) return;
    if (v.partyId && purchaseIds.has(v.partyId)) return;
    const key = resolveSupplierKeyForVoucher(v);
    if (!key) return;
    voucherPoolBySupplier.set(key, (voucherPoolBySupplier.get(key) || 0) + Number(v.amount || 0));
  });

  // Collect every supplier key present in either registered suppliers or purchases
  const allSupplierKeys = new Set<string>();
  suppliers.forEach((s) => allSupplierKeys.add(s.id));
  purchasesBySupplier.forEach((_, k) => allSupplierKeys.add(k));

  let totalPurchases = 0;
  let totalPaid = 0;
  let totalDue = 0;
  let duesCount = 0;
  let settledCount = 0;
  let dueSupplierCount = 0;

  allSupplierKeys.forEach((key) => {
    const sup = supplierById.get(key);
    const openingPayable =
      sup && sup.openingBalanceType !== 'To Receive' ? Math.max(0, Number(sup.opening || 0)) : 0;

    const supPurchases = [...(purchasesBySupplier.get(key) || [])].sort((a, b) => {
      const dateCmp = (a.date || '').localeCompare(b.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (a.no || '').localeCompare(b.no || '');
    });

    const supVoucherPool = voucherPoolBySupplier.get(key) || 0;
    const openingRemaining = Math.max(0, openingPayable - supVoucherPool);
    let remainingPool = Math.max(0, supVoucherPool - openingPayable);

    let runningDue = openingRemaining;
    let supTotalBills = 0;
    let supDirectPaid = 0;

    supPurchases.forEach((p) => {
      const billTotal = Math.max(0, Number(p.total || 0));
      const directPaid = Math.min(billTotal, Math.max(0, Number(p.paid || 0)));
      const rawBillDue = Math.max(0, billTotal - directPaid);

      const voucherPaid = Math.min(rawBillDue, remainingPool);
      remainingPool = Math.max(0, remainingPool - voucherPaid);

      const effectivePaid = directPaid + voucherPaid;
      const effectiveDue = Math.max(0, rawBillDue - voucherPaid);
      runningDue += effectiveDue;

      byPurchaseId[p.id] = {
        effectivePaid,
        effectiveDue,
        voucherPaid,
        runningDue,
      };

      supTotalBills += billTotal;
      supDirectPaid += directPaid;

      if (effectiveDue > 0) duesCount += 1;
      else settledCount += 1;
    });

    const supNetDue = Math.max(0, openingPayable + supTotalBills - (supDirectPaid + supVoucherPool));
    dueBySupplierKey[key] = supNetDue;
    if (supNetDue > 0) dueSupplierCount += 1;

    totalPurchases += supTotalBills;
    totalPaid += supDirectPaid + supVoucherPool;
    totalDue += supNetDue;
  });

  return {
    byPurchaseId,
    dueBySupplierKey,
    dueSupplierCount,
    totalPurchases,
    totalPaid,
    totalDue,
    duesCount,
    settledCount,
  };
}
