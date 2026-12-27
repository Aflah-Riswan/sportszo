import React, { useEffect, useState } from 'react';
import { Check, Edit3, KeyRound, Plus, Store, Trash2, Users, X } from 'lucide-react';
import { PasswordInput } from '../components/common/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { settingsApi } from '../services/analytics.service';
import { authApi } from '../services/auth.service';
import { Owner, PrintFormat, UserRole } from '../types';

export const SettingsPage: React.FC = () => {
  const { owner: currentOwner, settings, refreshSettings } = useAuth();
  const [owners, setOwners] = useState<Owner[]>([]);

  const [shopName, setShopName] = useState('');
  const [tagline, setTagline] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiPayeeName, setUpiPayeeName] = useState('');
  const [defaultPrintFormat, setDefaultPrintFormat] = useState<PrintFormat>('THERMAL_80MM');
  const [defaultSellingPricePercent, setDefaultSellingPricePercent] = useState('10');
  const [receiptFooterNote, setReceiptFooterNote] = useState('');
  const [savingShop, setSavingShop] = useState(false);
  const [shopMsg, setShopMsg] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  // Owner Management modal state
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [editingOwner, setEditingOwner] = useState<Owner | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerRole, setOwnerRole] = useState<UserRole>('ADMIN');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [ownerError, setOwnerError] = useState<string | null>(null);
  const [savingOwner, setSavingOwner] = useState(false);
  const [removingOwner, setRemovingOwner] = useState<Owner | null>(null);
  const [removeOwnerError, setRemoveOwnerError] = useState<string | null>(null);
  const [deletingOwner, setDeletingOwner] = useState(false);

  const loadOwners = () => {
    authApi.listOwners().then(setOwners).catch(() => undefined);
  };

  useEffect(() => {
    if (settings) {
      setShopName(settings.shopName || '');
      setTagline(settings.tagline || '');
      setAddress(settings.address || '');
      setPhone(settings.phone || '');
      setUpiId(settings.upiId || '');
      setUpiPayeeName(settings.upiPayeeName || '');
      setDefaultPrintFormat(settings.defaultPrintFormat || 'THERMAL_80MM');
      setDefaultSellingPricePercent(String(settings.defaultSellingPricePercent ?? 10));
      setReceiptFooterNote(settings.receiptFooterNote || '');
    }
  }, [settings]);

  useEffect(() => {
    loadOwners();
  }, []);

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingShop(true);
    setShopMsg(null);
    try {
      await settingsApi.updateSettings({
        shopName,
        tagline,
        address,
        phone,
        upiId,
        upiPayeeName,
        defaultPrintFormat,
        defaultSellingPricePercent: Math.min(90, Math.max(0, Number(defaultSellingPricePercent) || 0)),
        receiptFooterNote,
      });
      await refreshSettings();
      setShopMsg('Shop settings updated!');
    } finally {
      setSavingShop(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg('Password changed successfully!');
    } catch (err) {
      setPwMsg(err instanceof Error ? err.message : 'Failed to update password');
    }
  };

  const openAddOwner = () => {
    setEditingOwner(null);
    setOwnerName('');
    setOwnerEmail('');
    setOwnerPhone('');
    setOwnerRole('STAFF');
    setOwnerPassword('');
    setOwnerError(null);
    setOwnerModalOpen(true);
  };

  const openEditOwner = (o: Owner) => {
    setEditingOwner(o);
    setOwnerName(o.name);
    setOwnerEmail(o.email);
    setOwnerPhone(o.phone || '');
    setOwnerRole(o.role === 'STAFF' ? 'STAFF' : 'ADMIN');
    setOwnerPassword('');
    setOwnerError(null);
    setOwnerModalOpen(true);
  };

  const handleSaveOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnerError(null);
    setSavingOwner(true);
    try {
      if (editingOwner) {
        await authApi.updateOwner(editingOwner.id, {
          name: ownerName.trim(),
          email: ownerEmail.trim(),
          phone: ownerPhone.trim() || undefined,
          role: ownerRole,
          ...(ownerPassword.trim() ? { newPassword: ownerPassword.trim() } : {}),
        });
      } else {
        await authApi.createOwner({
          name: ownerName.trim(),
          email: ownerEmail.trim(),
          phone: ownerPhone.trim() || undefined,
          role: ownerRole,
          password: ownerPassword,
        });
      }
      setOwnerModalOpen(false);
      loadOwners();
    } catch (err) {
      setOwnerError(err instanceof Error ? err.message : 'Failed to save owner');
    } finally {
      setSavingOwner(false);
    }
  };

  const handleConfirmRemoveOwner = async () => {
    if (!removingOwner) return;
    setRemoveOwnerError(null);
    setDeletingOwner(true);
    try {
      await authApi.deleteOwner(removingOwner.id);
      setRemovingOwner(null);
      loadOwners();
    } catch (err) {
      setRemoveOwnerError(err instanceof Error ? err.message : 'Failed to remove owner');
    } finally {
      setDeletingOwner(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Shop Settings</h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Configure printed bill header, shop UPI QR details, print format &amp; shop owners.
        </p>
      </div>

      <form
        onSubmit={handleSaveShop}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <Store className="w-5 h-5 text-indigo-600" />
          <h3 className="font-bold text-slate-900">Shop &amp; Bill Configuration</h3>
        </div>

        {shopMsg && (
          <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm font-medium">
            {shopMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Shop Name</label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">Tagline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">Shop Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Shop UPI ID (for QR Code Checkout)
            </label>
            <input
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="yourshop@upi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">UPI Payee Name</label>
            <input
              type="text"
              value={upiPayeeName}
              onChange={(e) => setUpiPayeeName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Default Print Format
            </label>
            <select
              value={defaultPrintFormat}
              onChange={(e) => setDefaultPrintFormat(e.target.value as PrintFormat)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="THERMAL_80MM">80mm Thermal POS Receipt</option>
              <option value="THERMAL_58MM">58mm Thermal POS Receipt</option>
              <option value="A4">A4 Invoice</option>
              <option value="A5">A5 Invoice</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Default Min Selling Price (% below MRP)
            </label>
            <input
              type="number"
              min="0"
              max="90"
              step="1"
              value={defaultSellingPricePercent}
              onChange={(e) => setDefaultSellingPricePercent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Auto-calculates default Minimum Selling Price from MRP when adding new products (e.g. 10% = ₹900 floor on ₹1,000 MRP).
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Receipt Footer Note
            </label>
            <input
              type="text"
              value={receiptFooterNote}
              onChange={(e) => setReceiptFooterNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingShop}
          className="px-5 py-2.5 max-sm:w-full max-sm:justify-center rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2"
        >
          <Check className="w-4 h-4" />
          <span>{savingShop ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <h3 className="font-bold text-slate-900">Team &amp; Roles ({owners.length})</h3>
            </div>
            <button
              type="button"
              onClick={openAddOwner}
              className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add User</span>
            </button>
          </div>

          <div className="space-y-2">
            {owners.map((o) => {
              const isSelf = currentOwner?.id === o.id;
              return (
                <div
                  key={o.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex justify-between items-center max-sm:flex-col max-sm:items-stretch gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-bold text-slate-900 truncate">{o.name}</p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          o.role === 'STAFF'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.role === 'STAFF' ? 'Staff' : 'Admin'}
                      </span>
                      {isSelf && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold">
                          You
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">{o.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 max-sm:justify-end">
                    <button
                      type="button"
                      onClick={() => openEditOwner(o)}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => {
                          setRemoveOwnerError(null);
                          setRemovingOwner(o);
                        }}
                        title={`Remove ${o.name}`}
                        className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-500 hover:text-rose-700 text-xs font-semibold flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleChangePassword}
          className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <KeyRound className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900">Change My Password</h3>
          </div>

          {pwMsg && (
            <div className="p-2.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold">
              {pwMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Current Password
            </label>
            <PasswordInput
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              New Password (min 6 chars)
            </label>
            <PasswordInput
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
          >
            Update Password
          </button>
        </form>
      </div>

      {/* Add / Edit Owner Modal */}
      {ownerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {editingOwner ? 'Edit User Account' : 'Add Team Account'}
              </h3>
              <button
                onClick={() => setOwnerModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-200/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOwner} className="p-6 space-y-4">
              {ownerError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                  {ownerError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Owner Name *
                </label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Rahul"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="owner@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Role &amp; Access Level *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOwnerRole('ADMIN')}
                    className={`p-2.5 rounded-xl border-2 text-left transition-all ${
                      ownerRole === 'ADMIN'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <p className="text-xs font-bold">Admin / Owner</p>
                    <p className="text-[10.5px] opacity-75">Full access + Edit bills</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOwnerRole('STAFF')}
                    className={`p-2.5 rounded-xl border-2 text-left transition-all ${
                      ownerRole === 'STAFF'
                        ? 'border-sky-600 bg-sky-50 text-sky-900'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <p className="text-xs font-bold">Staff / Cashier</p>
                    <p className="text-[10.5px] opacity-75">POS billing &amp; stock check only</p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {editingOwner
                    ? 'Reset Temporary Password (leave blank to keep current)'
                    : 'Temporary Password (min 6 chars) *'}
                </label>
                <PasswordInput
                  required={!editingOwner}
                  minLength={editingOwner ? undefined : 6}
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder={editingOwner ? 'Leave blank to keep existing' : 'Enter temp password'}
                  className="py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setOwnerModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOwner}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
                >
                  {savingOwner ? 'Saving...' : editingOwner ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Owner Confirmation Modal */}
      {removingOwner && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 p-6 space-y-4">
            <h3 className="font-bold text-lg text-slate-900">
              Remove {removingOwner.name}?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              <strong>{removingOwner.email}</strong> will no longer be able to sign in. Existing
              bills and purchases recorded under their name will still remain in reports.
            </p>
            {removeOwnerError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {removeOwnerError}
              </div>
            )}
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setRemovingOwner(null)}
                disabled={deletingOwner}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoveOwner}
                disabled={deletingOwner}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-sm font-bold"
              >
                {deletingOwner ? 'Removing...' : 'Confirm Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
