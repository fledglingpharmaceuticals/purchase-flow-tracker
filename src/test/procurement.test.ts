import { describe, expect, it } from "vitest";

import { calculateDeliveryProgress, calculateDocumentBalances } from "@/lib/procurement";

describe("procurement balances", () => {
  it("moves product-level payments from proforma credit to the matching tax invoice", () => {
    const proformaItems = [
      { id: "product-1", amount: 1_000 },
      { id: "product-2", amount: 2_000 },
      { id: "product-3", amount: 3_000 },
      { id: "product-4", amount: 4_000 },
    ];
    const taxInvoiceItems = [
      { id: "tax-line-1", proformaItemId: "product-1", amount: 1_000 },
      { id: "tax-line-2", proformaItemId: "product-2", amount: 2_000 },
    ];

    const proformaAllocations = [
      { proformaItemId: "product-1", gstInvoiceItemId: null, amount: 1_000 },
      { proformaItemId: "product-2", gstInvoiceItemId: null, amount: 500 },
      { proformaItemId: "product-3", gstInvoiceItemId: null, amount: 1_500 },
    ];
    const beforeAdjustment = calculateDocumentBalances(
      proformaItems,
      taxInvoiceItems,
      proformaAllocations,
    );

    expect(beforeAdjustment.proformaBalance).toBe(5_500);
    expect(beforeAdjustment.gstInvoiceBalance).toBe(3_000);
    expect(beforeAdjustment.proformaCreditToApply).toBe(1_500);

    const adjustedAllocations = [
      { proformaItemId: "product-1", gstInvoiceItemId: "tax-line-1", amount: 1_000 },
      { proformaItemId: "product-2", gstInvoiceItemId: "tax-line-2", amount: 500 },
      { proformaItemId: "product-3", gstInvoiceItemId: null, amount: 1_500 },
    ];
    const afterAdjustment = calculateDocumentBalances(
      proformaItems,
      taxInvoiceItems,
      adjustedAllocations,
    );

    expect(afterAdjustment.proformaBalance).toBe(5_500);
    expect(afterAdjustment.gstInvoiceBalance).toBe(1_500);
    expect(afterAdjustment.proformaCreditToApply).toBe(0);
  });
});

describe("delivery progress", () => {
  it("shows partial receipt separately from dispatched and still-undispatched quantities", () => {
    const progress = calculateDeliveryProgress(10, [{ dispatched: 8, received: 5 }]);

    expect(progress.status).toBe("part_received");
    expect(progress.dispatched).toBe(8);
    expect(progress.received).toBe(5);
    expect(progress.remainingToDispatch).toBe(2);
    expect(progress.remainingToReceive).toBe(3);
  });
});