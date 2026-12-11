import { createFileRoute } from "@tanstack/react-router";
import { ProcurementTracker } from "@/components/procurement-tracker";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Fledgling Pharmaceuticals | Procurement Tracker" },
      { name: "description", content: "Track purchase orders, proforma and GST invoices, product payments, dispatches, and receipts for Fledgling Pharmaceuticals." },
      { property: "og:title", content: "Fledgling Pharmaceuticals | Procurement Tracker" },
      { property: "og:description", content: "Manage supplier purchase orders, invoice balances, product-level payments, dispatches, and receipts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProcurementTracker,
});
