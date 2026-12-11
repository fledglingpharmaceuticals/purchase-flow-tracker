import { useContext, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  CircleDollarSign,
  ClipboardList,
  FileText,
  Leaf,
  LoaderCircle,
  LogOut,
  PackageCheck,
  Plus,
  Search,
  Truck,
  UserRound,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CreateGstInvoiceDialog,
  CreateProformaDialog,
  CreatePurchaseOrderDialog,
  CreateShipmentDialog,
  EditProfileDialog,
  PaymentAllocationDialog,
  ReceiveShipmentDialog,
  RecordPaymentDialog,
  type AllocationDraft,
  type GstInvoiceDraft,
  type PaymentDraft,
  type ProfileDraft,
  type ProformaDraft,
  type PurchaseOrderDraft,
  type ReceiptDraft,
  type ShipmentDraft,
} from "@/components/procurement-dialogs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AuthContext } from "@/lib/auth-context";
import {
  calculateDeliveryProgress,
  calculateDocumentBalances,
  formatINR,
  roundMoney,
} from "@/lib/procurement";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type PurchaseOrder = Tables<"purchase_orders">;
type PurchaseOrderItem = Tables<"purchase_order_items">;
type ProformaInvoice = Tables<"proforma_invoices">;
type ProformaItem = Tables<"proforma_items">;
type SupplierPayment = Tables<"supplier_payments">;
type PaymentAllocation = Tables<"payment_allocations">;
type GstInvoice = Tables<"gst_invoices">;
type GstInvoiceItem = Tables<"gst_invoice_items">;
type Shipment = Tables<"shipments">;
type ShipmentItem = Tables<"shipment_items">;
type Profile = Tables<"profiles">;

interface TrackerData {
  purchaseOrders: PurchaseOrder[];
  purchaseOrderItems: PurchaseOrderItem[];
  proformaInvoices: ProformaInvoice[];
  proformaItems: ProformaItem[];
  supplierPayments: SupplierPayment[];
  paymentAllocations: PaymentAllocation[];
  gstInvoices: GstInvoice[];
  gstInvoiceItems: GstInvoiceItem[];
  shipments: Shipment[];
  shipmentItems: ShipmentItem[];
  profile: Profile | null;
}

interface ProductInvoiceLine {
  invoice: GstInvoice;
  invoiceItem: GstInvoiceItem;
  amount: number;
  balance: number;
}

interface ProformaProductBalance {
  proformaItem: ProformaItem;
  purchaseOrderItem: PurchaseOrderItem;
  amount: number;
  proformaPaid: number;
  proformaBalance: number;
  proformaCredit: number;
  invoiceLines: ProductInvoiceLine[];
  invoiceBalance: number;
  totalPaid: number;
  remaining: number;
}

interface InvoiceBalance {
  invoice: GstInvoice;
  amount: number;
  balance: number;
  items: Array<{ invoiceItem: GstInvoiceItem; product: PurchaseOrderItem; amount: number; balance: number }>;
}

interface ProformaSummary {
  proforma: ProformaInvoice;
  purchaseOrder: PurchaseOrder | undefined;
  products: ProformaProductBalance[];
  invoices: InvoiceBalance[];
  balances: ReturnType<typeof calculateDocumentBalances>;
}

const EMPTY_TRACKER: TrackerData = {
  purchaseOrders: [],
  purchaseOrderItems: [],
  proformaInvoices: [],
  proformaItems: [],
  supplierPayments: [],
  paymentAllocations: [],
  gstInvoices: [],
  gstInvoiceItems: [],
  shipments: [],
  shipmentItems: [],
  profile: null,
};

async function loadTrackerData(userId: string): Promise<TrackerData> {
  const [orders, orderItems, proformas, proformaItems, payments, allocations, invoices, invoiceItems, shipments, shipmentItems, profile] =
    await Promise.all([
      supabase.from("purchase_orders").select("*").order("po_date", { ascending: false }),
      supabase.from("purchase_order_items").select("*").order("created_at"),
      supabase.from("proforma_invoices").select("*").order("issued_on", { ascending: false }),
      supabase.from("proforma_items").select("*").order("created_at"),
      supabase.from("supplier_payments").select("*").order("paid_on", { ascending: false }),
      supabase.from("payment_allocations").select("*"),
      supabase.from("gst_invoices").select("*").order("issued_on", { ascending: false }),
      supabase.from("gst_invoice_items").select("*"),
      supabase.from("shipments").select("*").order("dispatched_on", { ascending: false }),
      supabase.from("shipment_items").select("*"),
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    ]);

  const errors = [
    orders.error,
    orderItems.error,
    proformas.error,
    proformaItems.error,
    payments.error,
    allocations.error,
    invoices.error,
    invoiceItems.error,
    shipments.error,
    shipmentItems.error,
    profile.error,
  ];
  for (const error of errors) {
    if (error) throw new Error(error.message);
  }

  return {
    purchaseOrders: orders.data ?? [],
    purchaseOrderItems: orderItems.data ?? [],
    proformaInvoices: proformas.data ?? [],
    proformaItems: proformaItems.data ?? [],
    supplierPayments: payments.data ?? [],
    paymentAllocations: allocations.data ?? [],
    gstInvoices: invoices.data ?? [],
    gstInvoiceItems: invoiceItems.data ?? [],
    shipments: shipments.data ?? [],
    shipmentItems: shipmentItems.data ?? [],
    profile: profile.data,
  };
}

function sumAmounts(values: readonly number[]): number {
  return roundMoney(values.reduce((sum, value) => sum + value, 0));
}

