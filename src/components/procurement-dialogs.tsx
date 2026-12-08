import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatINR, roundMoney } from "@/lib/procurement";
import type { Tables } from "@/integrations/supabase/types";

type PurchaseOrder = Tables<"purchase_orders">;
type PurchaseOrderItem = Tables<"purchase_order_items">;
type ProformaInvoice = Tables<"proforma_invoices">;
type ProformaItem = Tables<"proforma_items">;
type SupplierPayment = Tables<"supplier_payments">;
type PaymentAllocation = Tables<"payment_allocations">;
type GstInvoiceItem = Tables<"gst_invoice_items">;
type Shipment = Tables<"shipments">;
type ShipmentItem = Tables<"shipment_items">;

interface ProductLineDraft {
  key: string;
  productName: string;
  productCode: string;
  quantity: string;
  unitPrice: string;
}

interface ProductOption {
  proformaItem: ProformaItem;
  purchaseOrderItem: PurchaseOrderItem;
  amount: number;
}

interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  amount: number;
}

export interface PaymentProductOption extends ProductOption {
  remaining: number;
  invoices: InvoiceOption[];
}

export interface AllocationProductOption extends ProductOption {
  invoices: InvoiceOption[];
}

interface ShipmentProductOption {
  purchaseOrderItem: PurchaseOrderItem;
  remainingToDispatch: number;
}

