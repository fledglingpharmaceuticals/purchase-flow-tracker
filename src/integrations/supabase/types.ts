export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      gst_invoice_items: {
        Row: {
          created_at: string
          gst_invoice_id: string
          id: string
          proforma_invoice_id: string
          proforma_item_id: string
          quantity: number
          unit_price: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gst_invoice_id: string
          id?: string
          proforma_invoice_id: string
          proforma_item_id: string
          quantity: number
          unit_price: number
          user_id?: string
        }
        Update: {
          created_at?: string
          gst_invoice_id?: string
          id?: string
          proforma_invoice_id?: string
          proforma_item_id?: string
          quantity?: number
          unit_price?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gst_invoice_items_gst_invoice_id_proforma_invoice_id_user__fkey"
            columns: ["gst_invoice_id", "proforma_invoice_id", "user_id"]
            isOneToOne: false
            referencedRelation: "gst_invoices"
            referencedColumns: ["id", "proforma_invoice_id", "user_id"]
          },
          {
            foreignKeyName: "gst_invoice_items_proforma_item_id_proforma_invoice_id_use_fkey"
            columns: ["proforma_item_id", "proforma_invoice_id", "user_id"]
            isOneToOne: false
            referencedRelation: "proforma_items"
            referencedColumns: ["id", "proforma_invoice_id", "user_id"]
          },
        ]
      }
      gst_invoices: {
        Row: {
          created_at: string
          id: string
          invoice_number: string
          issued_on: string
          proforma_invoice_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invoice_number: string
          issued_on?: string
          proforma_invoice_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          invoice_number?: string
          issued_on?: string
          proforma_invoice_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gst_invoices_proforma_invoice_id_user_id_fkey"
            columns: ["proforma_invoice_id", "user_id"]
            isOneToOne: false
            referencedRelation: "proforma_invoices"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      payment_allocations: {
        Row: {
          amount: number
          created_at: string
          gst_invoice_item_id: string | null
          id: string
          payment_id: string
          proforma_invoice_id: string
          proforma_item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          gst_invoice_item_id?: string | null
          id?: string
          payment_id: string
          proforma_invoice_id: string
          proforma_item_id: string
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          gst_invoice_item_id?: string | null
          id?: string
          payment_id?: string
          proforma_invoice_id?: string
          proforma_item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_gst_invoice_item_id_proforma_invoice_i_fkey"
            columns: ["gst_invoice_item_id", "proforma_invoice_id", "user_id"]
            isOneToOne: false
            referencedRelation: "gst_invoice_items"
            referencedColumns: ["id", "proforma_invoice_id", "user_id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_id_proforma_invoice_id_user_id_fkey"
            columns: ["payment_id", "proforma_invoice_id", "user_id"]
            isOneToOne: false
            referencedRelation: "supplier_payments"
            referencedColumns: ["id", "proforma_invoice_id", "user_id"]
          },
          {
            foreignKeyName: "payment_allocations_proforma_item_id_proforma_invoice_id_u_fkey"
            columns: ["proforma_item_id", "proforma_invoice_id", "user_id"]
            isOneToOne: false
            referencedRelation: "proforma_items"
            referencedColumns: ["id", "proforma_invoice_id", "user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
        }
        Relationships: []
      }
      proforma_invoices: {
        Row: {
          created_at: string
          due_on: string | null
          id: string
          issued_on: string
          proforma_number: string
          purchase_order_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_on?: string | null
          id?: string
          issued_on?: string
          proforma_number: string
          purchase_order_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          due_on?: string | null
          id?: string
          issued_on?: string
          proforma_number?: string
          purchase_order_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proforma_invoices_purchase_order_id_user_id_fkey"
            columns: ["purchase_order_id", "user_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      proforma_items: {
        Row: {
          created_at: string
          id: string
          proforma_invoice_id: string
          purchase_order_id: string
          purchase_order_item_id: string
          quantity: number
          unit_price: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          proforma_invoice_id: string
          purchase_order_id: string
          purchase_order_item_id: string
          quantity: number
          unit_price: number
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          proforma_invoice_id?: string
          purchase_order_id?: string
          purchase_order_item_id?: string
          quantity?: number
          unit_price?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proforma_items_proforma_invoice_id_purchase_order_id_user__fkey"
            columns: ["proforma_invoice_id", "purchase_order_id", "user_id"]
            isOneToOne: false
            referencedRelation: "proforma_invoices"
            referencedColumns: ["id", "purchase_order_id", "user_id"]
          },
          {
            foreignKeyName: "proforma_items_purchase_order_item_id_purchase_order_id_us_fkey"
            columns: ["purchase_order_item_id", "purchase_order_id", "user_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id", "purchase_order_id", "user_id"]
          },
        ]
      }
      purchase_order_items: {
        Row: {
          created_at: string
          id: string
          product_code: string | null
          product_name: string
          purchase_order_id: string
          quantity: number
          unit_price: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_code?: string | null
          product_name: string
          purchase_order_id: string
          quantity: number
          unit_price: number
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          product_code?: string | null
          product_name?: string
          purchase_order_id?: string
          quantity?: number
          unit_price?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_user_id_fkey"
            columns: ["purchase_order_id", "user_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          created_at: string
          expected_delivery_date: string | null
          id: string
          notes: string | null
          po_date: string
          po_number: string
          supplier_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expected_delivery_date?: string | null
          id?: string
          notes?: string | null
          po_date?: string
          po_number: string
          supplier_name: string
          user_id?: string
        }
        Update: {
          created_at?: string
          expected_delivery_date?: string | null
          id?: string
          notes?: string | null
          po_date?: string
          po_number?: string
          supplier_name?: string
          user_id?: string
        }
        Relationships: []
      }
      shipment_items: {
        Row: {
          created_at: string
          id: string
          purchase_order_id: string
          purchase_order_item_id: string
          quantity_dispatched: number
          quantity_received: number
          received_on: string | null
          shipment_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          purchase_order_id: string
          purchase_order_item_id: string
          quantity_dispatched: number
          quantity_received?: number
          received_on?: string | null
          shipment_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          purchase_order_id?: string
          purchase_order_item_id?: string
          quantity_dispatched?: number
          quantity_received?: number
          received_on?: string | null
          shipment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipment_items_purchase_order_item_id_purchase_order_id_us_fkey"
            columns: ["purchase_order_item_id", "purchase_order_id", "user_id"]
            isOneToOne: false
            referencedRelation: "purchase_order_items"
            referencedColumns: ["id", "purchase_order_id", "user_id"]
          },
          {
            foreignKeyName: "shipment_items_shipment_id_purchase_order_id_user_id_fkey"
            columns: ["shipment_id", "purchase_order_id", "user_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id", "purchase_order_id", "user_id"]
          },
        ]
      }
      shipments: {
        Row: {
          carrier: string | null
          created_at: string
          dispatched_on: string
          id: string
          notes: string | null
          purchase_order_id: string
          tracking_reference: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          carrier?: string | null
          created_at?: string
          dispatched_on?: string
          id?: string
          notes?: string | null
          purchase_order_id: string
          tracking_reference?: string | null
          user_id?: string
        }
        Update: {
          carrier?: string | null
          created_at?: string
          dispatched_on?: string
          id?: string
          notes?: string | null
          purchase_order_id?: string
          tracking_reference?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipments_purchase_order_id_user_id_fkey"
            columns: ["purchase_order_id", "user_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      supplier_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          notes: string | null
          paid_on: string
          payment_reference: string | null
          proforma_invoice_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_on?: string
          payment_reference?: string | null
          proforma_invoice_id: string
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_on?: string
          payment_reference?: string | null
          proforma_invoice_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_proforma_invoice_id_user_id_fkey"
            columns: ["proforma_invoice_id", "user_id"]
            isOneToOne: false
            referencedRelation: "proforma_invoices"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
