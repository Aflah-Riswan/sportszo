import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CartItem, Product, ProductVariant } from '../types';

const CART_STORAGE_KEY = 'prosport_active_cart_v1';

interface PersistedCart {
  items: CartItem[];
  billDiscount: number;
}

function loadSavedCart(): PersistedCart {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return { items: [], billDiscount: 0 };
    const parsed = JSON.parse(raw) as PersistedCart;
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      billDiscount: typeof parsed.billDiscount === 'number' ? parsed.billDiscount : 0,
    };
  } catch {
    return { items: [], billDiscount: 0 };
  }
}

interface CartContextValue {
  items: CartItem[];
  billDiscount: number;
  setBillDiscount: (val: number) => void;
  addVariantToCart: (product: Product, variant: ProductVariant, customNote?: string) => void;
  addCustomItemToCart: (item: {
    productName: string;
    variantLabel?: string;
    unitPrice: number;
    costPrice?: number;
    quantity: number;
    customNote?: string;
  }) => void;
  updateQuantity: (cartKey: string, delta: number) => void;
  updateItemPriceAndDiscount: (
    cartKey: string,
    updates: { unitPrice?: number; itemDiscount?: number; customNote?: string }
  ) => void;
  removeItem: (cartKey: string) => void;
  clearCart: () => void;
  subtotal: number;
  grandTotal: number;
  totalItemsCount: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadSavedCart(), []);
  const [items, setItems] = useState<CartItem[]>(initial.items);
  const [billDiscount, setBillDiscount] = useState<number>(initial.billDiscount);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items, billDiscount }));
    } catch {
      // Ignore storage quota issues
    }
  }, [items, billDiscount]);

  const addVariantToCart = useCallback(
    (product: Product, variant: ProductVariant, customNote?: string) => {
      setItems((prev) => {
        const key = customNote ? `${variant._id}::${customNote}` : variant._id;
        const existingIndex = prev.findIndex((it) => it.cartKey === key);

        if (existingIndex >= 0) {
          const updated = [...prev];
          const existing = updated[existingIndex];
          const nextQty = existing.quantity + 1;
          if (!product.isCustomService && variant.stockQty < nextQty) {
            return prev;
          }
          updated[existingIndex] = { ...existing, quantity: nextQty };
          return updated;
        }

        if (!product.isCustomService && variant.stockQty <= 0) {
          return prev;
        }

        const hasMrp = typeof variant.mrp === 'number' && variant.mrp > 0;
        const initialPrice = hasMrp ? variant.mrp! : variant.sellingPrice;

        return [
          ...prev,
          {
            cartKey: key,
            productId: product._id,
            variantId: variant._id,
            productName: product.name,
            variantLabel: variant.variantLabel,
            sku: variant.sku,
            barcode: variant.barcode,
            quantity: 1,
            maxStock: product.isCustomService ? undefined : variant.stockQty,
            unitPrice: initialPrice,
            costPrice: variant.costPrice,
            mrp: hasMrp ? variant.mrp : undefined,
            minSellingPrice: hasMrp ? variant.sellingPrice : undefined,
            itemDiscount: 0,
            isCustomItem: product.isCustomService,
            customNote,
          },
        ];
      });
    },
    []
  );

  const addCustomItemToCart = useCallback(
    (item: {
      productName: string;
      variantLabel?: string;
      unitPrice: number;
      costPrice?: number;
      quantity: number;
      customNote?: string;
    }) => {
      const cartKey = `custom::${Date.now()}::${Math.random().toString(36).slice(2, 6)}`;
      setItems((prev) => [
        ...prev,
        {
          cartKey,
          productName: item.productName,
          variantLabel: item.variantLabel || 'Custom Item',
          quantity: Math.max(1, item.quantity),
          unitPrice: Math.max(0, item.unitPrice),
          costPrice: item.costPrice !== undefined ? Math.max(0, item.costPrice) : undefined,
          itemDiscount: 0,
          isCustomItem: true,
          customNote: item.customNote,
        },
      ]);
    },
    []
  );

  const updateQuantity = useCallback((cartKey: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((it) => {
          if (it.cartKey !== cartKey) return it;
          const nextQty = it.quantity + delta;
          if (nextQty <= 0) return null;
          if (it.maxStock !== undefined && nextQty > it.maxStock) {
            return { ...it, quantity: it.maxStock };
          }
          return { ...it, quantity: nextQty };
        })
        .filter((it): it is CartItem => it !== null)
    );
  }, []);

  const updateItemPriceAndDiscount = useCallback(
    (cartKey: string, updates: { unitPrice?: number; itemDiscount?: number; customNote?: string }) => {
      setItems((prev) =>
        prev.map((it) => (it.cartKey === cartKey ? { ...it, ...updates } : it))
      );
    },
    []
  );

  const removeItem = useCallback((cartKey: string) => {
    setItems((prev) => prev.filter((it) => it.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setBillDiscount(0);
    localStorage.removeItem(CART_STORAGE_KEY);
  }, []);

  const subtotal = useMemo(
    () =>
      items.reduce((sum, it) => {
        const gross = it.quantity * it.unitPrice;
        return sum + Math.max(0, gross - (it.itemDiscount || 0));
      }, 0),
    [items]
  );

  const grandTotal = useMemo(
    () => Math.max(0, subtotal - Math.min(subtotal, billDiscount || 0)),
    [subtotal, billDiscount]
  );

  const totalItemsCount = useMemo(
    () => items.reduce((sum, it) => sum + it.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        billDiscount,
        setBillDiscount,
        addVariantToCart,
        addCustomItemToCart,
        updateQuantity,
        updateItemPriceAndDiscount,
        removeItem,
        clearCart,
        subtotal,
        grandTotal,
        totalItemsCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
