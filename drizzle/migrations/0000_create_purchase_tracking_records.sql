CREATE TABLE public.purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  po_number text NOT NULL,
  supplier_name text NOT NULL,
  po_date date NOT NULL DEFAULT CURRENT_DATE,
  expected_delivery_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, po_number),
  UNIQUE (id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_orders TO authenticated;
GRANT ALL ON public.purchase_orders TO service_role;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their purchase orders" ON public.purchase_orders FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  purchase_order_id uuid NOT NULL,
  product_name text NOT NULL,
  product_code text,
  quantity numeric(12,3) NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, purchase_order_id, user_id),
  FOREIGN KEY (purchase_order_id, user_id) REFERENCES public.purchase_orders(id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchase_order_items TO authenticated;
GRANT ALL ON public.purchase_order_items TO service_role;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their purchase order products" ON public.purchase_order_items FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.proforma_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  purchase_order_id uuid NOT NULL,
  proforma_number text NOT NULL,
  issued_on date NOT NULL DEFAULT CURRENT_DATE,
  due_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, proforma_number),
  UNIQUE (id, purchase_order_id, user_id),
  UNIQUE (id, user_id),
  FOREIGN KEY (purchase_order_id, user_id) REFERENCES public.purchase_orders(id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.proforma_invoices TO authenticated;
GRANT ALL ON public.proforma_invoices TO service_role;
ALTER TABLE public.proforma_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their proforma invoices" ON public.proforma_invoices FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.proforma_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  proforma_invoice_id uuid NOT NULL,
  purchase_order_id uuid NOT NULL,
  purchase_order_item_id uuid NOT NULL,
  quantity numeric(12,3) NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, proforma_invoice_id, user_id),
  UNIQUE (id, purchase_order_id, user_id),
  FOREIGN KEY (proforma_invoice_id, purchase_order_id, user_id) REFERENCES public.proforma_invoices(id, purchase_order_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (purchase_order_item_id, purchase_order_id, user_id) REFERENCES public.purchase_order_items(id, purchase_order_id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.proforma_items TO authenticated;
GRANT ALL ON public.proforma_items TO service_role;
ALTER TABLE public.proforma_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their proforma products" ON public.proforma_items FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.supplier_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  proforma_invoice_id uuid NOT NULL,
  paid_on date NOT NULL DEFAULT CURRENT_DATE,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  payment_reference text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, proforma_invoice_id, user_id),
  FOREIGN KEY (proforma_invoice_id, user_id) REFERENCES public.proforma_invoices(id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supplier_payments TO authenticated;
GRANT ALL ON public.supplier_payments TO service_role;
ALTER TABLE public.supplier_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their supplier payments" ON public.supplier_payments FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.gst_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  proforma_invoice_id uuid NOT NULL,
  invoice_number text NOT NULL,
  issued_on date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, invoice_number),
  UNIQUE (id, proforma_invoice_id, user_id),
  FOREIGN KEY (proforma_invoice_id, user_id) REFERENCES public.proforma_invoices(id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gst_invoices TO authenticated;
GRANT ALL ON public.gst_invoices TO service_role;
ALTER TABLE public.gst_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their GST invoices" ON public.gst_invoices FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.gst_invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  gst_invoice_id uuid NOT NULL,
  proforma_invoice_id uuid NOT NULL,
  proforma_item_id uuid NOT NULL,
  quantity numeric(12,3) NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, proforma_invoice_id, user_id),
  FOREIGN KEY (gst_invoice_id, proforma_invoice_id, user_id) REFERENCES public.gst_invoices(id, proforma_invoice_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (proforma_item_id, proforma_invoice_id, user_id) REFERENCES public.proforma_items(id, proforma_invoice_id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gst_invoice_items TO authenticated;
GRANT ALL ON public.gst_invoice_items TO service_role;
ALTER TABLE public.gst_invoice_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their GST invoice products" ON public.gst_invoice_items FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  payment_id uuid NOT NULL,
  proforma_invoice_id uuid NOT NULL,
  proforma_item_id uuid NOT NULL,
  gst_invoice_item_id uuid,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (payment_id, proforma_invoice_id, user_id) REFERENCES public.supplier_payments(id, proforma_invoice_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (proforma_item_id, proforma_invoice_id, user_id) REFERENCES public.proforma_items(id, proforma_invoice_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (gst_invoice_item_id, proforma_invoice_id, user_id) REFERENCES public.gst_invoice_items(id, proforma_invoice_id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_allocations TO authenticated;
GRANT ALL ON public.payment_allocations TO service_role;
ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their payment allocations" ON public.payment_allocations FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  purchase_order_id uuid NOT NULL,
  dispatched_on date NOT NULL DEFAULT CURRENT_DATE,
  carrier text,
  tracking_reference text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, purchase_order_id, user_id),
  FOREIGN KEY (purchase_order_id, user_id) REFERENCES public.purchase_orders(id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipments TO authenticated;
GRANT ALL ON public.shipments TO service_role;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their shipments" ON public.shipments FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.shipment_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  shipment_id uuid NOT NULL,
  purchase_order_id uuid NOT NULL,
  purchase_order_item_id uuid NOT NULL,
  quantity_dispatched numeric(12,3) NOT NULL CHECK (quantity_dispatched > 0),
  quantity_received numeric(12,3) NOT NULL DEFAULT 0 CHECK (quantity_received >= 0 AND quantity_received <= quantity_dispatched),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (shipment_id, purchase_order_id, user_id) REFERENCES public.shipments(id, purchase_order_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (purchase_order_item_id, purchase_order_id, user_id) REFERENCES public.purchase_order_items(id, purchase_order_id, user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipment_items TO authenticated;
GRANT ALL ON public.shipment_items TO service_role;
ALTER TABLE public.shipment_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their shipment products" ON public.shipment_items FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());