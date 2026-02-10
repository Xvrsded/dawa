"use client";

import { useRef, useState, useEffect } from "react";
import TabNavigation from "./TabNavigation";

interface PackagePageProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export default function PackagePage({ activeTab, onTabChange }: PackagePageProps) {
  const [goToPage, setGoToPage] = useState("1");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    image: "",
    promo_start_date: "",
    promo_end_date: "",
  });
  const [pickedFileName, setPickedFileName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [discountType, setDiscountType] = useState<'percent' | 'amount'>('percent');
  const [discountValue, setDiscountValue] = useState<string>("");

  // Products state (sourced from menu table via /api/products)
  type Product = { id: string; product_name: string; category_name?: string | null; selling_price?: number | null };
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [productQtys, setProductQtys] = useState<Record<string, number | string>>({});
  const [blockedMenuIds, setBlockedMenuIds] = useState<string[]>([]);

  // Promos listing state (for table)
  type MenuPromo = { id: string; name: string; description?: string | null; image?: string | null; promo_start_date?: string | null; promo_end_date?: string | null; is_active?: boolean | null };
  const [promos, setPromos] = useState<MenuPromo[]>([]);
  const [promosLoading, setPromosLoading] = useState(false);
  const [editingPromo, setEditingPromo] = useState<MenuPromo | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; name?: string } | null>(null);

  const fmtDate = (d?: string | null) => {
    if (!d) return '-';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // Normalize any date-like string to yyyy-MM-dd for input[type=date]
  const toDateInput = (d?: string | null) => {
    if (!d) return '';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return '';
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const todayInput = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  // Load products when modal opens
  useEffect(() => {
    if (!isModalOpen) return;
    let cancelled = false;
    (async () => {
      try {
        setProductsLoading(true);
        const res = await fetch('/api/products');
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json?.success && Array.isArray(json.data)) {
          setProducts(json.data as Product[]);
        }
      } catch {}
      finally {
        if (!cancelled) setProductsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isModalOpen]);

  // Load blocked menu ids (menu yang sudah dipakai di promo aktif dan tidak boleh dipilih lagi)
  useEffect(() => {
    if (!isModalOpen) return;
    let cancelled = false;
    (async () => {
      try {
        const params = new URLSearchParams();
        if (editingPromo?.id) params.set('exclude_promo_id', editingPromo.id);
        const res = await fetch(`/api/menu-promo-usage?${params.toString()}`);
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json?.success && Array.isArray(json.data)) {
          setBlockedMenuIds(json.data as string[]);
        }
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [isModalOpen, editingPromo?.id]);

  // Load promos for table (initial and after modal closes/opens)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setPromosLoading(true);
        const res = await fetch('/api/menu-promo');
        const json = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && json?.success && Array.isArray(json.data)) {
          setPromos(json.data as MenuPromo[]);
        }
      } catch {}
      finally {
        if (!cancelled) setPromosLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isModalOpen]);

  // Auto deactivate promos whose end date has passed (after the end of the day)
  useEffect(() => {
    (async () => {
      const now = new Date();
      const toDeactivate = (promos || []).filter(p => {
        if (!p?.is_active) return false;
        if (!p?.promo_end_date) return false;
        const end = new Date(p.promo_end_date);
        if (isNaN(end.getTime())) return false;
        const endNext = new Date(end);
        endNext.setDate(endNext.getDate() + 1); // after end-of-day
        return now >= endNext;
      });
      for (const p of toDeactivate) {
        try {
          await fetch('/api/menu-promo', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: p.id, is_active: false })
          });
          setPromos(prev => prev.map(x => x.id === p.id ? { ...x, is_active: false } : x));
        } catch {}
      }
    })();
  }, [promos]);

  const handleImagePick = async (file: File | null) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      try {
        const res = await fetch('/api/upload-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, filename: file.name || 'promo-image' }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success || !json?.path) {
          alert(json?.error || 'Gagal mengupload gambar');
          return;
        }
        setForm((f) => ({ ...f, image: String(json.path) }));
        setPickedFileName(file.name || '');
      } catch (err) {
        console.error('Upload image error', err);
        alert('Gagal mengupload gambar');
      }
    };
    reader.readAsDataURL(file);
  };

  const openCreateModal = () => {
    setEditingPromo(null);
    setForm({ name: "", description: "", image: "", promo_start_date: "", promo_end_date: "" });
    setPickedFileName("");
    setSelectedProductIds([]);
    setProductQtys({});
    setProductSearch("");
    setDiscountType('amount');
    setDiscountValue("");
    setIsModalOpen(true);
  };

  const handleToggleActive = async (
    id: string,
    currentActive: boolean | null | undefined
  ) => {
    try {
      // Prevent re-activating if the promo has already expired by end date
      const targetActive = !Boolean(currentActive);
      if (targetActive) {
        const promo = promos.find(pp => pp.id === id);
        if (promo?.promo_end_date) {
          const end = new Date(promo.promo_end_date);
          if (!isNaN(end.getTime())) {
            const endNext = new Date(end);
            endNext.setDate(endNext.getDate() + 1);
            if (new Date() >= endNext) {
              alert('Periode promo sudah berakhir. Ubah tanggal periode terlebih dahulu sebelum mengaktifkan kembali.');
              return;
            }
          }
        }
      }
      setTogglingId(id);
      const res = await fetch('/api/menu-promo', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_active: !Boolean(currentActive) })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        alert(json?.error || 'Gagal memperbarui status promo');
        return;
      }
      setPromos(prev => prev.map(p => p.id === id ? { ...p, is_active: !Boolean(currentActive) } : p));
    } finally {
      setTogglingId(null);
    }
  };


  const openPicker = () => fileInputRef.current?.click();
  const onDrop: React.DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleImagePick(file);
  };
  const onDragOver: React.DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  };
  const onDragLeave: React.DragEventHandler<HTMLDivElement> = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      // Validate dates: cannot select past dates; end must be >= start
      const today = todayInput();
      const start = form.promo_start_date || '';
      const end = form.promo_end_date || '';
      if (start && start < today) {
        alert('Tanggal mulai tidak boleh di tanggal yang sudah lewat.');
        return;
      }
      if (end && end < today) {
        alert('Tanggal selesai tidak boleh di tanggal yang sudah lewat.');
        return;
      }
      if (start && end && end < start) {
        alert('Tanggal selesai harus sama atau setelah tanggal mulai.');
        return;
      }
      // Simpan path gambar (hasil upload ke /api/upload-image) ke kolom image
      const imageToSave: string | null = form.image ? String(form.image) : null;
      const isEditing = !!editingPromo?.id;
      const res = await fetch('/api/menu-promo', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isEditing
            ? {
                id: editingPromo!.id,
                name: form.name,
                description: form.description || null,
                image: imageToSave,
                promo_start_date: form.promo_start_date || null,
                promo_end_date: form.promo_end_date || null,
              }
            : {
                name: form.name,
                description: form.description || null,
                image: imageToSave ?? null,
                promo_start_date: form.promo_start_date || null,
                promo_end_date: form.promo_end_date || null,
                default_discount_type: discountType,
                default_discount_value:
                  discountValue
                    ? discountType === 'percent'
                      ? Math.min(100, Math.max(0, Number(discountValue)))
                      : Number(discountValue)
                    : null,
              }
        ),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        alert(json?.error || (isEditing ? 'Gagal mengubah promo' : 'Gagal membuat promo'));
        return;
      }
      // Replace all items for this promo in one shot to avoid duplicates on edit
      const promoId = (json?.data?.id as string | undefined) || editingPromo?.id;
      if (promoId) {
        try {
          const percent = Math.min(100, Math.max(0, Number(discountValue || 0)));
          const items = (selectedProductIds || []).map((pid) => {
            const prod = products.find(pp => pp.id === pid);
            const base = Number(prod?.selling_price ?? 0);
            const amount = discountType === 'amount'
              ? Math.max(0, Number(discountValue || 0))
              : Math.round((percent / 100) * base);
            const note = JSON.stringify({
              discount_type: discountType,
              discount_value: discountType === 'amount' ? Math.max(0, Number(discountValue || 0)) : percent,
            });
            const qty = Math.max(1, Number(productQtys[pid] ?? 1));
            return { menu_id: pid, qty, promo_price: amount, note };
          });
          await fetch('/api/menu-promo-item', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ menu_promo_id: promoId, items })
          });

          // Simpan usage menu-promo per menu ke tabel menu_promo_menu_usage
          const menuIds = (selectedProductIds || []);
          const promo_start_date = form.promo_start_date || null;
          const promo_end_date = form.promo_end_date || null;
          if (menuIds.length > 0 && promo_start_date && promo_end_date) {
            try {
              await fetch('/api/menu-promo-usage', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  menu_promo_id: promoId,
                  promo_start_date,
                  promo_end_date,
                  menu_ids: menuIds,
                }),
              });
            } catch {}
          }
        } catch {}
      }
      setIsModalOpen(false);
      setEditingPromo(null);
      setForm({ name: "", description: "", image: "", promo_start_date: "", promo_end_date: "" });
      setDiscountType('percent');
      setDiscountValue("");
      setSelectedProductIds([]);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async (p: MenuPromo) => {
    setEditingPromo(p);
    setForm({
      name: p.name || "",
      description: p.description || "",
      image: p.image || "",
      promo_start_date: toDateInput(p.promo_start_date),
      promo_end_date: toDateInput(p.promo_end_date),
    });
    setIsModalOpen(true);

    try {
      const res = await fetch(`/api/menu-promo-item?menu_promo_id=${encodeURIComponent(p.id)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false || !Array.isArray(json?.data)) return;

      const items: Array<{ menu_id?: string | null; promo_price?: number | null; note?: string | null; qty?: number | null; }>
        = json.data || [];

      // Preselect products
      const ids = items.map(it => it.menu_id).filter(Boolean) as string[];
      if (ids.length) setSelectedProductIds(ids);
      // restore qty per product
      const map: Record<string, number | string> = {};
      for (const it of items) {
        if (it?.menu_id) map[String(it.menu_id)] = String(Math.max(1, Number(it?.qty ?? 1)));
      }
      if (Object.keys(map).length) setProductQtys(map);

      // Ensure products list loaded if we need price for conversion
      let prodList = products;
      if ((!prodList || prodList.length === 0) && ids.length) {
        const pres = await fetch('/api/products');
        const pjson = await pres.json().catch(() => ({}));
        const rows = Array.isArray(pjson) ? pjson : (pjson?.data || []);
        if (Array.isArray(rows) && rows.length) {
          setProducts(rows as any);
          prodList = rows as any;
        }
      }

      // Restore discount setting from note JSON if present; fallback to amount from promo_price
      const first = items[0];
      let restoredType: 'percent' | 'amount' = 'amount';
      let restoredValue = 0;
      if (first && typeof first.note === 'string') {
        try {
          const meta = JSON.parse(first.note || '{}');
          if (meta && (meta.discount_type === 'percent' || meta.discount_type === 'amount')) {
            restoredType = meta.discount_type;
            const raw = Number(meta.discount_value);
            if (Number.isFinite(raw)) restoredValue = raw;
          }
        } catch {}
      }
      if (restoredType === 'percent') {
        setDiscountType('percent');
        setDiscountValue(String(Math.min(100, Math.max(0, restoredValue))));
      } else {
        // fallback to promo_price (rupiah)
        const amount = (first && typeof first.promo_price === 'number' && isFinite(first.promo_price)) ? Number(first.promo_price) : restoredValue;
        setDiscountType('amount');
        setDiscountValue(String(Math.max(0, amount)));
      }
    } catch {}
  };

  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id);
      const res = await fetch('/api/menu-promo', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        alert(json?.error || 'Gagal menghapus promo');
        return;
      }
      setPromos((prev) => prev.filter((x) => x.id !== id));
    } finally {
      setDeletingId(null);
      setConfirmDelete(null);
    }
  };
  return (
    <div>
      <TabNavigation activeTab={activeTab} onTabChange={onTabChange} />

      <div className="bg-white rounded-lg border border-[#e6eef7]">
      {/* Header */}
      <div className="p-6 border-b border-[#e6eef7]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-semibold text-[#1d2430]">Daftar Promo Produk</h1>
            <p className="text-[#7a8190] mt-1">{promos.length} Promo Produk</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={openCreateModal} className="flex items-center gap-2 bg-[#1283e3] text-white px-4 py-2 rounded-lg hover:bg-[#0f6bb8] transition-colors">
              <span>+</span>
              <span>Tambah Promo</span>
            </button>
          </div>
        </div>
        
        {/* Controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <select className="px-3 py-2 border border-[#e6eef7] rounded-lg text-sm">
              <option>10 Baris</option>
              <option>25 Baris</option>
              <option>50 Baris</option>
              <option>100 Baris</option>
            </select>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="relative">
              <input
                type="text"
                placeholder="Cari"
                className="pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1d2430] inline-flex">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.1-4.4a7.25 7.25 0 11-14.5 0 7.25 7.25 0 0114.5 0z" />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl w-full max-w-sm p-6">
            <div className="flex items-start gap-3">
              <div className="shrink-0 h-10 w-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center">!</div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold mb-1">Hapus Promo?</h3>
                <p className="text-sm text-[#4b5563]">Anda akan menghapus promo <span className="font-medium">{confirmDelete.name || 'ini'}</span>. Tindakan ini tidak dapat dibatalkan.</p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button className="px-4 py-2 rounded border" onClick={() => setConfirmDelete(null)}>Batal</button>
              <button
                className="px-4 py-2 rounded bg-red-600 text-white disabled:opacity-60"
                onClick={() => handleDelete(confirmDelete.id)}
                disabled={deletingId === confirmDelete.id}
              >
                {deletingId === confirmDelete.id ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl w-full max-w-lg p-6 max-h-[85vh] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{editingPromo ? 'Edit Promo' : 'Buat Promo'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-[#7a8190]">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm mb-1">Nama Promo</label>
                <input value={form.name} onChange={(e)=>setForm({...form, name:e.target.value})} className="w-full border rounded px-3 py-2" required />
              </div>
              <div>
                <label className="block text-sm mb-1">Deskripsi</label>
                <textarea
                  value={form.description}
                  onChange={(e)=>setForm({...form, description:e.target.value})}
                  className="w-full border rounded px-3 py-2 min-h-[80px]"
                  placeholder="Deskripsi paket promo"
                />
              </div>
              
              <div>
                <label className="block text-sm mb-1">Gambar Produk</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e)=>handleImagePick(e.target.files?.[0] ?? null)}
                />
                <div
                  onClick={openPicker}
                  onDrop={onDrop}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  className={`border-2 ${dragOver ? 'border-[#1283e3] bg-[#e9f6ff]' : 'border-dashed border-[#d9e4f2]'} rounded-xl p-6 text-center cursor-pointer`}
                >
                  {!form.image ? (
                    <>
                      <div className="text-3xl mb-2">📷</div>
                      <div className="text-sm text-[#7a8190] mb-3">Drag & drop gambar atau klik untuk upload</div>
                      <button type="button" className="bg-[#1283e3] text-white px-4 py-2 rounded-md">Pilih Gambar</button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <img src={form.image} alt="preview" className="h-32 rounded-md border" />
                      <div className="flex gap-2">
                        <button type="button" onClick={openPicker} className="px-3 py-2 rounded border">Ganti</button>
                        <button type="button" onClick={()=>setForm({...form, image: ""})} className="px-3 py-2 rounded border">Hapus</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              {/* Products multiselect */}
              <div>
                <label className="block text-sm mb-1">Produk yang Ditargetkan</label>
                <div className="space-y-2 border rounded p-2">
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e)=>setProductSearch(e.target.value)}
                    placeholder="Cari produk..."
                    className="w-full border rounded px-3 py-2 text-sm"
                  />
                  <div className="max-h-40 overflow-y-auto border rounded">
                    {productsLoading ? (
                      <div className="p-3 text-sm text-[#7a8190]">Memuat produk...</div>
                    ) : (
                      products
                        .filter(p => {
                          const q = productSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            p.product_name?.toLowerCase().includes(q) ||
                            (p.category_name || "").toLowerCase().includes(q)
                          );
                        })
                        .map(p => (
                          <label key={p.id} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-[#f8fafc] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedProductIds.includes(p.id)}
                              disabled={blockedMenuIds.includes(p.id) && !selectedProductIds.includes(p.id)}
                              onChange={(e)=>{
                                setSelectedProductIds(prev => {
                                  const next = e.target.checked ? [...prev, p.id] : prev.filter(id => id !== p.id);
                                  if (e.target.checked) {
                                    setProductQtys(q => ({ ...q, [p.id]: (q[p.id] ?? '1') }));
                                  } else {
                                    setProductQtys(q => { const { [p.id]: _, ...rest } = q; return rest; });
                                  }
                                  return next;
                                });
                              }}
                            />
                            <span className="flex-1">
                              {p.product_name}
                              {p.category_name ? <span className="text-[#7a8190]"> · {p.category_name}</span> : null}
                            </span>
                            {selectedProductIds.includes(p.id) && (
                              <span className="inline-flex items-center gap-1" onClick={(e)=>e.stopPropagation()}>
                                <span className="text-[#7a8190]">Qty</span>
                                <input
                                  type="number"
                                  min={1}
                                  value={productQtys[p.id] ?? ''}
                                  onChange={(e)=>{
                                    const v = e.target.value;
                                    // Allow empty while typing
                                    if (v === '') {
                                      setProductQtys(q => ({ ...q, [p.id]: '' }));
                                    } else {
                                      setProductQtys(q => ({ ...q, [p.id]: v }));
                                    }
                                  }}
                                  onBlur={(e)=>{
                                    const n = Math.max(1, Math.floor(Number(e.target.value || 1)));
                                    setProductQtys(q => ({ ...q, [p.id]: n }));
                                  }}
                                  onClick={(e)=>e.stopPropagation()}
                                  onMouseDown={(e)=>e.stopPropagation()}
                                  onPointerDown={(e)=>e.stopPropagation()}
                                  onKeyDown={(e)=>{ e.stopPropagation(); }}
                                  className="w-16 border rounded px-2 py-1 text-sm"
                                />
                              </span>
                            )}
                          </label>
                        ))
                    )}
                  </div>
                  {selectedProductIds.length > 0 && (
                    <div className="text-xs text-[#7a8190]">{selectedProductIds.length} produk dipilih</div>
                  )}
                </div>
              </div>
              {/* Discount type/value */}
              <div>
                <label className="block text-sm mb-1">Tipe Promo</label>
                <div className="flex gap-2 mb-2">
                  <button type="button" onClick={()=>{ setDiscountType('percent'); setDiscountValue((prev)=>{ const n = Number(prev || 0); if (!Number.isFinite(n)) return prev || ''; const clamped = Math.min(100, Math.max(0, n)); return String(clamped); }); }} className={`px-3 py-2 rounded border ${discountType==='percent' ? 'bg-[#1283e3] text-white' : ''}`}>Persen %</button>
                  <button type="button" onClick={()=>setDiscountType('amount')} className={`px-3 py-2 rounded border ${discountType==='amount' ? 'bg-[#1283e3] text-white' : ''}`}>Nominal Rp</button>
                </div>
                <div className="flex items-center gap-2">
                  {discountType === 'amount' ? (
                    <>
                      <span className="text-sm text-[#7a8190]">Rp</span>
                      <input type="number" min="0" value={discountValue} onChange={(e)=>setDiscountValue(e.target.value)} className="w-full border rounded px-3 py-2" placeholder="0" />
                    </>
                  ) : (
                    <div className="flex items-center w-full">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={discountValue}
                        onChange={(e)=>{
                          const v = e.target.value;
                          const n = Number(v);
                          if (Number.isFinite(n)) {
                            const clamped = Math.min(100, Math.max(0, n));
                            setDiscountValue(String(clamped));
                          } else {
                            setDiscountValue(v);
                          }
                        }}
                        onBlur={(e)=>{
                          const n = Number(e.target.value || 0);
                          if (Number.isFinite(n)) {
                            const clamped = Math.min(100, Math.max(0, n));
                            setDiscountValue(String(clamped));
                          }
                        }}
                        className="w-full border rounded-l px-3 py-2"
                        placeholder="0"
                      />
                      <span className="border border-l-0 rounded-r px-3 py-2">%</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Harga produk dan preview diskon */}
              {selectedProductIds.length > 0 && (
                <div className="border rounded p-3 space-y-2">
                  <div className="text-sm font-medium text-[#1d2430]">Rangkuman Harga Produk</div>
                  {(products.filter(p=>selectedProductIds.includes(p.id))).map((p)=>{
                    const base = Number(p.selling_price ?? 0);
                    const dv = Number(discountValue || 0);
                    const disc = discountType === 'percent' ? Math.min(100, Math.max(0, dv)) / 100 * base : Math.min(base, Math.max(0, dv));
                    const final = Math.max(0, base - disc);
                    const fmt = (n:number)=> n.toLocaleString('id-ID');
                    return (
                      <div key={p.id} className="flex items-center justify-between text-sm">
                        <div className="text-[#1d2430]">
                          {p.product_name}
                          {p.category_name ? <span className="text-[#7a8190]"> · {p.category_name}</span> : null}
                        </div>
                        <div className="text-right">
                          <div className="text-[#7a8190]">Harga: Rp {fmt(base)}</div>
                          {discountType === 'percent' ? (
                            <div className="text-[#7a8190]">Diskon: {Math.min(100, Math.max(0, dv))}% (Rp {fmt(disc)})</div>
                          ) : (
                            <div className="text-[#7a8190]">Diskon: Rp {fmt(disc)}</div>
                          )}
                          <div className="font-medium">Setelah diskon: Rp {fmt(final)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm mb-1">Tanggal Mulai</label>
                  <input
                    type="date"
                    min={todayInput()}
                    value={form.promo_start_date}
                    onChange={(e)=>setForm({...form, promo_start_date:e.target.value})}
                    className="w-full border rounded px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-sm mb-1">Tanggal Selesai</label>
                  <input
                    type="date"
                    min={form.promo_start_date || todayInput()}
                    value={form.promo_end_date}
                    onChange={(e)=>setForm({...form, promo_end_date:e.target.value})}
                    className="w-full border rounded px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingPromo(null);
                  }}
                  className="px-4 py-2 rounded border"
                >
                  Batal
                </button>
                <button disabled={saving} className="px-4 py-2 rounded bg-[#1283e3] text-white disabled:opacity-60">{saving? 'Menyimpan...' : (editingPromo ? 'Simpan Perubahan' : 'Simpan')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
            <tr>
              <th className="px-4 py-3 text-left">
                <input type="checkbox" className="rounded" />
              </th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Gambar</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Nama Promo</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Deskripsi</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Periode</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Publikasi</th>
              <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {promosLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#7a8190]">Memuat data...</td>
              </tr>
            ) : promos.length ? (
              promos.map(p => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className="px-4 py-3">
                    <input type="checkbox" className="rounded" />
                  </td>
                  <td className="px-4 py-3">
                    {p.image ? (
                      <img src={p.image} alt={p.name} className="h-10 w-10 rounded object-cover border" />
                    ) : (
                      <div className="h-10 w-10 rounded bg-[#f1f5f9] border" />
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#1d2430]">{p.name}</td>
                  <td className="px-4 py-3 text-sm text-[#1d2430] max-w-[320px]">
                    <div className="line-clamp-2 whitespace-pre-wrap break-words text-[#4b5563]">
                      {p.description || '-'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-[#1d2430]">
                    {(p.promo_start_date || p.promo_end_date) ? `${fmtDate(p.promo_start_date)} s/d ${fmtDate(p.promo_end_date)}` : '-'}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`px-2 py-1 rounded text-white ${p.is_active ? 'bg-green-500' : 'bg-gray-400'}`}>
                      {p.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <div className="flex items-center gap-2">
                      <button
                        className={`px-3 py-1 rounded border text-sm ${p.is_active ? 'text-gray-700 hover:bg-gray-50' : 'text-green-700 hover:bg-green-50'} disabled:opacity-60`}
                        onClick={() => handleToggleActive(p.id, p.is_active)}
                        disabled={togglingId === p.id}
                        title={p.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      >
                        {togglingId === p.id ? 'Menyimpan...' : (p.is_active ? 'Nonaktifkan' : 'Aktifkan')}
                      </button>
                      <button
                        className="px-3 py-1 rounded border hover:bg-[#f2f7ff]"
                        onClick={() => handleEdit(p)}
                      >
                        Edit
                      </button>
                      <button
                        className="px-3 py-1 rounded border text-red-600 hover:bg-red-50 disabled:opacity-60"
                        onClick={() => setConfirmDelete({ id: p.id, name: p.name })}
                        disabled={deletingId === p.id}
                      >
                        {deletingId === p.id ? 'Menghapus...' : 'Hapus'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center">
                  <div className="text-[#7a8190] text-lg">Tidak ada promo</div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="p-4 border-t border-[#e6eef7] flex items-center justify-between">
        <div className="text-sm text-[#7a8190]">
          Total {promos.length}
        </div>
        <div className="flex items-center gap-2">
          <button className="p-2 text-[#7a8190] hover:text-[#1d2430] disabled:opacity-50" disabled>
            ←
          </button>
          <button className="px-3 py-1 bg-[#1283e3] text-white rounded text-sm">1</button>
          <button className="p-2 text-[#7a8190] hover:text-[#1d2430] disabled:opacity-50" disabled>
            →
          </button>
          <div className="flex items-center gap-2 ml-4">
            <span className="text-sm text-[#7a8190]">Go to</span>
            <input
              type="number"
              value={goToPage}
              onChange={(e) => setGoToPage(e.target.value)}
              className="w-16 px-2 py-1 border border-[#e6eef7] rounded text-sm text-center"
            />
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
