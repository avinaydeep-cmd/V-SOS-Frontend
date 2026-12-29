import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Heart,
  MapPin,
  Plus,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { BRAND_MODELS, HYDERABAD_AREAS } from '../../data/seedData';
import { MarketplaceVehicle } from '../../types/bikesos';
import { BottomSheet } from '../../components/mobile/BottomSheet';
import { PaginationBar, usePagination } from '../../components/common/DataTableControls';
import { SmartImage } from '../../components/common/SmartImage';
import { Motorcycle3D } from '../../components/three/Motorcycle3D';
import { formatOrgSerial } from '../../utils/serial';

export const RiderMarketplace: React.FC<{ initialTab?: 'buy' | 'spares' | 'sell' }> = ({
  initialTab = 'buy',
}) => {
  const {
    marketplaceVehicles,
    myMarketplaceListings,
    marketplaceEnquiries,
    demoMode,
    favoriteListingIds,
    toggleFavoriteListing,
    addMarketplaceVehicle,
    requestMarketplaceEnquiry,
    updateMarketplaceEnquiryStatus,
    sparesCatalog,
    sparesCart,
    spareHoldOrders,
    addToSparesCart,
    removeFromSparesCart,
    submitSparesCart,
    riderProfile,
  } = useAppState();

  const [subTab, setSubTab] = useState<'buy' | 'spares' | 'sell'>(initialTab);
  const [condFilter, setCondFilter] = useState<'All' | 'New' | 'Used'>('All');
  const [catFilter, setCatFilter] = useState<'All' | 'Motorcycle' | 'Scooter' | 'Electric'>('All');
  const [search, setSearch] = useState('');
  const [selectedBike, setSelectedBike] = useState<MarketplaceVehicle | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [enquiryToast, setEnquiryToast] = useState<string | null>(null);
  const [enquiryMessage, setEnquiryMessage] = useState('I am interested in a test ride or seller callback.');
  const [enquirySubmitting, setEnquirySubmitting] = useState(false);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);
  const [sellerEnquiryError, setSellerEnquiryError] = useState<string | null>(null);
  const [sellerEnquirySavingId, setSellerEnquirySavingId] = useState<string | null>(null);

  const [sparesSearch, setSparesSearch] = useState('');
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);
  const [cartSubmitting, setCartSubmitting] = useState(false);

  const [sellBrand, setSellBrand] = useState('Honda');
  const [sellModel, setSellModel] = useState('Activa 6G');
  const [sellYear, setSellYear] = useState(2023);
  const [sellReg, setSellReg] = useState('TS09 EX 4821');
  const [sellKm, setSellKm] = useState(11420);
  const [sellOwners, setSellOwners] = useState(1);
  const [sellPrice, setSellPrice] = useState(64000);
  const [sellArea, setSellArea] = useState(riderProfile.area);
  const [sellDesc, setSellDesc] = useState('Well maintained with full BIKE SOS service history.');
  const [sellSubmitted, setSellSubmitted] = useState(false);
  const [sellSubmitting, setSellSubmitting] = useState(false);
  const [sellError, setSellError] = useState<string | null>(null);
  const [sellImageFiles, setSellImageFiles] = useState<File[]>([]);

  const approvedListings = useMemo(() => {
    return marketplaceVehicles.filter((m) => {
      if (m.status !== 'approved') return false;
      if (condFilter !== 'All' && m.condition !== condFilter) return false;
      if (catFilter !== 'All' && m.category !== catFilter) return false;
      if (
        search.trim() &&
        !`${m.brand} ${m.model} ${m.area}`.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [marketplaceVehicles, condFilter, catFilter, search]);

  const myListings = myMarketplaceListings;

  const filteredSpares = useMemo(
    () =>
      sparesCatalog.filter(
        (s) =>
          !sparesSearch.trim() ||
          `${s.name} ${s.brand} ${s.compatibleModels.join(' ')}`.toLowerCase().includes(sparesSearch.toLowerCase())
      ),
    [sparesCatalog, sparesSearch]
  );

  const listingsPager = usePagination(approvedListings, 6, [condFilter, catFilter, search]);
  const sparesPager = usePagination(filteredSpares, 8, [sparesSearch]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id]
    );
  };

  const handleSellSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const catMeta = BRAND_MODELS[sellBrand]?.find((m) => m.name === sellModel)?.category;
    const categoryLabel =
      catMeta === 'ev' ? 'Electric' : catMeta === 'scooter' ? 'Scooter' : 'Motorcycle';
    setSellSubmitting(true);
    setSellError(null);
    setSellSubmitted(false);
    try {
      await addMarketplaceVehicle({
        condition: 'Used',
        category: categoryLabel,
        brand: sellBrand,
        model: sellModel,
        year: sellYear,
        kilometres: sellKm,
        owners: sellOwners,
        price: sellPrice,
        area: sellArea,
        sellerName: riderProfile.name,
        sellerType: 'Individual Rider',
        verified: true,
        regNumberMasked: `${sellReg.slice(0, 6)}****`,
        description: sellDesc,
        imageFiles: sellImageFiles,
      });
      setSellSubmitted(true);
      setSellImageFiles([]);
    } catch (err) {
      setSellError(err instanceof Error ? err.message : 'Failed to submit listing');
    } finally {
      setSellSubmitting(false);
    }
  };

  const handleSellerEnquiryStatus = async (
    enquiryId: string,
    status: 'CONTACTED' | 'CLOSED'
  ) => {
    setSellerEnquirySavingId(enquiryId);
    setSellerEnquiryError(null);
    try {
      await updateMarketplaceEnquiryStatus(enquiryId, status);
    } catch (error) {
      setSellerEnquiryError(
        error instanceof Error ? error.message : 'Unable to update callback request.'
      );
    } finally {
      setSellerEnquirySavingId(null);
    }
  };

  const cartItems = sparesCart
    .map((c) => ({ ...c, item: sparesCatalog.find((s) => s.id === c.partId) }))
    .filter((c) => c.qty > 0);
  const cartTotal = cartItems.reduce((sum, c) => sum + (c.item?.price || 0) * c.qty, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1 w-full sm:w-auto">
          {[
            { id: 'buy', label: 'Buy Bikes' },
            { id: 'spares', label: `Spares (${sparesCart.reduce((a, b) => a + b.qty, 0)})` },
            { id: 'sell', label: 'Sell / Trade' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`flex-1 sm:flex-initial rounded-xl px-4 py-2 text-xs font-semibold min-h-[40px] transition-colors whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-[var(--text-secondary)]">
          Hyderabad Verified Marketplace
        </span>
      </div>

      {/* BUY TAB */}
      {subTab === 'buy' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search brand, model, area..."
                className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-10 pr-3 text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'New', 'Used'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCondFilter(c)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[38px] ${
                    condFilter === c
                      ? 'bg-[var(--primary)] text-white'
                      : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border)]'
                  }`}
                >
                  {c}
                </button>
              ))}
              {(['All', 'Motorcycle', 'Scooter', 'Electric'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold min-h-[38px] ${
                    catFilter === cat
                      ? 'bg-[var(--success)] text-white'
                      : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {compareIds.length === 2 && (
            <div className="rounded-2xl border border-[var(--warning)]/45 bg-[var(--surface)] p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Side-by-Side Comparison
                </span>
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="text-xs font-semibold text-[var(--primary)]"
                >
                  Clear
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {compareIds.map((id) => {
                  const v = marketplaceVehicles.find((x) => x.id === id);
                  if (!v) return null;
                  return (
                    <div
                      key={id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 space-y-1"
                    >
                      <div className="font-bold text-[var(--text-primary)]">
                        {v.brand} {v.model}
                      </div>
                      <div className="font-mono-num text-[var(--success)] font-bold">
                        ₹{v.price.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[var(--text-secondary)]">
                        {v.condition} · {v.year} · {v.kilometres.toLocaleString('en-IN')} km
                      </div>
                      <div className="text-[var(--text-secondary)]">
                        {v.area} · {v.sellerType}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            {listingsPager.pagedItems.map((bike, idx) => {
              const isFav = favoriteListingIds.includes(bike.id);
              const isCompared = compareIds.includes(bike.id);
              return (
                <div
                  key={bike.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-hidden flex flex-col justify-between"
                >
                  <div className="relative aspect-[4/3] bg-[var(--surface-secondary)]">
                    <SmartImage src={bike.imageUrl} alt={`${bike.brand} ${bike.model}`} />
                    <button
                      type="button"
                      onClick={() => toggleFavoriteListing(bike.id)}
                      aria-label="Save favourite"
                      className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface)]/90 border border-[var(--border)] shadow-sm"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          isFav ? 'fill-[#D92732] text-[#D92732]' : 'text-[var(--text-secondary)]'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="p-4 space-y-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                        <span className="font-mono-num font-bold text-[var(--primary)]">
                          {formatOrgSerial('MKT', (listingsPager.page - 1) * listingsPager.pageSize + idx + 1)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {bike.condition} {bike.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{bike.area}</span>
                        {bike.verified && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[var(--success)]">Verified</span>
                          </>
                        )}
                      </div>
                      <div className="flex items-baseline justify-between gap-2 mt-1">
                        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                          {bike.brand} {bike.model}
                        </h3>
                        <span className="font-mono-num text-base font-bold text-[var(--text-primary)]">
                          ₹{bike.price.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">
                        {bike.year} · {bike.kilometres.toLocaleString('en-IN')} km · {bike.sellerName}
                      </p>
                    </div>

                    <div className="flex gap-2 pt-2 border-t border-[var(--border)]">
                      <button
                        type="button"
                        onClick={() => {
                          setEnquiryToast(null);
                          setSelectedBike(bike);
                        }}
                        className="flex-1 rounded-xl bg-[var(--primary)] py-2.5 text-xs font-semibold text-white min-h-[42px]"
                      >
                        View &amp; Contact Seller
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCompare(bike.id)}
                        className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold min-h-[42px] ${
                          isCompared
                            ? 'border-[var(--warning)] bg-[var(--warning)]/12 text-[var(--warning)]'
                            : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {isCompared ? 'Compared' : 'Compare'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <PaginationBar
            compact
            page={listingsPager.page}
            pageSize={listingsPager.pageSize}
            totalItems={listingsPager.totalItems}
            onPageChange={listingsPager.setPage}
            onPageSizeChange={listingsPager.setPageSize}
          />
        </div>
      )}

      {/* SPARES TAB */}
      {subTab === 'spares' && (
        <div className="grid grid-cols-1 gap-4">
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={sparesSearch}
                onChange={(e) => setSparesSearch(e.target.value)}
                placeholder="Search brake pads, chain kit, spark plug, or model..."
                className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-10 pr-3 text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4">
              {filteredSpares.length === 0 && (
                <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 text-xs text-[var(--text-secondary)]">
                  No matching spare parts are currently available from partner shops.
                </p>
              )}
              {sparesPager.pagedItems.map((part) => (
                <div
                  key={part.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm overflow-hidden flex flex-col justify-between"
                >
                  <div className="aspect-[4/3] bg-[var(--surface-secondary)]">
                    <SmartImage src={part.imageUrl} alt={part.name} />
                  </div>
                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span>
                        {part.brand} · {part.category}
                      </span>
                      <span className={`font-semibold ${part.stockQuantity !== undefined && part.stockQuantity <= 3 ? 'text-[var(--warning)]' : 'text-[var(--success)]'}`}>
                        {part.stockStatus.replace(/_/g, ' ')}
                        {part.stockQuantity !== undefined ? ` · ${part.stockQuantity} left` : ''}
                      </span>
                    </div>
                    <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                      {part.name}
                    </h4>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Fits: {part.compatibleModels.join(', ')}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      <MapPin className="inline w-3 h-3 mr-1" />
                      {part.shopName} ({part.area}
                      {part.distanceKm !== undefined ? ` · ${part.distanceKm} km` : ''})
                    </p>
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                      <span className="font-mono-num text-base font-bold text-[var(--text-primary)]">
                        ₹{part.price.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        disabled={part.stockQuantity !== undefined && (sparesCart.find((item) => item.partId === part.id)?.qty || 0) >= part.stockQuantity}
                        onClick={() => {
                          setCartNotice(null);
                          setCartError(null);
                          addToSparesCart(part.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-white min-h-[40px] disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add to Bag</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <PaginationBar
              compact
              page={sparesPager.page}
              pageSize={sparesPager.pageSize}
              totalItems={sparesPager.totalItems}
              onPageChange={sparesPager.setPage}
              onPageSizeChange={sparesPager.setPageSize}
            />
          </div>

          <div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[var(--primary)]" /> Spares Enquiry Bag
                </span>
                <span className="text-[11px] text-[var(--text-secondary)]">Stock Hold</span>
              </div>

              {cartItems.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                  Add genuine spares to reserve stock with nearby Hyderabad shops.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    {cartItems.map((ci) => (
                      <div
                        key={ci.partId}
                        className="flex items-center justify-between text-xs border-b border-[var(--border)] pb-2"
                      >
                        <div>
                          <div className={`font-semibold ${ci.item ? 'text-[var(--text-primary)]' : 'text-[var(--danger)]'}`}>
                            {ci.item?.name || 'Unavailable spare'}
                          </div>
                          <div className="text-[var(--text-secondary)] font-mono-num">
                            {ci.item ? `Qty ${ci.qty} × ₹${ci.item.price}` : 'No longer available. Remove it to continue.'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromSparesCart(ci.partId)}
                          className="h-9 w-9 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--danger)]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-sm font-bold pt-1">
                    <span>Estimated Total</span>
                    <span className="font-mono-num">₹{cartTotal.toLocaleString('en-IN')}</span>
                  </div>
                  {sparesCart.some((item) => !sparesCatalog.some((part) => part.id === item.partId)) && (
                    <p className="text-[11px] text-[var(--warning)]">
                      Some cart items are no longer available. Remove them before submitting.
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    This reserves available stock pending shop confirmation. Pay on pickup; no online payment is taken.
                  </p>
                  <button
                    type="button"
                    disabled={cartSubmitting || cartItems.length === 0 || cartItems.length !== sparesCart.length}
                    onClick={async () => {
                      setCartSubmitting(true);
                      setCartError(null);
                      setCartNotice(null);
                      try {
                        const codes = await submitSparesCart();
                        setCartNotice(`Stock hold submitted: ${codes.join(', ')}. The shop must confirm it.`);
                      } catch (error) {
                        setCartError(error instanceof Error ? error.message : 'Stock hold request failed.');
                      } finally {
                        setCartSubmitting(false);
                      }
                    }}
                    className="w-full h-11 rounded-xl bg-[var(--success)] text-xs font-bold text-white disabled:opacity-50"
                  >
                    {cartSubmitting ? 'Submitting request…' : 'Request stock hold'}
                  </button>
                </>
              )}

              {cartNotice && (
                <div className="rounded-xl bg-[var(--success)]/12 border border-[var(--success)]/35 p-3 text-xs font-medium text-[var(--success)]">
                  {cartNotice}
                </div>
              )}
              {cartError && <p role="alert" className="text-xs text-[var(--danger)]">{cartError}</p>}

              {spareHoldOrders.length > 0 && (
                <div className="space-y-2 border-t border-[var(--border)] pt-3">
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">Your recent stock holds</h4>
                  {spareHoldOrders.slice(0, 5).map((order) => (
                    <div key={order.id} className="rounded-lg bg-[var(--surface-secondary)] p-2 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">{order.code}</span>
                        <span className="text-[var(--text-secondary)]">{order.status.replace(/_/g, ' ')}</span>
                      </div>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        {order.outletName || 'Partner shop'} · ₹{order.totalInr.toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SELL TAB */}
      {subTab === 'sell' && (
        <div className="grid grid-cols-1 gap-4">
          <form
            onSubmit={handleSellSubmit}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4"
          >
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                List Your Two-Wheeler for Sale or Exchange
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Listings go to BIKE SOS Super Admin verification before publishing live.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Brand</label>
                <select
                  value={sellBrand}
                  onChange={(e) => {
                    setSellBrand(e.target.value);
                    setSellModel(BRAND_MODELS[e.target.value][0].name);
                  }}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                >
                  {Object.keys(BRAND_MODELS).map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Model</label>
                <select
                  value={sellModel}
                  onChange={(e) => setSellModel(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                >
                  {(BRAND_MODELS[sellBrand] || []).map((m) => (
                    <option key={m.name} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Year</label>
                <input
                  type="number"
                  value={sellYear}
                  onChange={(e) => setSellYear(Number(e.target.value))}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Registration</label>
                <input
                  type="text"
                  value={sellReg}
                  onChange={(e) => setSellReg(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Kilometres</label>
                <input
                  type="number"
                  value={sellKm}
                  onChange={(e) => setSellKm(Number(e.target.value))}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Expected Price (₹)</label>
                <input
                  type="number"
                  value={sellPrice}
                  onChange={(e) => setSellPrice(Number(e.target.value))}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Ownership</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={sellOwners}
                  onChange={(e) => setSellOwners(Number(e.target.value))}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)] font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Locality</label>
                <select
                  value={sellArea}
                  onChange={(e) => setSellArea(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                >
                  {HYDERABAD_AREAS.map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <textarea
              rows={2}
              value={sellDesc}
              onChange={(e) => setSellDesc(e.target.value)}
              aria-label="Listing description"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5 text-xs text-[var(--text-primary)]"
            />

            <label className="block space-y-1 text-xs text-[var(--text-secondary)]">
              Listing photos (up to 5; JPEG, PNG, or WebP; maximum 5 MB each)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(event) => {
                  const files = Array.from(event.target.files || []);
                  if (files.length > 5) {
                    setSellError('Select no more than 5 listing photos.');
                    event.target.value = '';
                    return;
                  }
                  const invalidFile = files.find(
                    (file) =>
                      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
                      file.size === 0 ||
                      file.size > 5 * 1024 * 1024
                  );
                  if (invalidFile) {
                    setSellError(`${invalidFile.name} must be a JPEG, PNG, or WebP file no larger than 5 MB.`);
                    event.target.value = '';
                    return;
                  }
                  setSellError(null);
                  setSellImageFiles(files);
                }}
                className="block w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-2 text-[var(--text-primary)]"
              />
              {sellImageFiles.length > 0 && (
                <span className="block text-[11px]">{sellImageFiles.map((file) => file.name).join(', ')}</span>
              )}
            </label>

            <button
              type="submit"
              disabled={sellSubmitting}
              className="w-full h-12 rounded-xl bg-[var(--primary)] text-xs font-bold text-white disabled:opacity-50"
            >
              {sellSubmitting ? 'Uploading & submitting…' : 'Submit Listing for Admin Review'}
            </button>

            {sellError && (
              <div role="alert" className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
                {sellError}
              </div>
            )}

            {sellSubmitted && (
              <div className="rounded-xl bg-[var(--success)]/12 border border-[var(--success)]/35 p-3 text-xs font-medium text-[var(--success)] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Submitted! Your listing is pending Super Admin review.</span>
              </div>
            )}
          </form>

          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
              <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Your Submitted Listings ({myListings.length})
              </h4>
              {myListings.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No listings submitted yet.</p>
              ) : (
                myListings.map((ml) => (
                  <div
                    key={ml.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-xs"
                  >
                    <div className="flex justify-between font-bold text-[var(--text-primary)]">
                      <span>
                        {ml.brand} {ml.model} ({ml.year})
                      </span>
                      <span className="font-mono-num">₹{ml.price.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="mt-1 flex justify-between text-[var(--text-secondary)]">
                      <span>{ml.area}</span>
                      <span
                        className={`font-semibold ${
                          ml.status === 'approved' ? 'text-[var(--success)]' : 'text-[var(--warning)]'
                        }`}
                      >
                        {ml.status.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                    {ml.moderationNote && (
                      <p className="mt-2 border-t border-[var(--border)] pt-2 text-[var(--danger)]">
                        Moderator note: {ml.moderationNote}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            {marketplaceEnquiries.length > 0 && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
                <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Buyer callback requests ({marketplaceEnquiries.length})
                </h4>
                {sellerEnquiryError && (
                  <p role="alert" className="text-xs text-[var(--danger)]">{sellerEnquiryError}</p>
                )}
                {marketplaceEnquiries.map((enquiry) => (
                  <div key={enquiry.id} className="rounded-xl border border-[var(--border)] p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-[var(--text-primary)]">{enquiry.riderName} · {enquiry.listingLabel}</p>
                        <p className="text-[var(--text-secondary)]">{enquiry.riderPhone}</p>
                      </div>
                      <span className="text-[10px] font-bold text-[var(--text-secondary)]">{enquiry.status}</span>
                    </div>
                    <p className="mt-2 text-[var(--text-secondary)]">{enquiry.message}</p>
                    {enquiry.status !== 'CLOSED' && (
                      <div className="mt-2 flex gap-2">
                        {enquiry.status === 'NEW' && (
                          <button
                            type="button"
                            disabled={sellerEnquirySavingId === enquiry.id}
                            onClick={() => void handleSellerEnquiryStatus(enquiry.id, 'CONTACTED')}
                            className="rounded-lg bg-[var(--primary)] px-3 py-2 font-semibold text-white disabled:opacity-50"
                          >
                            Mark contacted
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={sellerEnquirySavingId === enquiry.id}
                          onClick={() => void handleSellerEnquiryStatus(enquiry.id, 'CLOSED')}
                          className="rounded-lg border border-[var(--border)] px-3 py-2 font-semibold text-[var(--text-secondary)] disabled:opacity-50"
                        >
                          Close request
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <p className="rounded-xl border border-[var(--border)] p-3 text-xs text-[var(--text-secondary)]">
              Exchange dealer offers are not available in the live marketplace yet.
            </p>
          </div>
        </div>
      )}

      {/* Vehicle Detail & 3D Showcase Bottom Sheet */}
      <BottomSheet
        open={Boolean(selectedBike)}
        onClose={() => setSelectedBike(null)}
        title={selectedBike ? `${selectedBike.brand} ${selectedBike.model}` : undefined}
        subtitle={
          selectedBike
            ? `${selectedBike.condition} · ${selectedBike.year} · ${selectedBike.area}`
            : undefined
        }
      >
        {selectedBike && (
          <div className="space-y-4">
            <Motorcycle3D
              category={selectedBike.category === 'Scooter' || selectedBike.category === 'Electric' ? 'scooter' : 'sport'}
              accentColor="#D92732"
              className="w-full h-48"
              fallbackImage={selectedBike.imageUrl}
            />
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-[var(--text-secondary)]">
                {selectedBike.condition} · {selectedBike.year} · {selectedBike.kilometres.toLocaleString('en-IN')} km
              </span>
              <span className="font-mono-num text-xl font-bold text-[var(--text-primary)]">
                ₹{selectedBike.price.toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {selectedBike.description}
            </p>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-xs">
              Seller: <strong className="text-[var(--text-primary)]">{selectedBike.sellerName}</strong> ({selectedBike.sellerType}) · {selectedBike.area}
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!selectedBike) return;
                setEnquirySubmitting(true);
                setEnquiryError(null);
                setEnquiryToast(null);
                try {
                  if (demoMode) {
                    setEnquiryToast('Demo mode: no callback request was sent to a seller.');
                  } else {
                    await requestMarketplaceEnquiry(selectedBike.id, enquiryMessage);
                    setEnquiryToast(`Callback request sent to ${selectedBike.sellerName}.`);
                  }
                } catch (error) {
                  setEnquiryError(error instanceof Error ? error.message : 'Unable to send callback request.');
                } finally {
                  setEnquirySubmitting(false);
                }
              }}
              disabled={enquirySubmitting || !enquiryMessage.trim()}
              className="w-full h-12 rounded-xl bg-[var(--primary)] text-xs font-bold text-white disabled:opacity-50"
            >
              {enquirySubmitting ? 'Sending request…' : 'Request test ride / callback'}
            </button>
            <label className="block space-y-1 text-[11px] text-[var(--text-secondary)]">
              Message for seller
              <textarea
                rows={3}
                maxLength={400}
                value={enquiryMessage}
                onChange={(event) => setEnquiryMessage(event.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2 text-xs text-[var(--text-primary)]"
              />
            </label>
            {enquiryToast && (
              <div className="rounded-xl bg-[var(--success)]/12 border border-[var(--success)]/35 p-3 text-xs font-medium text-[var(--success)]">
                {enquiryToast}
              </div>
            )}
            {enquiryError && <p role="alert" className="text-xs text-[var(--danger)]">{enquiryError}</p>}
          </div>
        )}
      </BottomSheet>
    </div>
  );
};
