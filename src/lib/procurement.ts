export interface ProformaBalanceLine {
  id: string;
  amount: number;
}

export interface TaxInvoiceBalanceLine {
  id: string;
  proformaItemId: string;
  amount: number;
}

export interface PaymentAllocationBalanceLine {
  proformaItemId: string;
  gstInvoiceItemId: string | null;
  amount: number;
}

export interface DocumentBalances {
  proformaBalance: number;
  gstInvoiceBalance: number;
  proformaCreditToApply: number;
  totalOutstanding: number;
}

export function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateDocumentBalances(
  proformaItems: readonly ProformaBalanceLine[],
  gstInvoiceItems: readonly TaxInvoiceBalanceLine[],
  allocations: readonly PaymentAllocationBalanceLine[],
): DocumentBalances {
  const invoicedProformaItemIds = new Set(gstInvoiceItems.map((item) => item.proformaItemId));
  const gstInvoiceItemIds = new Set(gstInvoiceItems.map((item) => item.id));

  const uninvoicedProformaAmount = proformaItems
    .filter((item) => !invoicedProformaItemIds.has(item.id))
    .reduce((sum, item) => sum + item.amount, 0);

  const paidOnUninvoicedProforma = allocations
    .filter(
      (allocation) =>
        allocation.gstInvoiceItemId === null &&
        !invoicedProformaItemIds.has(allocation.proformaItemId),
    )
    .reduce((sum, allocation) => sum + allocation.amount, 0);

  const proformaCreditToApply = allocations
    .filter(
      (allocation) =>
        allocation.gstInvoiceItemId === null &&
        invoicedProformaItemIds.has(allocation.proformaItemId),
    )
    .reduce((sum, allocation) => sum + allocation.amount, 0);

  const gstInvoiceAmount = gstInvoiceItems.reduce((sum, item) => sum + item.amount, 0);
  const paidOnGstInvoices = allocations
    .filter(
      (allocation) =>
        allocation.gstInvoiceItemId !== null && gstInvoiceItemIds.has(allocation.gstInvoiceItemId),
    )
    .reduce((sum, allocation) => sum + allocation.amount, 0);

  const proformaBalance = roundMoney(Math.max(uninvoicedProformaAmount - paidOnUninvoicedProforma, 0));
  const gstInvoiceBalance = roundMoney(Math.max(gstInvoiceAmount - paidOnGstInvoices, 0));

  return {
    proformaBalance,
    gstInvoiceBalance,
    proformaCreditToApply: roundMoney(proformaCreditToApply),
    totalOutstanding: roundMoney(proformaBalance + gstInvoiceBalance),
  };
}

export interface ShipmentQuantity {
  dispatched: number;
  received: number;
}

export type DeliveryStatus = "not_dispatched" | "in_transit" | "part_received" | "received";

export interface DeliveryProgress {
  dispatched: number;
  received: number;
  remainingToDispatch: number;
  remainingToReceive: number;
  status: DeliveryStatus;
}

export function calculateDeliveryProgress(
  orderedQuantity: number,
  shipments: readonly ShipmentQuantity[],
): DeliveryProgress {
  const dispatched = shipments.reduce((sum, shipment) => sum + shipment.dispatched, 0);
  const received = shipments.reduce((sum, shipment) => sum + shipment.received, 0);
  const status: DeliveryStatus =
    received >= orderedQuantity
      ? "received"
      : received > 0
        ? "part_received"
        : dispatched > 0
          ? "in_transit"
          : "not_dispatched";

  return {
    dispatched,
    received,
    remainingToDispatch: Math.max(orderedQuantity - dispatched, 0),
    remainingToReceive: Math.max(dispatched - received, 0),
    status,
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}