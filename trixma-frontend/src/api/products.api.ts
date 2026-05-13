import { api } from './client';

export interface Product {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  price: string;
  unit: string | null;
  active: boolean;
  trackStock: boolean;
  stockOnHand: string;
  lowStockThreshold: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductInput {
  name: string;
  description?: string;
  price: number;
  unit?: string;
  active?: boolean;
  trackStock?: boolean;
  stockOnHand?: number;
  lowStockThreshold?: number;
}

export type UpdateProductInput = Partial<CreateProductInput>;

export interface LowStockProduct {
  id: string;
  name: string;
  unit: string | null;
  stockOnHand: string;
  lowStockThreshold: string;
}

export async function listProducts(includeInactive = false): Promise<Product[]> {
  const { data } = await api.get<Product[]>('/products', {
    params: includeInactive ? { includeInactive: true } : undefined,
  });
  return data;
}

export async function getProduct(id: string): Promise<Product> {
  const { data } = await api.get<Product>(`/products/${id}`);
  return data;
}

export async function createProduct(input: CreateProductInput): Promise<Product> {
  const { data } = await api.post<Product>('/products', input);
  return data;
}

export async function updateProduct(id: string, input: UpdateProductInput): Promise<Product> {
  const { data } = await api.patch<Product>(`/products/${id}`, input);
  return data;
}

export async function deleteProduct(id: string): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/products/${id}`);
  return data;
}

export async function listLowStock(): Promise<LowStockProduct[]> {
  const { data } = await api.get<LowStockProduct[]>('/products/low-stock');
  return data;
}

export async function adjustStock(id: string, delta: number, reason?: string): Promise<Product> {
  const { data } = await api.post<Product>(`/products/${id}/stock-adjust`, { delta, reason });
  return data;
}
