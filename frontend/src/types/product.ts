export type ProductCategory = string;

export interface Product {
  id: number;
  name: string;
  category: ProductCategory;
  price: number;
  imageUrl: string;
  stock: number;
  categoryName?: string;
  categoryId?: number | null;
  description?: string;
  sizes?: Array<{ code: string; name: string; price: number }>;
  toppings?: Array<{ id: number; name: string; price: number }>;
}
