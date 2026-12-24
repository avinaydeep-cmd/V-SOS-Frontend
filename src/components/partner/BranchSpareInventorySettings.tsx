import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient';
import { SparePartListing, SparePartOrderRecord } from '../../types/bikesos';

type BranchType = 'GARAGE' | 'SHOWROOM';
type InventoryDraft = {
  name: string;
  brand: string;
  category: string;
  compatibleModels: string;
  priceInr: number;
  stockQuantity: number;
};

const EMPTY_DRAFT: InventoryDraft = {
  name: '',
  brand: '',
  category: '',
  compatibleModels: '',
  priceInr: 0,
  stockQuantity: 0,
};

interface BranchSpareInventorySettingsProps {
  branchId: string;
  branchType: BranchType;
}

export const BranchSpareInventorySettings: React.FC<BranchSpareInventorySettingsProps> = ({
  branchId,
  branchType,
}) => {
  const [spares, setSpares] = useState<SparePartListing[]>([]);
  const [orders, setOrders] = useState<SparePartOrderRecord[]>([]);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [inventoryResponse, ordersResponse] = await Promise.all([
        apiClient.getPartnerSpareParts(branchId, branchType),
        apiClient.getPartnerSpareOrders(),
      ]);
      setSpares(inventoryResponse.spares);
      setOrders(ordersResponse.orders.filter((order) => order.outletId === branchId));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load spare inventory.');
    } finally {
      setLoading(false);
    }
  }, [branchId, branchType]);

  useEffect(() => {
    void load();
  }, [load]);

  const createInventoryItem = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiClient.createPartnerSparePart({
        branchId,
        branchType,
        name: draft.name.trim(),
        brand: draft.brand.trim(),
        category: draft.category.trim(),
        compatibleModels: draft.compatibleModels.split(',').map((model) => model.trim()).filter(Boolean),
        priceInr: draft.priceInr,
        stockQuantity: draft.stockQuantity,
      });
      setDraft(EMPTY_DRAFT);
      setNotice('Spare part added to your inventory.');
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to add spare inventory.');
    } finally {
      setSaving(false);
    }
  };

  const updateInventoryItem = async (part: SparePartListing, patch: { priceInr?: number; stockQuantity?: number; isActive?: boolean }) => {
    setError(null);
    setNotice(null);
    try {
      await apiClient.updatePartnerSparePart(part.id, patch);
      setNotice(`${part.name} inventory updated.`);
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to update spare inventory.');
    }
  };

  const updateOrder = async (order: SparePartOrderRecord, status: 'CONFIRMED' | 'DECLINED' | 'FULFILLED') => {
    setError(null);
    setNotice(null);
    try {
      await apiClient.updatePartnerSpareOrder(order.id, status);
      setNotice(`Request ${order.code} marked ${status.toLowerCase()}.`);
      await load();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update stock-hold request.');
    }
  };

  return (
    <section className="space-y-5">
      <header>
        <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">Spare inventory & stock holds</h3>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Maintain your live stock and respond to rider requests. Reserved quantity is removed from available stock.
        </p>
      </header>

      {error && <p role="alert" className="rounded-lg bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-[var(--success)]/10 p-3 text-xs text-[var(--success)]">{notice}</p>}

      <form onSubmit={createInventoryItem} className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border)] p-3 sm:grid-cols-2 lg:grid-cols-4">
        <input required minLength={2} maxLength={120} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder="Part name" aria-label="Part name" className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]" />
        <input required minLength={2} maxLength={80} value={draft.brand} onChange={(event) => setDraft((current) => ({ ...current, brand: event.target.value }))} placeholder="Brand" aria-label="Part brand" className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]" />
        <input required minLength={2} maxLength={80} value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} placeholder="Category" aria-label="Part category" className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]" />
        <input value={draft.compatibleModels} onChange={(event) => setDraft((current) => ({ ...current, compatibleModels: event.target.value }))} placeholder="Compatible models (comma-separated)" aria-label="Compatible models" className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]" />
        <input required type="number" min={1} max={10000000} step={1} value={draft.priceInr} onChange={(event) => setDraft((current) => ({ ...current, priceInr: Number(event.target.value) }))} placeholder="Price (INR)" aria-label="Price in rupees" className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]" />
        <input required type="number" min={0} max={1000000} step={1} value={draft.stockQuantity} onChange={(event) => setDraft((current) => ({ ...current, stockQuantity: Number(event.target.value) }))} placeholder="Quantity" aria-label="Stock quantity" className="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]" />
        <button type="submit" disabled={saving} className="h-10 rounded-lg bg-[var(--primary)] px-3 text-xs font-bold text-white disabled:opacity-50 sm:col-span-2 lg:col-span-2">
          {saving ? 'Saving…' : 'Add spare to inventory'}
        </button>
      </form>

      <div className="space-y-2">
        <h4 className="text-sm font-bold text-[var(--text-primary)]">Inventory ({spares.length})</h4>
        {loading ? (
          <p className="text-xs text-[var(--text-secondary)]">Loading inventory…</p>
        ) : spares.length === 0 ? (
          <p className="rounded-xl border border-[var(--border)] p-4 text-xs text-[var(--text-secondary)]">No spare inventory has been added for this branch.</p>
        ) : spares.map((part) => (
          <InventoryItem key={part.id} part={part} onSave={updateInventoryItem} />
        ))}
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-bold text-[var(--text-primary)]">Rider stock-hold requests ({orders.length})</h4>
        {!loading && orders.length === 0 && (
          <p className="rounded-xl border border-[var(--border)] p-4 text-xs text-[var(--text-secondary)]">No rider requests yet.</p>
        )}
        {orders.map((order) => (
          <article key={order.id} className="space-y-3 rounded-xl border border-[var(--border)] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-[var(--text-primary)]">{order.code} · {order.riderName || 'Rider'}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {new Date(order.createdAt).toLocaleString()} · ₹{order.totalInr.toLocaleString('en-IN')}
                  {order.riderPhone ? ` · ${order.riderPhone}` : ''}
                </p>
              </div>
              <span className="rounded-full bg-[var(--surface-secondary)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-secondary)]">
                {order.status.replace(/_/g, ' ')}
              </span>
            </div>
            <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
              {order.items.map((item) => <li key={item.id || item.sparePartId}>{item.quantity} × {item.partName} — ₹{item.unitPriceInr.toLocaleString('en-IN')} each</li>)}
            </ul>
            <div className="flex flex-wrap gap-2">
              {order.status === 'HOLD_REQUESTED' && (
                <>
                  <button type="button" onClick={() => void updateOrder(order, 'CONFIRMED')} className="rounded-lg bg-[var(--success)] px-3 py-2 text-xs font-semibold text-white">Confirm request</button>
                  <button type="button" onClick={() => void updateOrder(order, 'DECLINED')} className="rounded-lg border border-[var(--danger)] px-3 py-2 text-xs font-semibold text-[var(--danger)]">Decline & release stock</button>
                </>
              )}
              {order.status === 'CONFIRMED' && (
                <button type="button" onClick={() => void updateOrder(order, 'FULFILLED')} className="rounded-lg bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-white">Mark picked up</button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

const InventoryItem: React.FC<{
  part: SparePartListing;
  onSave: (part: SparePartListing, patch: { priceInr?: number; stockQuantity?: number; isActive?: boolean }) => Promise<void>;
}> = ({ part, onSave }) => {
  const [priceInr, setPriceInr] = useState(part.price);
  const [stockQuantity, setStockQuantity] = useState(part.stockQuantity || 0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPriceInr(part.price);
    setStockQuantity(part.stockQuantity || 0);
  }, [part.price, part.stockQuantity]);

  const save = async () => {
    setSaving(true);
    await onSave(part, { priceInr, stockQuantity });
    setSaving(false);
  };

  const toggleActive = async () => {
    setSaving(true);
    await onSave(part, { isActive: part.isActive === false });
    setSaving(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] p-3">
      <div className="min-w-[150px] flex-1">
        <p className="font-semibold text-[var(--text-primary)]">{part.name}</p>
        <p className="text-[11px] text-[var(--text-secondary)]">{part.brand} · {part.category} · {part.isActive === false ? 'Inactive' : 'Active'}</p>
      </div>
      <label className="text-[10px] text-[var(--text-secondary)]">
        Price
        <input type="number" min={1} max={10000000} step={1} value={priceInr} onChange={(event) => setPriceInr(Number(event.target.value))} aria-label={`Price for ${part.name}`} className="mt-1 block h-9 w-24 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]" />
      </label>
      <label className="text-[10px] text-[var(--text-secondary)]">
        Stock
        <input type="number" min={0} max={1000000} step={1} value={stockQuantity} onChange={(event) => setStockQuantity(Number(event.target.value))} aria-label={`Stock quantity for ${part.name}`} className="mt-1 block h-9 w-24 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2 text-xs text-[var(--text-primary)]" />
      </label>
      <button type="button" disabled={saving} onClick={() => void save()} className="h-9 rounded-lg bg-[var(--primary)] px-3 text-xs font-semibold text-white disabled:opacity-50">Save</button>
      <button type="button" disabled={saving} onClick={() => void toggleActive()} className="h-9 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text-secondary)] disabled:opacity-50">
        {part.isActive === false ? 'Reactivate' : 'Deactivate'}
      </button>
    </div>
  );
};