function summarizeProforma(proforma: ProformaInvoice, data: TrackerData): ProformaSummary {
  const items = data.proformaItems.filter((item) => item.proforma_invoice_id === proforma.id);
  const invoiceItems = data.gstInvoiceItems.filter((item) => item.proforma_invoice_id === proforma.id);
  const allocations = data.paymentAllocations.filter((item) => item.proforma_invoice_id === proforma.id);
  const products: ProformaProductBalance[] = items.flatMap((proformaItem) => {
    const purchaseOrderItem = data.purchaseOrderItems.find((item) => item.id === proformaItem.purchase_order_item_id);
    if (!purchaseOrderItem) return [];

    const amount = roundMoney(proformaItem.quantity * proformaItem.unit_price);
    const productAllocations = allocations.filter((allocation) => allocation.proforma_item_id === proformaItem.id);
    const proformaPaid = sumAmounts(
      productAllocations
        .filter((allocation) => allocation.gst_invoice_item_id === null)
        .map((allocation) => allocation.amount),
    );
    const totalPaid = sumAmounts(productAllocations.map((allocation) => allocation.amount));
    const productInvoiceLines = invoiceItems
      .filter((item) => item.proforma_item_id === proformaItem.id)
      .flatMap((invoiceItem) => {
        const invoice = data.gstInvoices.find((candidate) => candidate.id === invoiceItem.gst_invoice_id);
        if (!invoice) return [];
        const lineAmount = roundMoney(invoiceItem.quantity * invoiceItem.unit_price);
        const paid = sumAmounts(
          allocations
            .filter((allocation) => allocation.gst_invoice_item_id === invoiceItem.id)
            .map((allocation) => allocation.amount),
        );
        return [{ invoice, invoiceItem, amount: lineAmount, balance: roundMoney(Math.max(lineAmount - paid, 0)) }];
      });

    return [
      {
        proformaItem,
        purchaseOrderItem,
        amount,
        proformaPaid,
        proformaBalance: productInvoiceLines.length > 0 ? 0 : roundMoney(Math.max(amount - proformaPaid, 0)),
        proformaCredit: productInvoiceLines.length > 0 ? proformaPaid : 0,
        invoiceLines: productInvoiceLines,
        invoiceBalance: sumAmounts(productInvoiceLines.map((line) => line.balance)),
        totalPaid,
        remaining: roundMoney(Math.max(amount - totalPaid, 0)),
      },
    ];
  });

  const invoices: InvoiceBalance[] = data.gstInvoices
    .filter((invoice) => invoice.proforma_invoice_id === proforma.id)
    .map((invoice) => {
      const invoiceRows = invoiceItems.filter((item) => item.gst_invoice_id === invoice.id);
      const rows = invoiceRows.flatMap((invoiceItem) => {
        const product = data.purchaseOrderItems.find((item) =>
          items.some((proformaItem) => proformaItem.id === invoiceItem.proforma_item_id && proformaItem.purchase_order_item_id === item.id),
        );
        if (!product) return [];
        const amount = roundMoney(invoiceItem.quantity * invoiceItem.unit_price);
        const paid = sumAmounts(
          allocations
            .filter((allocation) => allocation.gst_invoice_item_id === invoiceItem.id)
            .map((allocation) => allocation.amount),
        );
        return [{ invoiceItem, product, amount, balance: roundMoney(Math.max(amount - paid, 0)) }];
      });
      return {
        invoice,
        items: rows,
        amount: sumAmounts(rows.map((row) => row.amount)),
        balance: sumAmounts(rows.map((row) => row.balance)),
      };
    });

  const balances = calculateDocumentBalances(
    products.map((product) => ({ id: product.proformaItem.id, amount: product.amount })),
    invoiceItems.map((item) => ({
      id: item.id,
      proformaItemId: item.proforma_item_id,
      amount: roundMoney(item.quantity * item.unit_price),
    })),
    allocations.map((allocation) => ({
      proformaItemId: allocation.proforma_item_id,
      gstInvoiceItemId: allocation.gst_invoice_item_id,
      amount: allocation.amount,
    })),
  );

  return {
    proforma,
    purchaseOrder: data.purchaseOrders.find((order) => order.id === proforma.purchase_order_id),
    products,
    invoices,
    balances,
  };
}

function getOrderProgress(order: PurchaseOrder, data: TrackerData) {
  const items = data.purchaseOrderItems.filter((item) => item.purchase_order_id === order.id);
  const progress = items.map((item) => {
    const shipments = data.shipmentItems
      .filter((shipmentItem) => shipmentItem.purchase_order_item_id === item.id)
      .map((shipmentItem) => ({ dispatched: shipmentItem.quantity_dispatched, received: shipmentItem.quantity_received }));
    return { item, ...calculateDeliveryProgress(item.quantity, shipments) };
  });
  const ordered = progress.reduce((sum, item) => sum + item.item.quantity, 0);
  const dispatched = progress.reduce((sum, item) => sum + item.dispatched, 0);
  const received = progress.reduce((sum, item) => sum + item.received, 0);
  return {
    items: progress,
    ordered,
    dispatched,
    received,
    remainingToDispatch: progress.reduce((sum, item) => sum + item.remainingToDispatch, 0),
    remainingToReceive: progress.reduce((sum, item) => sum + item.remainingToReceive, 0),
    status:
      progress.length > 0 && progress.every((item) => item.status === "received")
        ? "received"
        : received > 0
          ? "part_received"
          : dispatched > 0
            ? "in_transit"
            : "not_dispatched",
  };
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function dbError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center gap-3 text-sm text-muted-foreground" role="status">
      <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden="true" />
      {label}
    </div>
  );
}

