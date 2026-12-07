/** Catalog types shared by the store, the admin and the API. All money values are integers in agorot. */

export type SaleUnit = "bag" | "unit" | "sqm" | "cbm" | "ton" | "pallet" | "meter" | "box";

export const SALE_UNIT_LABELS: Record<SaleUnit, string> = {
  bag: "שק",
  unit: "יחידה",
  sqm: "מ״ר",
  cbm: "מ״ק",
  ton: "טון",
  pallet: "משטח",
  meter: "מטר רץ",
  box: "ארגז",
};

/** Units offered as filters in the store catalog. */
export const STORE_FILTER_UNITS: SaleUnit[] = ["bag", "unit", "sqm", "cbm", "ton", "pallet"];

export type StockStatus = "in" | "low" | "out";

export const STOCK_LABELS: Record<StockStatus, string> = {
  in: "במלאי",
  low: "מלאי נמוך",
  out: "אזל",
};

/** Quantity calculator shown on the product page, by product type. */
export type Calculator =
  /** Floor/wall tiles: area in m² → boxes, including 10% waste. */
  | { kind: "tiles"; sqmPerBox: number }
  /** Blocks/bricks: wall length × height → number of units. */
  | { kind: "blocks"; perSqm: number }
  /** Concrete and bulk materials: volume in m³ → sale units. */
  | { kind: "volume"; unitsPerCbm: number }
  /** Area-covering products (boards, paint, membranes): m² → sale units. */
  | { kind: "coverage"; sqmPerUnit: number; withCoats?: boolean };

export interface ProductSpecs {
  weight: string;
  dimensions: string;
  standard: string;
  material: string;
  coverage: string;
}

export interface Category {
  slug: string;
  name: string;
  description: string;
  /** Image URL. */
  image: string;
  subcategories: string[];
  productCount: number;
}

export interface Product {
  slug: string;
  name: string;
  /** English name / description for the English site (optional). */
  nameEn?: string;
  descriptionEn?: string;
  /** Customers can ask for it cut to size (e.g. steel mesh). */
  cutToSize?: boolean;
  brand: string;
  sku: string;
  category: string;
  subcategory: string;
  /** Price per sale unit in agorot, VAT included. */
  price: number;
  /** Previous price in agorot when on sale. */
  oldPrice?: number;
  saleUnit: SaleUnit;
  /** Human label for the unit, e.g. "שק 25 ק״ג". */
  unitLabel: string;
  stock: StockStatus;
  israeliStandard: boolean;
  pickup: boolean;
  /** Weight of one sale unit in kg. */
  weightKg: number;
  specs: ProductSpecs;
  description: string;
  /** Image URLs; the first is the main image. */
  images: string[];
  /** Slugs of complementary products. */
  related: string[];
  calculator?: Calculator;
  /** Lower is more recommended. */
  rank: number;
  /** Higher is newer. */
  addedOrder: number;
}

export interface ProductQuery {
  category?: string;
  q?: string;
  sub?: string;
  brands?: string[];
  /** Agorot. */
  minPrice?: number;
  /** Agorot. */
  maxPrice?: number;
  units?: SaleUnit[];
  inStock?: boolean;
  israeliStandard?: boolean;
  pickup?: boolean;
  sort?: "recommended" | "price-asc" | "price-desc" | "new";
  limit?: number;
}

export interface ProductListResult {
  items: Product[];
  total: number;
  facets: {
    brands: { brand: string; count: number }[];
    units: { unit: SaleUnit; count: number }[];
    /** Agorot, for the price slider (ignores the price filter itself). */
    priceRange: { min: number; max: number };
  };
}
