import React, { useEffect, useState } from 'react';
import { PackagePlus, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { inventoryApi } from '../../services/inventory.service';
import { Category, Product } from '../../types';

const FIT_OPTIONS = ['Senior', 'Junior', 'Kids', 'Unisex / Free Fit'];

interface VariantDraft {
  size: string;
  color: string;
  fit: string;
  barcode: string;
  costPrice: string;
  mrp: string;
  sellingPrice: string;
  stockQty: string;
  lowStockThreshold: string;
}

interface ProductFormModalProps {
  isOpen: boolean;
  categories: Category[];
  editingProduct?: Product | null;
  onClose: () => void;
  onSaved: () => void;
  onOpenNewCategory?: () => void;
}

const EMPTY_VARIANT: VariantDraft = {
  size: '',
  color: '',
  fit: 'Senior',
  barcode: '',
  costPrice: '0',
  mrp: '',
  sellingPrice: '',
  stockQty: '10',
  lowStockThreshold: '5',
};

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  categories,
  editingProduct,
  onClose,
  onSaved,
  onOpenNewCategory,
}) => {
  const { isAdmin, settings } = useAuth();
  const defaultMinPct = settings?.defaultSellingPricePercent ?? 10;
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [description, setDescription] = useState('');
  const [hasSizesOrFit, setHasSizesOrFit] = useState(true);
  const [variants, setVariants] = useState<VariantDraft[]>([{ ...EMPTY_VARIANT }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingProduct) {
      setName(editingProduct.name);
      setCategoryId(editingProduct.categoryId);
      setBrand(editingProduct.brand || '');
      setSupplierName(editingProduct.supplierName || '');
      setDescription(editingProduct.description || '');
    } else {
      setName('');
      setCategoryId(categories[0]?._id || '');
      setBrand('');
      setSupplierName('');
      setDescription('');
      setHasSizesOrFit(true);
      setVariants([{ ...EMPTY_VARIANT }]);
    }
  }, [isOpen, editingProduct, categories]);

  if (!isOpen) return null;

  const addVariantRow = () => {
    setVariants((prev) => [...prev, { ...EMPTY_VARIANT }]);
  };

  const removeVariantRow = (idx: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateVariantField = (idx: number, field: keyof VariantDraft, value: string) => {
    setVariants((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (field === 'mrp') {
          const mrpVal = Number(value);
          const autoSell =
            value.trim() !== '' && Number.isFinite(mrpVal) && mrpVal > 0
              ? String(Math.round(mrpVal * (1 - defaultMinPct / 100) * 100) / 100)
              : row.sellingPrice;
          return { ...row, mrp: value, sellingPrice: autoSell };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!editingProduct) {
      for (let i = 0; i < variants.length; i++) {
        const mrpNum = Number(variants[i].mrp);
        const sellNum = Number(variants[i].sellingPrice);
        if (variants[i].mrp.trim() && mrpNum > 0 && sellNum > mrpNum) {
          setError(
            `Variant #${i + 1}: Min Selling Price (₹${sellNum}) cannot be higher than MRP (₹${mrpNum}).`
          );
          return;
        }
      }
    }

    setSaving(true);

    try {
      if (editingProduct) {
        await inventoryApi.updateProduct(editingProduct._id, {
          name: name.trim(),
          categoryId,
          brand: brand.trim() || undefined,
          supplierName: supplierName.trim() || undefined,
          description: description.trim() || undefined,
          isCustomService: false,
        });
      } else {
        const activeVariants = hasSizesOrFit ? variants : variants.slice(0, 1);
        await inventoryApi.createProduct({
          name: name.trim(),
          categoryId,
          brand: brand.trim() || undefined,
          supplierName: isAdmin ? supplierName.trim() || undefined : undefined,
          description: description.trim() || undefined,
          isCustomService: false,
          hasVariants: hasSizesOrFit,
          variants: activeVariants.map((v) => ({
            barcode: v.barcode.trim() || undefined,
            attributes: {
              ...(hasSizesOrFit && v.size.trim() ? { size: v.size.trim() } : {}),
              ...(v.color.trim() ? { color: v.color.trim() } : {}),
              ...(hasSizesOrFit && v.fit.trim() ? { fit: v.fit.trim() } : {}),
            },
            costPrice: isAdmin ? Math.max(0, Number(v.costPrice) || 0) : 0,
            mrp: v.mrp.trim() && Number(v.mrp) > 0 ? Number(v.mrp) : undefined,
            sellingPrice: Math.max(0, Number(v.sellingPrice) || 0),
            stockQty: Math.max(0, parseInt(v.stockQty, 10) || 0),
            lowStockThreshold: Math.max(0, parseInt(v.lowStockThreshold, 10) || 5),
          })),
        });
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden my-auto max-h-[92vh] flex flex-col border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">
                {editingProduct ? 'Edit Product Details' : 'Add New Product'}
              </h3>
              <p className="text-xs text-slate-500">
                Enter brand, category, fit type (Senior/Junior/Kids), size, color, price &amp; stock
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Match Jerseys, Football Boots, Grip Socks"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700">Category *</label>
                {onOpenNewCategory && (
                  <button
                    type="button"
                    onClick={onOpenNewCategory}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
                  >
                    + New Category
                  </button>
                )}
              </div>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Brand Name (Optional)
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Nivia, Vector, Cosco, Local"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            {isAdmin && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Seller / Supplier Name (Optional)
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="e.g. King Sports, Metro Distributors"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Description / Material Note (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Dry-fit polyester fabric or leather upper"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {!editingProduct && (
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">
                    {hasSizesOrFit
                      ? 'Product Variants (Fit Type, Size, Color, Price & Stock)'
                      : 'Simple Item Pricing & Stock (No Size / Fit)'}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {hasSizesOrFit
                      ? 'Add one row per size/color/fit combination'
                      : 'For products like Bags, Footballs, Bats, Bottles without size or fit'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
                    <button
                      type="button"
                      onClick={() => setHasSizesOrFit(true)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        hasSizesOrFit
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      With Size / Fit
                    </button>
                    <button
                      type="button"
                      onClick={() => setHasSizesOrFit(false)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        !hasSizesOrFit
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      No Size / Fit (Bag, Ball)
                    </button>
                  </div>

                  {hasSizesOrFit && (
                    <button
                      type="button"
                      onClick={addVariantRow}
                      className="px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Another Variant</span>
                    </button>
                  )}
                </div>
              </div>

              {(hasSizesOrFit ? variants : variants.slice(0, 1)).map((v, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                      {hasSizesOrFit ? `Variant #${idx + 1}` : 'Standard Item'}
                    </span>
                    {hasSizesOrFit && variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeVariantRow(idx)}
                        className="text-rose-500 hover:text-rose-700 p-1 rounded-lg hover:bg-rose-50 flex items-center gap-1 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {hasSizesOrFit && (
                      <>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Fit Type
                          </label>
                          <select
                            value={v.fit}
                            onChange={(e) => updateVariantField(idx, 'fit', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                          >
                            <option value="">None (No Fit)</option>
                            {FIT_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Size
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. M, L, UK 8"
                            value={v.size}
                            onChange={(e) => updateVariantField(idx, 'size', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Color
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Royal Blue"
                        value={v.color}
                        onChange={(e) => updateVariantField(idx, 'color', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Barcode (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="Leave blank for manual items"
                        value={v.barcode}
                        onChange={(e) => updateVariantField(idx, 'barcode', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        MRP (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="e.g. 599"
                        value={v.mrp}
                        onChange={(e) => updateVariantField(idx, 'mrp', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Min Selling Price (₹) *
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        step="0.01"
                        placeholder={`Auto ${defaultMinPct}% off MRP`}
                        value={v.sellingPrice}
                        onChange={(e) => updateVariantField(idx, 'sellingPrice', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                      {v.mrp.trim() && Number(v.mrp) > 0 && (
                        <p className="text-[10px] text-indigo-600 mt-0.5">
                          Default: {defaultMinPct}% below MRP
                        </p>
                      )}
                    </div>

                    {isAdmin && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Purchase / Cost (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="e.g. 280"
                          value={v.costPrice}
                          onChange={(e) => updateVariantField(idx, 'costPrice', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Opening Stock Qty *
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        placeholder="e.g. 20"
                        value={v.stockQty}
                        onChange={(e) => updateVariantField(idx, 'stockQty', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Low Stock Alert At
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="e.g. 5"
                        value={v.lowStockThreshold}
                        onChange={(e) =>
                          updateVariantField(idx, 'lowStockThreshold', e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-sm shadow-sm"
            >
              {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Save New Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
