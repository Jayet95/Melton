import type { Calculator, SaleUnit } from "./catalog";

/** Admin data model. Money in agorot. */

export type Role = "admin" | "staff";
export const ROLE_LABELS: Record<Role, string> = { admin: "מנהל", staff: "עובד" };

export interface AdminMe {
  email: string;
  role: Role;
  name?: string;
}

export type ProductStatus = "active" | "hidden" | "draft";
export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = { active: "פעיל", hidden: "מוסתר מהאתר", draft: "טיוטה" };

export type AdminCalculator = { kind: "none" } | Exclude<Calculator, { kind: "coverage" }> | Extract<Calculator, { kind: "coverage" }>;

export interface SpecRow {
  key: string;
  value: string;
}

export interface AdminProduct {
  id: string;
  name: string;
  /** English name and description for the English site (optional; Hebrew is shown when empty). */
  nameEn?: string;
  descriptionEn?: string;
  /** Customers can ask for it cut to size (e.g. steel mesh). */
  cutToSize?: boolean;
  sku: string;
  brand: string;
  categoryId: string;
  subcategoryId: string | null;
  descriptionHtml: string;
  images: string[];
  price: number;
  salePrice: number | null;
  saleStart: string | null;
  saleEnd: string | null;
  contractorPrice: number | null;
  unit: SaleUnit;
  unitLabel: string;
  minQty: number;
  step: number;
  stockQty: number;
  lowStockThreshold: number;
  allowBackorder: boolean;
  weightKg: number;
  requiresCrane: boolean;
  pickup: boolean;
  specs: SpecRow[];
  israeliStandard: boolean;
  calculator: AdminCalculator;
  relatedIds: string[];
  seo: { slug: string; title: string; description: string };
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  parentId: string | null;
  order: number;
  visible: boolean;
}

export interface Banner {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  buttonText: string;
  buttonLink: string;
  start: string;
  end: string;
  order: number;
  active: boolean;
}

export type QuoteStatus = "new" | "in_progress" | "sent" | "closed";
export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = { new: "חדשה", in_progress: "בטיפול", sent: "נשלחה הצעה", closed: "נסגרה" };

export interface QuoteRequest {
  id: string;
  createdAt: string;
  name: string;
  phone: string;
  email: string;
  company: string;
  site: string;
  date: string;
  items: string;
  status: QuoteStatus;
  notes: string;
  orderNumber: string | null;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  invited: boolean;
}

export type AuditEntity = "product" | "order" | "category" | "promotion" | "zone" | "quote" | "user" | "settings" | "payment";
export const AUDIT_ENTITY_LABELS: Record<AuditEntity, string> = {
  product: "מוצר",
  order: "הזמנה",
  category: "קטגוריה",
  promotion: "מבצעים",
  zone: "אזור משלוח",
  quote: "הצעת מחיר",
  user: "משתמש",
  settings: "הגדרות",
  payment: "דרישת תשלום",
};

export interface AuditEntry {
  id: string;
  at: string;
  by: string;
  entity: AuditEntity;
  entityId: string;
  action: "create" | "update" | "delete" | "status";
  summary: string;
  changes: { field: string; from: string; to: string }[];
}