function todayIso(): string {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function DialogField({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function FormError({ children }: { children: string }) {
  return (
    <p role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive">
      {children}
    </p>
  );
}

function newProductLine(): ProductLineDraft {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    productName: "",
    productCode: "",
    quantity: "1",
    unitPrice: "",
  };
}

export interface PurchaseOrderDraft {
  poNumber: string;
  supplierName: string;
  poDate: string;
  expectedDeliveryDate: string;
  notes: string;
  items: Array<{
    productName: string;
    productCode: string;
    quantity: number;
    unitPrice: number;
  }>;
}

export function CreatePurchaseOrderDialog({
  open,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (draft: PurchaseOrderDraft) => Promise<void>;
}) {
  const [poNumber, setPoNumber] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [poDate, setPoDate] = useState(todayIso());
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ProductLineDraft[]>([newProductLine()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPoNumber("");
    setSupplierName("");
    setPoDate(todayIso());
    setExpectedDeliveryDate("");
    setNotes("");
    setItems([newProductLine()]);
    setError("");
  }, [open]);

  function updateItem(key: string, field: keyof Omit<ProductLineDraft, "key">, value: string) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, [field]: value } : item)));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const validItems = items.filter(
      (item) => item.productName.trim() && Number(item.quantity) > 0 && Number(item.unitPrice) >= 0,
    );
    if (!poNumber.trim() || !supplierName.trim() || validItems.length === 0) {
      setError("Add a purchase order number, supplier, and at least one product.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        poNumber: poNumber.trim(),
        supplierName: supplierName.trim(),
        poDate,
        expectedDeliveryDate,
        notes: notes.trim(),
        items: validItems.map((item) => ({
          productName: item.productName.trim(),
          productCode: item.productCode.trim(),
          quantity: Number(item.quantity),
          unitPrice: roundMoney(Number(item.unitPrice)),
        })),
      });
      onOpenChange(false);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>New purchase order</DialogTitle>
          <DialogDescription>Start with the supplier and ordered products. Add a proforma when it arrives.</DialogDescription>
        </DialogHeader>
        <form className="space-y-6" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <DialogField label="PO number" htmlFor="po-number">
              <Input id="po-number" value={poNumber} onChange={(event) => setPoNumber(event.target.value)} required placeholder="PO-2026-001" />
            </DialogField>
            <DialogField label="Supplier" htmlFor="po-supplier">
              <Input id="po-supplier" value={supplierName} onChange={(event) => setSupplierName(event.target.value)} required placeholder="Supplier name" />
            </DialogField>
            <DialogField label="Order date" htmlFor="po-date">
              <Input id="po-date" type="date" value={poDate} onChange={(event) => setPoDate(event.target.value)} required />
            </DialogField>
            <DialogField label="Expected delivery" htmlFor="po-delivery-date">
              <Input id="po-delivery-date" type="date" value={expectedDeliveryDate} onChange={(event) => setExpectedDeliveryDate(event.target.value)} />
            </DialogField>
          </div>

          <section className="space-y-3 border-t border-border pt-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Products</h3>
                <p className="mt-1 text-xs text-muted-foreground">Add each product on its own line.</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setItems((current) => [...current, newProductLine()])}>
                <Plus /> Add product
              </Button>
            </div>
            <div className="space-y-3">
              {items.map((item, index) => (
                <div key={item.key} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,.8fr)_100px_minmax(0,.8fr)_36px] sm:items-end">
                  <DialogField label={`Product ${index + 1}`} htmlFor={`po-product-${item.key}`}>
                    <Input id={`po-product-${item.key}`} value={item.productName} onChange={(event) => updateItem(item.key, "productName", event.target.value)} placeholder="Product name" required />
                  </DialogField>
                  <DialogField label="Product code" htmlFor={`po-code-${item.key}`}>
                    <Input id={`po-code-${item.key}`} value={item.productCode} onChange={(event) => updateItem(item.key, "productCode", event.target.value)} placeholder="Optional" />
                  </DialogField>
                  <DialogField label="Quantity" htmlFor={`po-qty-${item.key}`}>
                    <Input id={`po-qty-${item.key}`} type="number" min="0.001" step="0.001" value={item.quantity} onChange={(event) => updateItem(item.key, "quantity", event.target.value)} required />
                  </DialogField>
                  <DialogField label="Unit price" htmlFor={`po-price-${item.key}`}>
                    <Input id={`po-price-${item.key}`} type="number" min="0" step="0.01" value={item.unitPrice} onChange={(event) => updateItem(item.key, "unitPrice", event.target.value)} placeholder="0.00" required />
                  </DialogField>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove product ${index + 1}`} title="Remove product" disabled={items.length === 1} onClick={() => setItems((current) => current.filter((entry) => entry.key !== item.key))}>
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </div>
          </section>

          <DialogField label="Notes" htmlFor="po-notes">
            <Textarea id="po-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional supplier or delivery notes" />
          </DialogField>
          {error ? <FormError>{error}</FormError> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save purchase order"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface ProformaDraft {
  proformaNumber: string;
  issuedOn: string;
  dueOn: string;
  purchaseOrderItems: PurchaseOrderItem[];
}

export function CreateProformaDialog({
  open,
  onOpenChange,
  purchaseOrder,
  availableItems,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchaseOrder: PurchaseOrder;
  availableItems: PurchaseOrderItem[];
  onSave: (draft: ProformaDraft) => Promise<void>;
}) {
  const [proformaNumber, setProformaNumber] = useState("");
  const [issuedOn, setIssuedOn] = useState(todayIso());
  const [dueOn, setDueOn] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProformaNumber("");
    setIssuedOn(todayIso());
    setDueOn("");
    setSelectedIds(availableItems.map((item) => item.id));
    setError("");
  }, [availableItems, open]);

  const selectedTotal = availableItems
    .filter((item) => selectedIds.includes(item.id))
    .reduce((sum, item) => sum + item.quantity * item.unit_price, 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = availableItems.filter((item) => selectedIds.includes(item.id));
    if (!proformaNumber.trim() || selected.length === 0) {
      setError("Enter the proforma number and choose at least one product.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({ proformaNumber: proformaNumber.trim(), issuedOn, dueOn, purchaseOrderItems: selected });
      onOpenChange(false);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Generate proforma</DialogTitle>
          <DialogDescription>{purchaseOrder.po_number} · {purchaseOrder.supplier_name}</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-3">
            <DialogField label="Proforma number" htmlFor="proforma-number">
              <Input id="proforma-number" value={proformaNumber} onChange={(event) => setProformaNumber(event.target.value)} placeholder="PF-2026-001" required />
            </DialogField>
            <DialogField label="Issue date" htmlFor="proforma-date">
              <Input id="proforma-date" type="date" value={issuedOn} onChange={(event) => setIssuedOn(event.target.value)} required />
            </DialogField>
            <DialogField label="Due date" htmlFor="proforma-due">
              <Input id="proforma-due" type="date" value={dueOn} onChange={(event) => setDueOn(event.target.value)} />
            </DialogField>
          </div>
          <div className="divide-y divide-border rounded-md border border-border">
            {availableItems.map((item) => (
              <label key={item.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-muted/50">
                <Checkbox checked={selectedIds.includes(item.id)} onCheckedChange={(checked) => setSelectedIds((current) => checked === true ? [...current, item.id] : current.filter((id) => id !== item.id))} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{item.product_name}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{item.product_code || "No product code"} · {item.quantity} units</span>
                </span>
                <span className="text-sm font-medium tabular-nums text-foreground">{formatINR(item.quantity * item.unit_price)}</span>
              </label>
            ))}
            {availableItems.length === 0 ? <p className="px-4 py-5 text-sm text-muted-foreground">All purchase order products are already on a proforma.</p> : null}
          </div>
          <div className="flex items-center justify-between rounded-md bg-muted/60 px-4 py-3 text-sm">
            <span className="text-muted-foreground">Proforma total</span>
            <span className="font-semibold tabular-nums text-foreground">{formatINR(selectedTotal)}</span>
          </div>
          {error ? <FormError>{error}</FormError> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || availableItems.length === 0}>{saving ? "Saving…" : "Create proforma"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface PaymentDraft {
  proformaInvoiceId: string;
  paidOn: string;
  amount: number;
  paymentReference: string;
  notes: string;
  allocations: Array<{
    proformaItemId: string;
    gstInvoiceItemId: string | null;
    amount: number;
  }>;
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  proforma,
  products,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proforma: ProformaInvoice;
  products: PaymentProductOption[];
  onSave: (draft: PaymentDraft) => Promise<void>;
}) {
  const [paidOn, setPaidOn] = useState(todayIso());
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPaidOn(todayIso());
    setAmount("");
    setReference("");
    setNotes("");
    setAllocations({});
    setTargets(Object.fromEntries(products.map((product) => [product.proformaItem.id, "proforma"])));
    setError("");
  }, [open, products]);

  const allocatedNow = Object.values(allocations).reduce((sum, value) => sum + Number(value || 0), 0);
  const paymentAmount = Number(amount || 0);

  function updateAllocation(productId: string, value: string) {
    setAllocations((current) => ({ ...current, [productId]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = roundMoney(Number(amount));
    const rows = products
      .map((product) => ({
        proformaItemId: product.proformaItem.id,
        gstInvoiceItemId: targets[product.proformaItem.id] === "proforma" ? null : targets[product.proformaItem.id] ?? null,
        amount: roundMoney(Number(allocations[product.proformaItem.id] || 0)),
      }))
      .filter((row) => row.amount > 0);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a payment amount greater than zero.");
      return;
    }
    if (rows.some((row) => row.amount > (products.find((item) => item.proformaItem.id === row.proformaItemId)?.remaining ?? 0))) {
      setError("A product allocation is higher than its remaining balance.");
      return;
    }
    if (roundMoney(rows.reduce((sum, row) => sum + row.amount, 0)) > parsedAmount) {
      setError("Product allocations cannot be greater than the payment amount.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({
        proformaInvoiceId: proforma.id,
        paidOn,
        amount: parsedAmount,
        paymentReference: reference.trim(),
        notes: notes.trim(),
        allocations: rows,
      });
      onOpenChange(false);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Record supplier payment</DialogTitle>
          <DialogDescription>{proforma.proforma_number} · allocations can be assigned to product lines and adjusted later.</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-3">
            <DialogField label="Payment date" htmlFor="payment-date">
              <Input id="payment-date" type="date" value={paidOn} onChange={(event) => setPaidOn(event.target.value)} required />
            </DialogField>
            <DialogField label="Payment amount" htmlFor="payment-amount">
              <Input id="payment-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" required />
            </DialogField>
            <DialogField label="Bank reference" htmlFor="payment-reference">
              <Input id="payment-reference" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="UTR or reference" />
            </DialogField>
          </div>
          <section className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Product allocation</h3>
                <p className="mt-1 text-xs text-muted-foreground">Leave a product at zero to keep that amount available for later.</p>
              </div>
              <p className="shrink-0 text-right text-xs text-muted-foreground">Assigned <span className="font-semibold tabular-nums text-foreground">{formatINR(allocatedNow)}</span></p>
            </div>
            <div className="space-y-2">
              {products.map((product) => {
                const itemId = product.proformaItem.id;
                const target = targets[itemId] ?? "proforma";
                return (
                  <div key={itemId} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[minmax(0,1fr)_140px_160px] sm:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{product.purchaseOrderItem.product_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">Remaining {formatINR(product.remaining)} · line {formatINR(product.amount)}</p>
                    </div>
                    <Input aria-label={`Amount for ${product.purchaseOrderItem.product_name}`} type="number" min="0" max={product.remaining} step="0.01" value={allocations[itemId] ?? ""} onChange={(event) => updateAllocation(itemId, event.target.value)} placeholder="0.00" disabled={product.remaining <= 0} />
                    <Select value={target} onValueChange={(value) => setTargets((current) => ({ ...current, [itemId]: value }))}>
                      <SelectTrigger aria-label={`Payment destination for ${product.purchaseOrderItem.product_name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="proforma">Proforma balance</SelectItem>
                        {product.invoices.map((invoice) => <SelectItem key={invoice.id} value={invoice.id}>{invoice.invoiceNumber}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
              {products.length === 0 ? <p className="rounded-md bg-muted/60 px-4 py-5 text-sm text-muted-foreground">Create a proforma product line before allocating a payment.</p> : null}
            </div>
            <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
              <span className="text-muted-foreground">Unallocated after saving</span>
              <span className="font-semibold tabular-nums text-foreground">{formatINR(Math.max(paymentAmount - allocatedNow, 0))}</span>
            </div>
          </section>
          <DialogField label="Notes" htmlFor="payment-notes">
            <Textarea id="payment-notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional payment notes" />
          </DialogField>
          {error ? <FormError>{error}</FormError> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save payment"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface GstInvoiceDraft {
  invoiceNumber: string;
  issuedOn: string;
  proformaItems: ProformaItem[];
}

export function CreateGstInvoiceDialog({
  open,
  onOpenChange,
  proforma,
  availableProducts,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proforma: ProformaInvoice;
  availableProducts: ProductOption[];
  onSave: (draft: GstInvoiceDraft) => Promise<void>;
}) {
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [issuedOn, setIssuedOn] = useState(todayIso());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setInvoiceNumber("");
    setIssuedOn(todayIso());
    setSelectedIds([]);
    setError("");
  }, [availableProducts, open]);

  const selectedTotal = availableProducts
    .filter((product) => selectedIds.includes(product.proformaItem.id))
    .reduce((sum, product) => sum + product.amount, 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = availableProducts
      .filter((product) => selectedIds.includes(product.proformaItem.id))
      .map((product) => product.proformaItem);
    if (!invoiceNumber.trim() || selected.length === 0) {
      setError("Enter the GST invoice number and select at least one product.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({ invoiceNumber: invoiceNumber.trim(), issuedOn, proformaItems: selected });
      onOpenChange(false);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create GST invoice</DialogTitle>
          <DialogDescription>{proforma.proforma_number} · select only the products shown on this tax invoice.</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <DialogField label="GST invoice number" htmlFor="gst-invoice-number">
              <Input id="gst-invoice-number" value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} placeholder="GST-2026-001" required />
            </DialogField>
            <DialogField label="Issue date" htmlFor="gst-invoice-date">
              <Input id="gst-invoice-date" type="date" value={issuedOn} onChange={(event) => setIssuedOn(event.target.value)} required />
            </DialogField>
          </div>
          <div className="space-y-2">
            <div className="divide-y divide-border rounded-md border border-border">
              {availableProducts.map((product) => (
                <label key={product.proformaItem.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-muted/50">
                  <Checkbox checked={selectedIds.includes(product.proformaItem.id)} onCheckedChange={(checked) => setSelectedIds((current) => checked === true ? [...current, product.proformaItem.id] : current.filter((id) => id !== product.proformaItem.id))} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{product.purchaseOrderItem.product_name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{product.proformaItem.quantity} units</span>
                  </span>
                  <span className="text-sm font-medium tabular-nums text-foreground">{formatINR(product.amount)}</span>
                </label>
              ))}
              {availableProducts.length === 0 ? <p className="px-4 py-5 text-sm text-muted-foreground">Every proforma product already has a GST invoice.</p> : null}
            </div>
            <p className="text-xs text-muted-foreground">Payments stay where they are until you adjust their product allocation in Payments.</p>
          </div>
          <div className="flex items-center justify-between rounded-md bg-muted/60 px-4 py-3 text-sm">
            <span className="text-muted-foreground">Selected invoice total</span>
            <span className="font-semibold tabular-nums text-foreground">{formatINR(selectedTotal)}</span>
          </div>
          {error ? <FormError>{error}</FormError> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || availableProducts.length === 0}>{saving ? "Saving…" : "Create GST invoice"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface ShipmentDraft {
  purchaseOrderId: string;
  dispatchedOn: string;
  carrier: string;
  trackingReference: string;
  items: Array<{ purchaseOrderItemId: string; quantityDispatched: number }>;
}

export function CreateShipmentDialog({
  open,
  onOpenChange,
  purchaseOrder,
  availableProducts,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchaseOrder: PurchaseOrder;
  availableProducts: ShipmentProductOption[];
  onSave: (draft: ShipmentDraft) => Promise<void>;
}) {
  const [dispatchedOn, setDispatchedOn] = useState(todayIso());
  const [carrier, setCarrier] = useState("");
  const [trackingReference, setTrackingReference] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDispatchedOn(todayIso());
    setCarrier("");
    setTrackingReference("");
    setQuantities({});
    setError("");
  }, [availableProducts, open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const items = availableProducts
      .map((product) => ({
        purchaseOrderItemId: product.purchaseOrderItem.id,
        quantityDispatched: Number(quantities[product.purchaseOrderItem.id] || 0),
        remaining: product.remainingToDispatch,
      }))
      .filter((item) => item.quantityDispatched > 0);
    if (items.length === 0 || items.some((item) => item.quantityDispatched > item.remaining)) {
      setError("Add at least one product and keep each quantity within its remaining order amount.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({
        purchaseOrderId: purchaseOrder.id,
        dispatchedOn,
        carrier: carrier.trim(),
        trackingReference: trackingReference.trim(),
        items: items.map(({ purchaseOrderItemId, quantityDispatched }) => ({ purchaseOrderItemId, quantityDispatched })),
      });
      onOpenChange(false);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Register dispatch</DialogTitle>
          <DialogDescription>{purchaseOrder.po_number} · {purchaseOrder.supplier_name}</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-3">
            <DialogField label="Dispatch date" htmlFor="dispatch-date">
              <Input id="dispatch-date" type="date" value={dispatchedOn} onChange={(event) => setDispatchedOn(event.target.value)} required />
            </DialogField>
            <DialogField label="Carrier" htmlFor="dispatch-carrier">
              <Input id="dispatch-carrier" value={carrier} onChange={(event) => setCarrier(event.target.value)} placeholder="Courier or transporter" />
            </DialogField>
            <DialogField label="Tracking reference" htmlFor="dispatch-reference">
              <Input id="dispatch-reference" value={trackingReference} onChange={(event) => setTrackingReference(event.target.value)} placeholder="Optional" />
            </DialogField>
          </div>
          <div className="divide-y divide-border rounded-md border border-border">
            {availableProducts.map((product) => {
              const id = product.purchaseOrderItem.id;
              return (
                <div key={id} className="grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_140px] sm:items-center">
                  <div>
                    <p className="text-sm font-medium text-foreground">{product.purchaseOrderItem.product_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Remaining to dispatch: {product.remainingToDispatch}</p>
                  </div>
                  <Input aria-label={`Dispatch quantity for ${product.purchaseOrderItem.product_name}`} type="number" min="0" max={product.remainingToDispatch} step="0.001" value={quantities[id] ?? ""} onChange={(event) => setQuantities((current) => ({ ...current, [id]: event.target.value }))} placeholder="0" />
                </div>
              );
            })}
            {availableProducts.length === 0 ? <p className="px-4 py-5 text-sm text-muted-foreground">All ordered quantities have been dispatched.</p> : null}
          </div>
          {error ? <FormError>{error}</FormError> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || availableProducts.length === 0}>{saving ? "Saving…" : "Save dispatch"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface ReceiptDraft {
  receivedOn: string;
  items: Array<{ shipmentItemId: string; quantityReceived: number }>;
}

export function ReceiveShipmentDialog({
  open,
  onOpenChange,
  shipment,
  items,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shipment: Shipment;
  items: Array<{ shipmentItem: ShipmentItem; product: PurchaseOrderItem }>;
  onSave: (draft: ReceiptDraft) => Promise<void>;
}) {
  const [receivedOn, setReceivedOn] = useState(todayIso());
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReceivedOn(todayIso());
    setQuantities(Object.fromEntries(items.map(({ shipmentItem }) => [shipmentItem.id, String(shipmentItem.quantity_received)])));
    setError("");
  }, [items, open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const updatedItems = items.map(({ shipmentItem }) => ({
      shipmentItemId: shipmentItem.id,
      quantityReceived: Number(quantities[shipmentItem.id] || 0),
    }));
    if (updatedItems.some((item, index) => item.quantityReceived > (items[index]?.shipmentItem.quantity_dispatched ?? 0))) {
      setError("Received quantity cannot be higher than dispatched quantity.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({ receivedOn, items: updatedItems });
      onOpenChange(false);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Update received quantities</DialogTitle>
          <DialogDescription>{shipment.carrier || "Shipment"}{shipment.tracking_reference ? ` · ${shipment.tracking_reference}` : ""}</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <DialogField label="Receipt date" htmlFor="receipt-date">
            <Input id="receipt-date" type="date" value={receivedOn} onChange={(event) => setReceivedOn(event.target.value)} required />
          </DialogField>
          <div className="divide-y divide-border rounded-md border border-border">
            {items.map(({ shipmentItem, product }) => (
              <div key={shipmentItem.id} className="grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_140px] sm:items-center">
                <div>
                  <p className="text-sm font-medium text-foreground">{product.product_name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Dispatched {shipmentItem.quantity_dispatched}</p>
                </div>
                <Input aria-label={`Received quantity for ${product.product_name}`} type="number" min="0" max={shipmentItem.quantity_dispatched} step="0.001" value={quantities[shipmentItem.id] ?? "0"} onChange={(event) => setQuantities((current) => ({ ...current, [shipmentItem.id]: event.target.value }))} />
              </div>
            ))}
          </div>
          {error ? <FormError>{error}</FormError> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save receipt"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface AllocationDraft {
  allocationId: string | null;
  proformaItemId: string;
  gstInvoiceItemId: string | null;
  amount: number;
}

export function PaymentAllocationDialog({
  open,
  onOpenChange,
  payment,
  allocation,
  existingAllocations,
  products,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: SupplierPayment;
  allocation: PaymentAllocation | null;
  existingAllocations: PaymentAllocation[];
  products: AllocationProductOption[];
  onSave: (draft: AllocationDraft) => Promise<void>;
}) {
  const [proformaItemId, setProformaItemId] = useState("");
  const [targetId, setTargetId] = useState("proforma");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProformaItemId(allocation?.proforma_item_id ?? products[0]?.proformaItem.id ?? "");
    setTargetId(allocation?.gst_invoice_item_id ?? "proforma");
    setAmount(allocation ? String(allocation.amount) : "");
    setError("");
  }, [allocation, open, products]);

  const selectedProduct = products.find((product) => product.proformaItem.id === proformaItemId);
  const allocationId = allocation?.id ?? null;
  const availableForPayment = Math.max(
    payment.amount -
      existingAllocations
        .filter((row) => row.id !== allocationId)
        .reduce((sum, row) => sum + row.amount, 0),
    0,
  );
  const availableForProduct = selectedProduct
    ? Math.max(
        selectedProduct.amount -
          existingAllocations
            .filter((row) => row.id !== allocationId && row.proforma_item_id === proformaItemId)
            .reduce((sum, row) => sum + row.amount, 0),
        0,
      )
    : 0;
  const availableForTarget = useMemo(() => {
    if (!selectedProduct || targetId === "proforma") return availableForProduct;
    const invoice = selectedProduct.invoices.find((option) => option.id === targetId);
    if (!invoice) return 0;
    const alreadyAssigned = existingAllocations
      .filter((row) => row.id !== allocationId && row.gst_invoice_item_id === targetId)
      .reduce((sum, row) => sum + row.amount, 0);
    return Math.max(invoice.amount - alreadyAssigned, 0);
  }, [allocationId, availableForProduct, existingAllocations, selectedProduct, targetId]);
  const maximumAmount = Math.min(availableForPayment, availableForProduct, availableForTarget);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = roundMoney(Number(amount));
    if (!proformaItemId || parsedAmount <= 0 || parsedAmount > maximumAmount) {
      setError("Choose a product and keep this allocation within the remaining payment and product balance.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({
        allocationId,
        proformaItemId,
        gstInvoiceItemId: targetId === "proforma" ? null : targetId,
        amount: parsedAmount,
      });
      onOpenChange(false);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{allocation ? "Adjust payment allocation" : "Allocate remaining payment"}</DialogTitle>
          <DialogDescription>{payment.payment_reference || "Payment"} · {formatINR(payment.amount)} paid</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <DialogField label="Product" htmlFor="allocation-product">
            <Select value={proformaItemId} onValueChange={(value) => {
              setProformaItemId(value);
              setTargetId("proforma");
            }}>
              <SelectTrigger id="allocation-product"><SelectValue placeholder="Choose a product" /></SelectTrigger>
              <SelectContent>
                {products.map((product) => <SelectItem key={product.proformaItem.id} value={product.proformaItem.id}>{product.purchaseOrderItem.product_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </DialogField>
          <DialogField label="Apply payment to" htmlFor="allocation-target">
            <Select value={targetId} onValueChange={setTargetId}>
              <SelectTrigger id="allocation-target"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="proforma">Proforma balance</SelectItem>
                {selectedProduct?.invoices.map((invoice) => <SelectItem key={invoice.id} value={invoice.id}>{invoice.invoiceNumber}</SelectItem>)}
              </SelectContent>
            </Select>
          </DialogField>
          <DialogField label="Amount to allocate" htmlFor="allocation-amount" hint={`Up to ${formatINR(maximumAmount)} can be applied here.`}>
            <Input id="allocation-amount" type="number" min="0.01" max={maximumAmount} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" required />
          </DialogField>
          {error ? <FormError>{error}</FormError> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || products.length === 0}>{saving ? "Saving…" : allocation ? "Save adjustment" : "Allocate payment"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface ProfileDraft {
  displayName: string;
}

export function EditProfileDialog({
  open,
  onOpenChange,
  displayName,
  email,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  displayName: string;
  email: string;
  onSave: (draft: ProfileDraft) => Promise<void>;
}) {
  const [value, setValue] = useState(displayName);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValue(displayName);
    setError("");
  }, [displayName, open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!value.trim()) {
      setError("Enter a display name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({ displayName: value.trim() });
      onOpenChange(false);
    } catch (saveError) {
      setError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Your profile</DialogTitle>
          <DialogDescription>{email}</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <DialogField label="Display name" htmlFor="profile-display-name">
            <Input id="profile-display-name" value={value} onChange={(event) => setValue(event.target.value)} required maxLength={80} />
          </DialogField>
          {error ? <FormError>{error}</FormError> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}