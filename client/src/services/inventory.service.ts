import {
  AdjustStockDto,
  CreateProductDto,
  CreateVariantDto,
  QuickRegisterBarcodeDto,
  UpdateVariantDto,
} from '../dtos';
import { Category, Product, ProductVariant, StockMovement } from '../types';
import { apiRequest } from './api.client';

export const inventoryApi = {
  getCategories: (activeOnly = true) =>
    apiRequest<Category[]>(`/categories?activeOnly=${activeOnly}`),

  createCategory: (name: string, description?: string) =>
    apiRequest<Category>('/categories', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    }),

  getProducts: (params: { search?: string; categoryId?: string; page?: number; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.categoryId) qs.set('categoryId', params.categoryId);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return apiRequest<{
      items: Product[];
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>(`/products?${qs.toString()}`);
  },

  createProduct: (dto: CreateProductDto) =>
    apiRequest<Product>('/products', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  updateProduct: (id: string, data: Partial<Product>) =>
    apiRequest<Product>(`/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  quickRegisterBarcode: (dto: QuickRegisterBarcodeDto) =>
    apiRequest<{ product: Product; variant: ProductVariant }>('/products/quick-register-barcode', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  lookupBarcode: (barcode: string) =>
    apiRequest<{ found: boolean; barcode: string; variant: ProductVariant | null }>(
      `/variants/barcode/${encodeURIComponent(barcode.trim())}`
    ),

  searchVariants: (q: string) =>
    apiRequest<ProductVariant[]>(`/variants/search?q=${encodeURIComponent(q)}`),

  getLowStock: () => apiRequest<ProductVariant[]>('/variants/low-stock'),

  createVariant: (dto: CreateVariantDto) =>
    apiRequest<ProductVariant>('/variants', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  updateVariant: (id: string, dto: UpdateVariantDto) =>
    apiRequest<ProductVariant>(`/variants/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),

  adjustStock: (id: string, dto: AdjustStockDto) =>
    apiRequest<ProductVariant>(`/variants/${id}/adjust-stock`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  getStockHistory: (id: string) => apiRequest<StockMovement[]>(`/variants/${id}/stock-history`),
};