function AuthGate() {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      if (mode === "sign-up") {
        if (!displayName.trim()) {
          setError("Enter your display name.");
          return;
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setMessage("Check your email for a confirmation link before signing in.");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) throw signInError;
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to continue. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Leaf className="size-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-semibold text-foreground">Fledgling Pharmaceuticals</p>
            <p className="text-sm text-muted-foreground">Procurement workspace</p>
          </div>
        </div>
        <section className="rounded-md border border-border bg-card p-5 shadow-sm sm:p-7">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold text-foreground">
              {mode === "sign-in" ? "Sign in" : "Create your account"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "sign-in" ? "Continue to your purchase records." : "Set up an account for your purchase records."}
            </p>
          </div>
          <form className="space-y-4" onSubmit={submit}>
            {mode === "sign-up" ? (
              <div className="space-y-2">
                <Label htmlFor="account-display-name">Display name</Label>
                <Input id="account-display-name" autoComplete="name" maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} required />
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="account-email">Email</Label>
              <Input id="account-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="account-password">Password</Label>
              <Input id="account-password" type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} required />
            </div>
            {error ? <p role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
            {message ? <p role="status" className="rounded-md border border-primary/25 bg-primary/5 px-3 py-2 text-sm text-foreground">{message}</p> : null}
            <Button className="w-full" type="submit" disabled={saving}>
              {saving ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
            </Button>
          </form>
          <div className="mt-5 border-t border-border pt-4 text-center text-sm text-muted-foreground">
            {mode === "sign-in" ? "New to the workspace?" : "Already have an account?"}{" "}
            <Button type="button" variant="link" className="h-auto p-0" onClick={() => {
              setMode((current) => current === "sign-in" ? "sign-up" : "sign-in");
              setError("");
              setMessage("");
            }}>
              {mode === "sign-in" ? "Create an account" : "Sign in"}
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}

function OrderPanel({
  order,
  data,
  summaries,
  onCreateProforma,
  onCreateShipment,
  onRecordPayment,
  onCreateInvoice,
}: {
  order: PurchaseOrder;
  data: TrackerData;
  summaries: ProformaSummary[];
  onCreateProforma: (orderId: string) => void;
  onCreateShipment: (orderId: string) => void;
  onRecordPayment: (proformaId: string) => void;
  onCreateInvoice: (proformaId: string) => void;
}) {
  const orderItems = data.purchaseOrderItems.filter((item) => item.purchase_order_id === order.id);
  const orderProformas = summaries.filter((summary) => summary.proforma.purchase_order_id === order.id);
  const progress = getOrderProgress(order, data);
  const orderTotal = sumAmounts(orderItems.map((item) => item.quantity * item.unit_price));
  const existingProformaItemIds = new Set(
    data.proformaItems
      .filter((item) => item.purchase_order_id === order.id)
      .map((item) => item.purchase_order_item_id),
  );
  const hasUnproformaItems = orderItems.some((item) => !existingProformaItemIds.has(item.id));
  const stateLabel = progress.status === "received"
    ? "Received"
    : progress.status === "part_received"
      ? "Part received"
      : progress.status === "in_transit"
        ? "In transit"
        : "Not dispatched";

  return (
    <article className="overflow-hidden rounded-md border border-border bg-card">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground">{order.po_number}</h2>
            <Badge variant={progress.status === "received" ? "default" : "secondary"}>{stateLabel}</Badge>
          </div>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><Building2 className="size-4" aria-hidden="true" />{order.supplier_name}</p>
          <p className="mt-2 text-xs text-muted-foreground">Ordered {formatDate(order.po_date)}{order.expected_delivery_date ? ` · Due ${formatDate(order.expected_delivery_date)}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasUnproformaItems ? (
            <Button size="sm" variant="outline" onClick={() => onCreateProforma(order.id)}><FileText /> Generate proforma</Button>
          ) : null}
          {progress.remainingToDispatch > 0 ? (
            <Button size="sm" onClick={() => onCreateShipment(order.id)}><Truck /> Register dispatch</Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 border-y border-border bg-muted/25 px-4 py-3 sm:grid-cols-4 sm:px-5">
        <Metric label="Order value" value={formatINR(orderTotal)} />
        <Metric label="Proforma due" value={formatINR(sumAmounts(orderProformas.map((summary) => summary.balances.proformaBalance)))} />
        <Metric label="GST invoice due" value={formatINR(sumAmounts(orderProformas.map((summary) => summary.balances.gstInvoiceBalance)))} />
        <Metric label="Received" value={`${progress.received} / ${progress.ordered}`} />
      </div>

      <div className="px-4 sm:px-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border py-2 text-[11px] font-medium uppercase text-muted-foreground sm:grid-cols-[minmax(0,1.35fr)_90px_minmax(130px,.8fr)_minmax(120px,.8fr)]">
          <span>Product</span><span className="text-right sm:text-left">Qty</span><span className="hidden sm:block">Payment due</span><span className="hidden sm:block">Dispatch / received</span>
        </div>
        {orderItems.map((item) => {
          const itemProformas = orderProformas.flatMap((summary) => summary.products.filter((product) => product.purchaseOrderItem.id === item.id));
          const proformaDue = sumAmounts(itemProformas.map((product) => product.proformaBalance));
          const invoiceDue = sumAmounts(itemProformas.map((product) => product.invoiceBalance));
          const itemProgress = getOrderProgress(order, data).items.find((entry) => entry.item.id === item.id);
          const proformaLinks = itemProformas.flatMap((product) => product.invoiceLines.map((line) => line.invoice.invoice_number));
          const hasProforma = itemProformas.length > 0;
          return (
            <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border py-3 last:border-b-0 sm:grid-cols-[minmax(0,1.35fr)_90px_minmax(130px,.8fr)_minmax(120px,.8fr)] sm:items-center">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{item.product_name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.product_code || "No product code"} · {formatINR(item.quantity * item.unit_price)}</p>
                {!hasProforma ? <p className="mt-1 text-xs text-muted-foreground">Not yet on a proforma</p> : null}
              </div>
              <span className="text-right text-sm tabular-nums text-foreground sm:text-left">{item.quantity}</span>
              <div className="col-span-2 flex flex-wrap gap-x-3 gap-y-1 text-xs sm:col-span-1 sm:block">
                {hasProforma ? <span className="text-muted-foreground">PF {formatINR(proformaDue)} · GST {formatINR(invoiceDue)} · Credit {formatINR(sumAmounts(itemProformas.map((product) => product.proformaCredit)))}</span> : <span className="text-muted-foreground">No invoice yet</span>}
                {proformaLinks.length > 0 ? <span className="block text-muted-foreground">{[...new Set(proformaLinks)].join(", ")}</span> : null}
              </div>
              <span className="col-span-2 text-xs text-muted-foreground sm:col-span-1">
                {itemProgress ? `${itemProgress.dispatched} / ${item.quantity} sent · ${itemProgress.received} received` : "—"}
              </span>
            </div>
          );
        })}
        {orderItems.length === 0 ? <p className="py-4 text-sm text-muted-foreground">No products have been added to this order.</p> : null}
      </div>

      {orderProformas.length > 0 ? (
        <div className="border-t border-border bg-muted/15 px-4 py-4 sm:px-5">
          <h3 className="mb-3 text-xs font-semibold uppercase text-muted-foreground">Proforma documents</h3>
          <div className="space-y-3">
            {orderProformas.map((summary) => (
              <div key={summary.proforma.id} className="flex flex-col gap-3 rounded-sm border border-border bg-background p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{summary.proforma.proforma_number}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Issued {formatDate(summary.proforma.issued_on)} · {summary.products.length} products · Proforma due {formatINR(summary.balances.proformaBalance)} · GST due {formatINR(summary.balances.gstInvoiceBalance)}{summary.balances.proformaCreditToApply > 0 ? ` · Credit to reassign ${formatINR(summary.balances.proformaCreditToApply)}` : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => onRecordPayment(summary.proforma.id)}><Wallet /> Record payment</Button>
                  {summary.products.some((product) => product.invoiceLines.length === 0) ? (
                    <Button size="sm" variant="outline" onClick={() => onCreateInvoice(summary.proforma.id)}><Plus /> GST invoice</Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

function PaymentsView({
  data,
  summaries,
  onRecordPayment,
  onCreateInvoice,
  onEditAllocation,
  onAllocatePayment,
}: {
  data: TrackerData;
  summaries: ProformaSummary[];
  onRecordPayment: (proformaId: string) => void;
  onCreateInvoice: (proformaId: string) => void;
  onEditAllocation: (paymentId: string, allocationId: string) => void;
  onAllocatePayment: (paymentId: string) => void;
}) {
  if (summaries.length === 0) {
    return <EmptyState icon={<Wallet />} title="No proformas yet" detail="Create a proforma from a purchase order to start tracking payments." />;
  }

  return (
    <div className="space-y-4">
      {summaries.map((summary) => {
        const payments = data.supplierPayments.filter((payment) => payment.proforma_invoice_id === summary.proforma.id);
        const unbilledProducts = summary.products.filter((product) => product.invoiceLines.length === 0);
        return (
          <section key={summary.proforma.id} className="rounded-md border border-border bg-card">
            <header className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <h2 className="text-base font-semibold text-foreground">{summary.proforma.proforma_number}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{summary.purchaseOrder?.po_number || "Purchase order"} · {summary.purchaseOrder?.supplier_name || "Supplier"}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => onRecordPayment(summary.proforma.id)}><Wallet /> Record payment</Button>
                {unbilledProducts.length > 0 ? <Button size="sm" onClick={() => onCreateInvoice(summary.proforma.id)}><Plus /> GST invoice</Button> : null}
              </div>
            </header>
            <div className="grid grid-cols-2 gap-3 border-b border-border bg-muted/25 px-4 py-3 sm:grid-cols-4 sm:px-5">
              <Metric label="Proforma due" value={formatINR(summary.balances.proformaBalance)} />
              <Metric label="GST invoices due" value={formatINR(summary.balances.gstInvoiceBalance)} />
              <Metric label="Credit to reassign" value={formatINR(summary.balances.proformaCreditToApply)} />
              <Metric label="Paid" value={formatINR(sumAmounts(summary.products.map((product) => product.totalPaid)))} />
            </div>
            <div className="px-4 py-4 sm:px-5">
              <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Product balances</h3>
              <div className="divide-y divide-border">
                {summary.products.map((product) => (
                  <div key={product.proformaItem.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(90px,.7fr))] sm:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{product.purchaseOrderItem.product_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{product.proformaItem.quantity} units · line total {formatINR(product.amount)}</p>
                    </div>
                    <Metric label="Proforma remaining" value={formatINR(product.proformaBalance)} />
                    <Metric label="GST remaining" value={formatINR(product.invoiceBalance)} />
                    <Metric label="Credit to reassign" value={formatINR(product.proformaCredit)} />
                    <Metric label="Payments applied" value={formatINR(product.totalPaid)} />
                  </div>
                ))}
              </div>
            </div>
            {summary.invoices.length > 0 ? (
              <div className="border-t border-border px-4 py-4 sm:px-5">
                <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">GST invoices</h3>
                <div className="divide-y divide-border">
                  {summary.invoices.map((invoice) => (
                    <div key={invoice.invoice.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_repeat(2,minmax(120px,.5fr))] sm:items-center">
                      <div>
                        <p className="text-sm font-medium text-foreground">{invoice.invoice.invoice_number}</p>
                        <p className="mt-1 text-xs text-muted-foreground">Issued {formatDate(invoice.invoice.issued_on)} · {invoice.items.map((row) => row.product.product_name).join(", ")}</p>
                      </div>
                      <Metric label="Invoice total" value={formatINR(invoice.amount)} />
                      <Metric label="Invoice due" value={formatINR(invoice.balance)} />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="border-t border-border px-4 py-4 sm:px-5">
              <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Supplier payments</h3>
              {payments.length === 0 ? <p className="text-sm text-muted-foreground">No payments recorded for this proforma.</p> : null}
              <div className="space-y-3">
                {payments.map((payment) => {
                  const rows = data.paymentAllocations.filter((allocation) => allocation.payment_id === payment.id);
                  const allocated = sumAmounts(rows.map((allocation) => allocation.amount));
                  const unallocated = roundMoney(Math.max(payment.amount - allocated, 0));
                  return (
                    <div key={payment.id} className="border-t border-border pt-3 first:border-t-0 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium text-foreground">{formatDate(payment.paid_on)} · {payment.payment_reference || "No bank reference"}</p>
                        <p className="text-sm font-semibold tabular-nums text-foreground">{formatINR(payment.amount)}</p>
                      </div>
                      {payment.notes ? <p className="mt-1 text-xs text-muted-foreground">{payment.notes}</p> : null}
                      <div className="mt-2 space-y-2">
                        {rows.map((allocation) => {
                          const product = summary.products.find((candidate) => candidate.proformaItem.id === allocation.proforma_item_id);
                          const invoiceItem = allocation.gst_invoice_item_id
                            ? data.gstInvoiceItems.find((item) => item.id === allocation.gst_invoice_item_id)
                            : null;
                          const invoice = invoiceItem ? data.gstInvoices.find((item) => item.id === invoiceItem.gst_invoice_id) : null;
                          return (
                            <div key={allocation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm bg-muted/35 px-3 py-2">
                              <p className="min-w-0 flex-1 text-xs text-muted-foreground">
                                {product?.purchaseOrderItem.product_name || "Product"} → {invoice?.invoice_number || "Proforma balance"} · {formatINR(allocation.amount)}
                              </p>
                              <Button size="sm" variant="ghost" onClick={() => onEditAllocation(payment.id, allocation.id)}>Adjust</Button>
                            </div>
                          );
                        })}
                      </div>
                      {unallocated > 0 ? (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-dashed border-border px-3 py-2">
                          <p className="text-xs text-muted-foreground">Unallocated · {formatINR(unallocated)}</p>
                          <Button size="sm" variant="outline" onClick={() => onAllocatePayment(payment.id)}>Allocate payment</Button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function DeliveriesView({ data, onReceive }: { data: TrackerData; onReceive: (shipmentId: string) => void }) {
  if (data.shipments.length === 0) {
    return <EmptyState icon={<Truck />} title="No dispatches yet" detail="Record a dispatch from a purchase order to follow received quantities." />;
  }

  return (
    <div className="space-y-3">
      {data.shipments.map((shipment) => {
        const order = data.purchaseOrders.find((candidate) => candidate.id === shipment.purchase_order_id);
        const rows = data.shipmentItems.filter((item) => item.shipment_id === shipment.id);
        const received = rows.reduce((sum, item) => sum + item.quantity_received, 0);
        const dispatched = rows.reduce((sum, item) => sum + item.quantity_dispatched, 0);
        const isReceived = rows.length > 0 && rows.every((item) => item.quantity_received >= item.quantity_dispatched);
        return (
          <article key={shipment.id} className="rounded-md border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-foreground">{order?.po_number || "Purchase order"}</h2>
                  <Badge variant={isReceived ? "default" : "secondary"}>{isReceived ? "Received" : received > 0 ? "Part received" : "In transit"}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{order?.supplier_name || "Supplier"} · Dispatched {formatDate(shipment.dispatched_on)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{shipment.carrier || "Carrier not entered"}{shipment.tracking_reference ? ` · ${shipment.tracking_reference}` : ""}</p>
              </div>
              {!isReceived ? <Button size="sm" onClick={() => onReceive(shipment.id)}><PackageCheck /> Update receipt</Button> : null}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 border-y border-border py-3 sm:grid-cols-3">
              <Metric label="Dispatched" value={`${dispatched}`} />
              <Metric label="Received" value={`${received}`} />
              <Metric label="Still expected" value={`${roundMoney(Math.max(dispatched - received, 0))}`} />
            </div>
            <div className="divide-y divide-border">
              {rows.map((row) => {
                const product = data.purchaseOrderItems.find((item) => item.id === row.purchase_order_item_id);
                return (
                  <div key={row.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_repeat(3,minmax(90px,.5fr))] sm:items-center">
                    <p className="text-sm font-medium text-foreground">{product?.product_name || "Product"}</p>
                    <Metric label="Sent" value={`${row.quantity_dispatched}`} />
                    <Metric label="Received" value={`${row.quantity_received}`} />
                    <Metric label="Remaining" value={`${roundMoney(Math.max(row.quantity_dispatched - row.quantity_received, 0))}`} />
                  </div>
                );
              })}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function EmptyState({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center border border-dashed border-border px-5 py-10 text-center">
      <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">{icon}</span>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}

export function ProcurementTracker() {
  const auth = useContext(AuthContext);
  const queryClient = useQueryClient();
  const [activeView, setActiveView] = useState<"orders" | "payments" | "deliveries">("orders");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [purchaseOrderOpen, setPurchaseOrderOpen] = useState(false);
  const [proformaOrderId, setProformaOrderId] = useState<string | null>(null);
  const [paymentProformaId, setPaymentProformaId] = useState<string | null>(null);
  const [invoiceProformaId, setInvoiceProformaId] = useState<string | null>(null);
  const [shipmentOrderId, setShipmentOrderId] = useState<string | null>(null);
  const [receiptShipmentId, setReceiptShipmentId] = useState<string | null>(null);
  const [allocationPaymentId, setAllocationPaymentId] = useState<string | null>(null);
  const [allocationId, setAllocationId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  const trackerQuery = useQuery({
    queryKey: ["procurement-tracker", auth.user?.id ?? "signed-out"],
    queryFn: () => {
      if (!auth.user) throw new Error("Sign in to view purchase records.");
      return loadTrackerData(auth.user.id);
    },
    enabled: !auth.loading && Boolean(auth.user),
    staleTime: 15_000,
  });
  const data = trackerQuery.data ?? EMPTY_TRACKER;
  const summaries = useMemo(
    () => data.proformaInvoices.map((proforma) => summarizeProforma(proforma, data)),
    [data],
  );
  const orderSearch = search.trim().toLowerCase();
  const filteredOrders = useMemo(() => data.purchaseOrders.filter((order) => {
    const items = data.purchaseOrderItems.filter((item) => item.purchase_order_id === order.id);
    const orderSummaries = summaries.filter((summary) => summary.proforma.purchase_order_id === order.id);
    const proformaItemIds = new Set(data.proformaItems.map((item) => item.purchase_order_item_id));
    const progress = getOrderProgress(order, data);
    const matchesStatus = statusFilter === "all"
      || (statusFilter === "needs-proforma" && items.some((item) => !proformaItemIds.has(item.id)))
      || (statusFilter === "payment-due" && orderSummaries.some((summary) => summary.balances.totalOutstanding > 0))
      || (statusFilter === "in-transit" && progress.status !== "received" && progress.dispatched > progress.received)
      || (statusFilter === "received" && progress.status === "received");
    const matchesSearch = !orderSearch
      || `${order.po_number} ${order.supplier_name} ${items.map((item) => item.product_name).join(" ")}`.toLowerCase().includes(orderSearch);
    return matchesStatus && matchesSearch;
  }), [data, orderSearch, statusFilter, summaries]);

  const selectedOrderForProforma = data.purchaseOrders.find((order) => order.id === proformaOrderId) ?? null;
  const availableProformaItems = selectedOrderForProforma
    ? data.purchaseOrderItems.filter((item) => item.purchase_order_id === selectedOrderForProforma.id && !data.proformaItems.some((proformaItem) => proformaItem.purchase_order_item_id === item.id))
    : [];
  const paymentProformaSummary = summaries.find((summary) => summary.proforma.id === paymentProformaId) ?? null;
  const invoiceProformaSummary = summaries.find((summary) => summary.proforma.id === invoiceProformaId) ?? null;
  const selectedShipment = data.shipments.find((shipment) => shipment.id === receiptShipmentId) ?? null;
  const selectedShipmentItems = selectedShipment
    ? data.shipmentItems
        .filter((item) => item.shipment_id === selectedShipment.id)
        .flatMap((shipmentItem) => {
          const product = data.purchaseOrderItems.find((item) => item.id === shipmentItem.purchase_order_item_id);
          return product ? [{ shipmentItem, product }] : [];
        })
    : [];
  const selectedAllocationPayment = data.supplierPayments.find((payment) => payment.id === allocationPaymentId) ?? null;
  const selectedAllocation = allocationId ? data.paymentAllocations.find((allocation) => allocation.id === allocationId) ?? null : null;
  const allocationSummary = selectedAllocationPayment
    ? summaries.find((summary) => summary.proforma.id === selectedAllocationPayment.proforma_invoice_id) ?? null
    : null;
  const profileName = data.profile?.display_name
    || (typeof auth.user?.user_metadata["display_name"] === "string" ? auth.user.user_metadata["display_name"] : "")
    || auth.user?.email?.split("@")[0]
    || "Account";

  async function refreshSuccess(message: string) {
    if (auth.user) await queryClient.invalidateQueries({ queryKey: ["procurement-tracker", auth.user.id] });
    toast.success(message);
  }

  async function savePurchaseOrder(draft: PurchaseOrderDraft) {
    const { data: order, error } = await supabase.from("purchase_orders").insert({
      po_number: draft.poNumber,
      supplier_name: draft.supplierName,
      po_date: draft.poDate,
      expected_delivery_date: draft.expectedDeliveryDate || null,
      notes: draft.notes || null,
    }).select("*").single();
    dbError(error);
    if (!order) throw new Error("The purchase order could not be saved.");
    const { error: itemsError } = await supabase.from("purchase_order_items").insert(
      draft.items.map((item) => ({
        purchase_order_id: order.id,
        product_name: item.productName,
        product_code: item.productCode || null,
        quantity: item.quantity,
        unit_price: item.unitPrice,
      })),
    );
    if (itemsError) {
      await supabase.from("purchase_orders").delete().eq("id", order.id);
      throw new Error(itemsError.message);
    }
    await refreshSuccess("Purchase order saved.");
  }

  async function saveProforma(draft: ProformaDraft) {
    if (!selectedOrderForProforma) throw new Error("Select a purchase order first.");
    const { data: proforma, error } = await supabase.from("proforma_invoices").insert({
      purchase_order_id: selectedOrderForProforma.id,
      proforma_number: draft.proformaNumber,
      issued_on: draft.issuedOn,
      due_on: draft.dueOn || null,
    }).select("*").single();
    dbError(error);
    if (!proforma) throw new Error("The proforma could not be saved.");
    const { error: itemsError } = await supabase.from("proforma_items").insert(
      draft.purchaseOrderItems.map((item) => ({
        proforma_invoice_id: proforma.id,
        purchase_order_id: selectedOrderForProforma.id,
        purchase_order_item_id: item.id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      })),
    );
    if (itemsError) {
      await supabase.from("proforma_invoices").delete().eq("id", proforma.id);
      throw new Error(itemsError.message);
    }
    setProformaOrderId(null);
    await refreshSuccess("Proforma saved.");
  }

  async function savePayment(draft: PaymentDraft) {
    const { data: payment, error } = await supabase.from("supplier_payments").insert({
      proforma_invoice_id: draft.proformaInvoiceId,
      paid_on: draft.paidOn,
      amount: draft.amount,
      payment_reference: draft.paymentReference || null,
      notes: draft.notes || null,
    }).select("*").single();
    dbError(error);
    if (!payment) throw new Error("The payment could not be saved.");
    if (draft.allocations.length > 0) {
      const { error: allocationError } = await supabase.from("payment_allocations").insert(
        draft.allocations.map((allocation) => ({
          payment_id: payment.id,
          proforma_invoice_id: draft.proformaInvoiceId,
          proforma_item_id: allocation.proformaItemId,
          gst_invoice_item_id: allocation.gstInvoiceItemId,
          amount: allocation.amount,
        })),
      );
      if (allocationError) {
        await supabase.from("supplier_payments").delete().eq("id", payment.id);
        throw new Error(allocationError.message);
      }
    }
    await refreshSuccess("Supplier payment saved.");
  }

  async function saveGstInvoice(draft: GstInvoiceDraft) {
    if (!invoiceProformaSummary) throw new Error("Select a proforma first.");
    const { data: invoice, error } = await supabase.from("gst_invoices").insert({
      proforma_invoice_id: invoiceProformaSummary.proforma.id,
      invoice_number: draft.invoiceNumber,
      issued_on: draft.issuedOn,
    }).select("*").single();
    dbError(error);
    if (!invoice) throw new Error("The GST invoice could not be saved.");
    const { error: itemsError } = await supabase.from("gst_invoice_items").insert(
      draft.proformaItems.map((item) => ({
        gst_invoice_id: invoice.id,
        proforma_invoice_id: invoiceProformaSummary.proforma.id,
        proforma_item_id: item.id,
        quantity: item.quantity,
        unit_price: item.unit_price,
      })),
    );
    if (itemsError) {
      await supabase.from("gst_invoices").delete().eq("id", invoice.id);
      throw new Error(itemsError.message);
    }
    setInvoiceProformaId(null);
    await refreshSuccess("GST invoice saved.");
  }

  async function saveShipment(draft: ShipmentDraft) {
    const { data: shipment, error } = await supabase.from("shipments").insert({
      purchase_order_id: draft.purchaseOrderId,
      dispatched_on: draft.dispatchedOn,
      carrier: draft.carrier || null,
      tracking_reference: draft.trackingReference || null,
    }).select("*").single();
    dbError(error);
    if (!shipment) throw new Error("The dispatch could not be saved.");
    const { error: itemsError } = await supabase.from("shipment_items").insert(
      draft.items.map((item) => ({
        shipment_id: shipment.id,
        purchase_order_id: draft.purchaseOrderId,
        purchase_order_item_id: item.purchaseOrderItemId,
        quantity_dispatched: item.quantityDispatched,
        quantity_received: 0,
      })),
    );
    if (itemsError) {
      await supabase.from("shipments").delete().eq("id", shipment.id);
      throw new Error(itemsError.message);
    }
    setShipmentOrderId(null);
    await refreshSuccess("Dispatch registered.");
  }

  async function saveReceipt(draft: ReceiptDraft) {
    for (const item of draft.items) {
      const { error } = await supabase.from("shipment_items").update({
        quantity_received: item.quantityReceived,
        received_on: item.quantityReceived > 0 ? draft.receivedOn : null,
      }).eq("id", item.shipmentItemId);
      dbError(error);
    }
    setReceiptShipmentId(null);
    await refreshSuccess("Received quantities updated.");
  }

  async function saveAllocation(draft: AllocationDraft) {
    if (!selectedAllocationPayment) throw new Error("Select a payment first.");
    if (draft.allocationId) {
      const { error } = await supabase.from("payment_allocations").update({
        proforma_item_id: draft.proformaItemId,
        gst_invoice_item_id: draft.gstInvoiceItemId,
        amount: draft.amount,
      }).eq("id", draft.allocationId);
      dbError(error);
    } else {
      const { error } = await supabase.from("payment_allocations").insert({
        payment_id: selectedAllocationPayment.id,
        proforma_invoice_id: selectedAllocationPayment.proforma_invoice_id,
        proforma_item_id: draft.proformaItemId,
        gst_invoice_item_id: draft.gstInvoiceItemId,
        amount: draft.amount,
      });
      dbError(error);
    }
    setAllocationPaymentId(null);
    setAllocationId(null);
    await refreshSuccess("Payment allocation saved.");
  }

  async function saveProfile(draft: ProfileDraft) {
    if (!auth.user) throw new Error("Sign in to update your profile.");
    const { error } = await supabase.from("profiles").upsert({ id: auth.user.id, display_name: draft.displayName });
    dbError(error);
    await refreshSuccess("Display name updated.");
  }

  async function signOut() {
    if (auth.user) await queryClient.cancelQueries({ queryKey: ["procurement-tracker", auth.user.id] });
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) toast.error(error.message);
  }

  if (auth.loading) return <Spinner label="Opening your workspace…" />;
  if (!auth.user) return <AuthGate />;
  if (trackerQuery.isPending) return <Spinner label="Loading purchase records…" />;
  if (trackerQuery.isError) {
    return (
      <main className="min-h-screen bg-background px-4 py-16">
        <div className="mx-auto max-w-lg text-center">
          <h1 className="text-xl font-semibold text-foreground">Purchase records could not be loaded</h1>
          <p className="mt-2 text-sm text-muted-foreground">{trackerQuery.error instanceof Error ? trackerQuery.error.message : "Try loading the records again."}</p>
          <Button className="mt-5" onClick={() => void trackerQuery.refetch()}>Try again</Button>
        </div>
      </main>
    );
  }

  const allProducts = data.purchaseOrderItems;
  const orderTotal = sumAmounts(allProducts.map((item) => item.quantity * item.unit_price));
  const proformaDue = sumAmounts(summaries.map((summary) => summary.balances.proformaBalance));
  const gstDue = sumAmounts(summaries.map((summary) => summary.balances.gstInvoiceBalance));
  const creditToReassign = sumAmounts(summaries.map((summary) => summary.balances.proformaCreditToApply));
  const inTransitCount = data.shipmentItems.filter((item) => item.quantity_dispatched > item.quantity_received).length;
  const currentPayment = selectedAllocationPayment;
  const paymentAllocations = currentPayment
    ? data.paymentAllocations.filter((allocation) => allocation.payment_id === currentPayment.id)
    : [];
  const paymentProducts = paymentProformaSummary?.products.map((product) => ({
    proformaItem: product.proformaItem,
    purchaseOrderItem: product.purchaseOrderItem,
    amount: product.amount,
    remaining: product.remaining,
    invoices: product.invoiceLines.map((line) => ({ id: line.invoiceItem.id, invoiceNumber: line.invoice.invoice_number, amount: line.amount })),
  })) ?? [];
  const shipmentOrder = data.purchaseOrders.find((order) => order.id === shipmentOrderId) ?? null;
  const shipmentProducts = shipmentOrder
    ? getOrderProgress(shipmentOrder, data).items
        .filter((item) => item.remainingToDispatch > 0)
        .map((item) => ({ purchaseOrderItem: item.item, remainingToDispatch: item.remainingToDispatch }))
    : [];
  const allocationProducts = allocationSummary?.products.map((product) => ({
    proformaItem: product.proformaItem,
    purchaseOrderItem: product.purchaseOrderItem,
    amount: product.amount,
    invoices: product.invoiceLines.map((line) => ({ id: line.invoiceItem.id, invoiceNumber: line.invoice.invoice_number, amount: line.amount })),
  })) ?? [];
  const totalOutstanding = roundMoney(proformaDue + gstDue);
  const signOutLabel = auth.user.email || profileName;

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Leaf className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">Fledgling Pharmaceuticals</p>
              <p className="text-xs text-muted-foreground">Procurement</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="sm" className="max-w-[150px] justify-start px-2 sm:max-w-none" onClick={() => setProfileOpen(true)} title={signOutLabel}>
              <UserRound /><span className="hidden max-w-28 truncate sm:inline">{profileName}</span>
            </Button>
            <Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={() => void signOut()}><LogOut /></Button>
            <Button size="sm" onClick={() => setPurchaseOrderOpen(true)}><Plus /> <span className="hidden sm:inline">New purchase order</span><span className="sm:hidden">New PO</span></Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pb-12 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Purchase control</p>
            <h1 className="mt-1 text-2xl font-semibold text-foreground sm:text-3xl">Procurement overview</h1>
            <p className="mt-2 text-sm text-muted-foreground">{data.purchaseOrders.length} purchase orders · {formatINR(orderTotal)} ordered · {formatINR(totalOutstanding)} outstanding</p>
          </div>
          <p className="text-sm text-muted-foreground">{new Intl.DateTimeFormat("en-IN", { dateStyle: "full" }).format(new Date())}</p>
        </div>

        <section aria-label="Procurement totals" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SummaryCard icon={<ClipboardList />} label="Purchase orders" value={`${data.purchaseOrders.length}`} note={`${formatINR(orderTotal)} total value`} />
          <SummaryCard icon={<Wallet />} label="Proforma due" value={formatINR(proformaDue)} note="Unpaid proforma balances" />
          <SummaryCard icon={<CircleDollarSign />} label="GST invoice due" value={formatINR(gstDue)} note={creditToReassign > 0 ? `${formatINR(creditToReassign)} proforma credit to reassign` : "Unpaid GST invoice balances"} />
          <SummaryCard icon={<Truck />} label="Awaiting receipt" value={`${inTransitCount} lines`} note="Dispatched quantities not yet received" />
        </section>

        <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-border pb-3">
          <Button variant={activeView === "orders" ? "default" : "ghost"} size="sm" onClick={() => setActiveView("orders")}><ClipboardList /> Orders</Button>
          <Button variant={activeView === "payments" ? "default" : "ghost"} size="sm" onClick={() => setActiveView("payments")}><Wallet /> Payments</Button>
          <Button variant={activeView === "deliveries" ? "default" : "ghost"} size="sm" onClick={() => setActiveView("deliveries")}><Truck /> Deliveries</Button>
        </div>

        {activeView === "orders" ? (
          <>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input className="pl-9" aria-label="Search purchase orders" placeholder="Search orders, suppliers, or products" value={search} onChange={(event) => setSearch(event.target.value)} />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger aria-label="Filter purchase orders" className="w-full sm:w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All orders</SelectItem>
                  <SelectItem value="needs-proforma">Needs proforma</SelectItem>
                  <SelectItem value="payment-due">Payment due</SelectItem>
                  <SelectItem value="in-transit">In transit</SelectItem>
                  <SelectItem value="received">Received</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <OrderPanel
                  key={order.id}
                  order={order}
                  data={data}
                  summaries={summaries}
                  onCreateProforma={(orderId) => setProformaOrderId(orderId)}
                  onCreateShipment={(orderId) => setShipmentOrderId(orderId)}
                  onRecordPayment={(proformaId) => setPaymentProformaId(proformaId)}
                  onCreateInvoice={(proformaId) => setInvoiceProformaId(proformaId)}
                />
              ))}
              {filteredOrders.length === 0 ? (
                data.purchaseOrders.length === 0
                  ? <EmptyState icon={<ClipboardList />} title="No purchase orders yet" detail="Create a purchase order to begin tracking supplier invoices and deliveries." />
                  : <EmptyState icon={<Search />} title="No matching orders" detail="Try another search or choose a different status." />
              ) : null}
            </div>
          </>
        ) : null}

        {activeView === "payments" ? (
          <PaymentsView
            data={data}
            summaries={summaries}
            onRecordPayment={(proformaId) => setPaymentProformaId(proformaId)}
            onCreateInvoice={(proformaId) => setInvoiceProformaId(proformaId)}
            onEditAllocation={(paymentId, id) => { setAllocationPaymentId(paymentId); setAllocationId(id); }}
            onAllocatePayment={(paymentId) => { setAllocationPaymentId(paymentId); setAllocationId(null); }}
          />
        ) : null}

        {activeView === "deliveries" ? <DeliveriesView data={data} onReceive={(shipmentId) => setReceiptShipmentId(shipmentId)} /> : null}
      </div>

      <CreatePurchaseOrderDialog open={purchaseOrderOpen} onOpenChange={setPurchaseOrderOpen} onSave={savePurchaseOrder} />
      {selectedOrderForProforma ? (
        <CreateProformaDialog open={Boolean(proformaOrderId)} onOpenChange={(open) => { if (!open) setProformaOrderId(null); }} purchaseOrder={selectedOrderForProforma} availableItems={availableProformaItems} onSave={saveProforma} />
      ) : null}
      {paymentProformaSummary ? (
        <RecordPaymentDialog open={Boolean(paymentProformaId)} onOpenChange={(open) => { if (!open) setPaymentProformaId(null); }} proforma={paymentProformaSummary.proforma} products={paymentProducts} onSave={savePayment} />
      ) : null}
      {invoiceProformaSummary ? (
        <CreateGstInvoiceDialog open={Boolean(invoiceProformaId)} onOpenChange={(open) => { if (!open) setInvoiceProformaId(null); }} proforma={invoiceProformaSummary.proforma} availableProducts={invoiceProformaSummary.products.filter((product) => product.invoiceLines.length === 0).map((product) => ({ proformaItem: product.proformaItem, purchaseOrderItem: product.purchaseOrderItem, amount: product.amount }))} onSave={saveGstInvoice} />
      ) : null}
      {shipmentOrder ? (
        <CreateShipmentDialog open={Boolean(shipmentOrderId)} onOpenChange={(open) => { if (!open) setShipmentOrderId(null); }} purchaseOrder={shipmentOrder} availableProducts={shipmentProducts} onSave={saveShipment} />
      ) : null}
      {selectedShipment ? (
        <ReceiveShipmentDialog open={Boolean(receiptShipmentId)} onOpenChange={(open) => { if (!open) setReceiptShipmentId(null); }} shipment={selectedShipment} items={selectedShipmentItems} onSave={saveReceipt} />
      ) : null}
      {currentPayment && allocationSummary ? (
        <PaymentAllocationDialog
          open={Boolean(allocationPaymentId)}
          onOpenChange={(open) => { if (!open) { setAllocationPaymentId(null); setAllocationId(null); } }}
          payment={currentPayment}
          allocation={selectedAllocation}
          existingAllocations={paymentAllocations}
          products={allocationProducts}
          onSave={saveAllocation}
        />
      ) : null}
      <EditProfileDialog open={profileOpen} onOpenChange={setProfileOpen} displayName={profileName} email={auth.user.email || ""} onSave={saveProfile} />
    </main>
  );
}

function SummaryCard({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note: string }) {
  return (
    <article className="min-w-0 rounded-md border border-border bg-card p-3 sm:p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-sm bg-muted text-primary">{icon}</span>
        <p className="truncate text-xs font-medium uppercase">{label}</p>
      </div>
      <p className="mt-3 truncate text-lg font-semibold tabular-nums text-foreground sm:text-xl">{value}</p>
      <p className="mt-1 line-clamp-2 min-h-8 text-xs text-muted-foreground">{note}</p>
    </article>
  );
}