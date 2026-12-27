export interface Category {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  created_at: string;
}

export interface ProductPackage {
  id: string;
  product_id: string;
  type: string;
  duration: string;
  price: number;
  sort_order: number;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string;
  terms: string;
  logo_url: string | null;
  logo_path: string | null;
  is_visible: boolean;
  in_stock: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductWithRelations extends Product {
  categories: Pick<Category, 'id' | 'name' | 'slug'> | null;
  packages: ProductPackage[];
}

export interface StoreSettings {
  id: number;
  whatsapp_number: string;
  updated_at: string;
}

export interface PackageDraft {
  id?: string;
  clientKey: string;
  type: string;
  duration: string;
  price: string;
}

export interface ProductFormValues {
  name: string;
  slug: string;
  category_id: string | null;
  description: string;
  terms: string;
  is_visible: boolean;
  in_stock: boolean;
  logo_url: string | null;
  logo_path: string | null;
  packages: Array<{
    id?: string;
    type: string;
    duration: string;
    price: number;
    sort_order: number;
  }>;
}

export interface SaleRecord {
  id: string;
  sale_date: string;
  product_id: string | null;
  product_name: string;
  package_label: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  buyer_contact: string;
  payment_method: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface SaleFormValues {
  sale_date: string;
  product_id: string | null;
  product_name: string;
  package_label: string;
  quantity: number;
  unit_price: number;
  buyer_contact: string;
  payment_method: string;
  notes: string;
}

export interface Promo {
  id: string;
  title: string;
  subtitle: string;
  highlight_label: string;
  promo_code: string;
  cta_label: string;
  cta_url: string;
  image_url: string | null;
  image_path: string | null;
  is_active: boolean;
  sort_order: number;
  valid_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface PromoFormValues {
  title: string;
  subtitle: string;
  highlight_label: string;
  promo_code: string;
  cta_label: string;
  cta_url: string;
  image_url: string | null;
  image_path: string | null;
  is_active: boolean;
  sort_order: number;
  valid_until: string | null;
}

