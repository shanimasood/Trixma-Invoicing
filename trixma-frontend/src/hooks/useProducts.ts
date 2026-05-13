import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adjustStock,
  createProduct,
  deleteProduct,
  getProduct,
  listLowStock,
  listProducts,
  updateProduct,
  type CreateProductInput,
  type UpdateProductInput,
} from '../api/products.api';

const KEYS = {
  list: (includeInactive: boolean) => ['products', 'list', includeInactive] as const,
  detail: (id: string) => ['products', id] as const,
  all: ['products'] as const,
};

export function useProductsList(includeInactive = false) {
  return useQuery({
    queryKey: KEYS.list(includeInactive),
    queryFn: () => listProducts(includeInactive),
  });
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: id ? KEYS.detail(id) : ['products', 'noop'],
    queryFn: () => getProduct(id as string),
    enabled: !!id,
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProductInput) => createProduct(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.all }),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateProductInput }) => updateProduct(id, input),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteProduct(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.all }),
  });
}

export function useLowStockList() {
  return useQuery({
    queryKey: ['products', 'low-stock'],
    queryFn: listLowStock,
  });
}

export function useAdjustStock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, delta, reason }: { id: string; delta: number; reason?: string }) =>
      adjustStock(id, delta, reason),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: ['products', 'low-stock'] });
    },
  });
}
