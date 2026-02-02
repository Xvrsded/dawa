"use client";

import { useEffect, useState } from "react";

type InvTab = "incoming" | "outgoing" | "opname" | "movement" | "alerts";

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      className={className}
      fill="currentColor"
    >
      <path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 1 1 2 0v1zm13 6H4v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V8zM5 6h14V5H5v1z" />
    </svg>
  );
}

export default function InventoryPage() {
  const [tab, setTab] = useState<InvTab>("incoming");
  const [from, setFrom] = useState<string>(new Date(new Date().getFullYear(), 0, 1).toISOString());
  const [to, setTo] = useState<string>(new Date().toISOString());
  const [openPicker, setOpenPicker] = useState(false);
  const [dateMode, setDateMode] = useState<'all' | 'range'>('range');
  const [dateColor, setDateColor] = useState<'blue' | 'green' | 'orange'>('blue');

  const formatLabel = () => {
    if (dateMode === 'all') return 'Semua Tanggal';
    const f = new Date(from);
    const t = new Date(to);
    return `${f.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: '2-digit' })} - ${t.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: '2-digit' })}`;
  };

  return (
    <div>
      {/* Inventory Tabs */}
      <div className="bg-white border-b border-[#e6eef7] mb-6">
        <div className="flex">
          {(
            [
              { key: "incoming", label: "Stok Masuk" },
              { key: "outgoing", label: "Stok Keluar" },
              { key: "produce", label: "Produksi Stock", locked: true },
              { key: "opname", label: "Stok Opname" },
              { key: "movement", label: "Pergerakan Stok" },
              { key: "alerts", label: "Email Peringatan Stok" },
            ] as Array<{ key: string; label: string; locked?: boolean }>
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => !t.locked && setTab(t.key as InvTab)}
              className={`px-6 py-3 font-medium transition-colors relative ${
                tab === t.key
                  ? "bg-[#e9f6ff] text-[#1283e3] border-b-2 border-[#1283e3]"
                  : "text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
              }`}
            >
              {t.label}
              {t.locked && <span className="ml-2">🔒</span>}
            </button>
          ))}
        </div>
      </div>

      {tab === "incoming" && (
        <IncomingStock 
          dateMode={dateMode}
          from={from} 
          to={to} 
          onOpenPicker={() => setOpenPicker(true)} 
          dateLabel={formatLabel()}
          onChangeMode={(m) => setDateMode(m)}
          color={dateColor}
          onChangeColor={setDateColor}
        />
      )}
      {tab === "outgoing" && (
        <OutgoingStock 
          dateMode={dateMode}
          from={from} 
          to={to} 
          onOpenPicker={() => setOpenPicker(true)} 
          dateLabel={formatLabel()}
          onChangeMode={(m) => setDateMode(m)}
          color={dateColor}
          onChangeColor={setDateColor}
        />
      )}
      {tab === "opname" && <OpnameStock />}
      {tab === "movement" && <MovementStock />}
      {tab === "alerts" && <StockAlerts />}

      {openPicker && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="p-6 border-b border-[#e6eef7] flex items-center justify-between">
              <h3 className="text-lg font-semibold">Pilih Rentang Tanggal</h3>
              <button className="text-2xl text-[#7a8190]" onClick={() => setOpenPicker(false)}>×</button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm mb-1">Dari</label>
                <input
                  type="datetime-local"
                  value={new Date(from).toISOString().slice(0,16)}
                  onChange={(e) => setFrom(new Date(e.target.value).toISOString())}
                  className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm mb-1">Sampai</label>
                <input
                  type="datetime-local"
                  value={new Date(to).toISOString().slice(0,16)}
                  onChange={(e) => setTo(new Date(e.target.value).toISOString())}
                  className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button className="px-4 py-2 border border-[#e6eef7] rounded-lg" onClick={() => setOpenPicker(false)}>Batal</button>
                <button className="px-4 py-2 bg-[#1283e3] text-white rounded-lg" onClick={() => setOpenPicker(false)}>Terapkan</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function IncomingStock({ dateMode, from, to, onOpenPicker, dateLabel, onChangeMode, color, onChangeColor }: { dateMode: 'all' | 'range'; from: string; to: string; onOpenPicker: () => void; dateLabel: string; onChangeMode: (m: 'all' | 'range') => void; color: 'blue' | 'green' | 'orange'; onChangeColor: (c: 'blue' | 'green' | 'orange') => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailItems, setDetailItems] = useState<any[]>([]);
  const [detailTitle, setDetailTitle] = useState<string>('');

  useEffect(() => {
    if (detailOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prev; };
    }
  }, [detailOpen]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const url = dateMode === 'range'
          ? `/api/goods-receipt?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
          : '/api/goods-receipt';
        const res = await fetch(url);
        const data = await res.json();
        setRows(Array.isArray(data) ? data : []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [dateMode, from, to]);

  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      <HeaderWithActions 
        title="Daftar Stok Masuk" 
        showExport 
        showImport 
        showAdd 
        onOpenPicker={onOpenPicker}
        dateMode={dateMode}
        dateLabel={dateLabel}
        onChangeMode={onChangeMode}
        color={color}
        onChangeColor={onChangeColor}
      />
      <TableShell
        leftSelect
        loading={loading}
        searchPlaceholder="Cari No. Stok Masuk"
        columns={["No.", "Diterima dari", "Supplier", "Tanggal", "Catatan", "Status", "Detail"]}
        data={rows.map((r: any, idx: number) => ([
          String(idx + 1),
          r.warehouse_name || '-',
          r.supplier_name || '-',
          r.received_at ? new Date(r.received_at).toLocaleString('id-ID') : '-',
          r.note || '-',
          r.status || '-',
          `__DETAIL__:${r.id}`,
        ]))}
        onDetail={async (id: string) => {
          setDetailTitle(`Detail Stok Masuk #${id}`);
          const res = await fetch(`/api/goods-receipt-item?goods_receipt_id=${id}`);
          const items = await (res.ok ? res.json() : []);
          setDetailItems(Array.isArray(items) ? items : []);
          setDetailOpen(true);
        }}
      />
      {detailOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl">
            <div className="p-6 border-b border-[#e6eef7] flex items-center justify-between">
              <h3 className="text-lg font-semibold">{detailTitle}</h3>
              <button className="text-2xl text-[#7a8190]" onClick={() => setDetailOpen(false)}>×</button>
            </div>
            <div className="p-6 overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
                  <tr>
                    {['No.', 'Item', 'Qty', 'Unit Cost', 'Batch'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detailItems.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-6 text-center text-[#7a8190]">Tidak ada item</td></tr>
                  ) : (
                    detailItems.map((it, i) => (
                      <tr key={it.id} className="border-b border-[#f1f5f9]">
                        <td className="px-4 py-3">{i + 1}</td>
                        <td className="px-4 py-3">{it.item_name || '-'}</td>
                        <td className="px-4 py-3">{it.qty ?? '-'}</td>
                        <td className="px-4 py-3">{it.unit_cost != null ? `Rp ${Number(it.unit_cost).toLocaleString('id-ID')}` : '-'}</td>
                        <td className="px-4 py-3">{it.batch_number || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      
    </div>
  );
}

function OutgoingStock({ dateMode, from, to, onOpenPicker, dateLabel, onChangeMode, color, onChangeColor }: { dateMode: 'all' | 'range'; from: string; to: string; onOpenPicker: () => void; dateLabel: string; onChangeMode: (m: 'all' | 'range') => void; color: 'blue' | 'green' | 'orange'; onChangeColor: (c: 'blue' | 'green' | 'orange') => void }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailItems, setDetailItems] = useState<any[]>([]);
  const [detailTitle, setDetailTitle] = useState<string>('');

  useEffect(() => {
    if (detailOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prev; };
    }
  }, [detailOpen]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const url = dateMode === 'range'
          ? `/api/goods-issue?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
          : '/api/goods-issue';
        const res = await fetch(url);
        const data = await res.json();
        setRows(Array.isArray(data) ? data : []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [dateMode, from, to]);

  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      <HeaderWithActions 
        title="Daftar Stok Keluar" 
        showExport 
        showImport 
        showAdd 
        onOpenPicker={onOpenPicker}
        dateMode={dateMode}
        dateLabel={dateLabel}
        onChangeMode={onChangeMode}
        color={color}
        onChangeColor={onChangeColor}
      />
      <TableShell
        leftSelect
        loading={loading}
        searchPlaceholder="Cari No. Stok Keluar"
        columns={["No.", "Transfer ke", "Tanggal", "Catatan", "Status", "Detail"]}
        data={rows.map((r: any, idx: number) => ([
          String(idx + 1),
          r.outlet_name || r.warehouse_name || '-',
          r.issued_at ? new Date(r.issued_at).toLocaleString('id-ID') : '-',
          r.note || '-',
          r.status || '-',
          `__DETAIL__:${r.id}`,
        ]))}
        onDetail={async (id: string) => {
          setDetailTitle(`Detail Stok Keluar #${id}`);
          const res = await fetch(`/api/goods-issue-item?goods_issue_id=${id}`);
          const items = await (res.ok ? res.json() : []);
          setDetailItems(Array.isArray(items) ? items : []);
          setDetailOpen(true);
        }}
      />
      {detailOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl">
            <div className="p-6 border-b border-[#e6eef7] flex items-center justify-between">
              <h3 className="text-lg font-semibold">{detailTitle}</h3>
              <button className="text-2xl text-[#7a8190]" onClick={() => setDetailOpen(false)}>×</button>
            </div>
            <div className="p-6 overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
                  <tr>
                    {['No.', 'Item', 'Qty', 'Unit Cost', 'Batch'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detailItems.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-6 text-center text-[#7a8190]">Tidak ada item</td></tr>
                  ) : (
                    detailItems.map((it, i) => (
                      <tr key={it.id} className="border-b border-[#f1f5f9]">
                        <td className="px-4 py-3">{i + 1}</td>
                        <td className="px-4 py-3">{it.item_name || '-'}</td>
                        <td className="px-4 py-3">{it.qty ?? '-'}</td>
                        <td className="px-4 py-3">{it.unit_cost != null ? `Rp ${Number(it.unit_cost).toLocaleString('id-ID')}` : '-'}</td>
                        <td className="px-4 py-3">{it.batch_number || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      
    </div>
  );
}

function OpnameStock() {
  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      <div className="p-6 border-b border-[#e6eef7] flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[#1d2430]">Opname Stok</h2>
        <div className="flex items-center gap-3">
          <button className="p-2 rounded-lg border border-[#e6eef7]">⚙️</button>
          <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">Import</button>
          <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">Tambah</button>
        </div>
      </div>
      <TableShell leftSelect columns={["No.", "Tanggal", "Catatan", "Status", "Diterima Oleh"]} />
    </div>
  );
}

function MovementStock() {
  return (
    <div className="bg-white rounded-lg border border-[#e6eef7] p-6">
      <div className="flex items-center justify-between mb-4">
        <select className="px-3 py-2 border border-[#e6eef7] rounded-lg">
          <option>10 Baris</option>
          <option>25 Baris</option>
          <option>50 Baris</option>
        </select>
        <div className="flex items-center gap-3">
          <div className="relative">
            <button className="px-3 py-2 border border-[#e6eef7] rounded-l-lg">◀</button>
            <button className="px-3 py-2 border-t border-b border-[#e6eef7]"><span className="inline-flex items-center gap-2"><CalendarIcon className="text-[#1d2430]" /> 23 Sep 25 - 23 Sep 25 ▾</span></button>
          </div>
          <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium flex items-center gap-2">
            <span>⬇️</span>
            Download Excel
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <input
          placeholder="Masukkan nama produk (autocomplete)"
          className="flex-1 px-3 py-2 border border-[#e6eef7] rounded-lg"
        />
        <label className="flex items-center gap-2 text-sm text-[#1d2430]">
          General
          <input type="checkbox" defaultChecked className="accent-[#1283e3]" />
        </label>
        <span className="text-sm text-[#7a8190]">Autocomplete</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
            <tr>
              {[
                "Grup",
                "Produk",
                "Awal",
                "Masuk",
                "Pengembalian",
                "Penjualan",
                "Keluar",
                "Sisa",
              ].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                  {h} <span className="text-[#9aa5b1]">↕️</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={8} className="px-4 py-12 text-center text-[#7a8190]">
                No Data
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StockAlerts() {
  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      <div className="p-6 border-b border-[#e6eef7]">
        <h2 className="text-xl font-semibold text-[#1d2430] mb-2">Peringatan Stok</h2>
        <p className="text-[#7a8190]">
          Setiap pagi, system akan mengirimkan "Peringatan Sisa Stok" ke email-email penerima di bawah ini. Kosongkan jika
          Anda tidak ingin menerima peringatan ini via email.
        </p>
      </div>
      <div className="p-6">
        <h3 className="text-xl font-semibold text-[#1d2430] mb-4">Email Penerima</h3>
        <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">+ Tambah</button>
      </div>
    </div>
  );
}

function HeaderWithActions({
  title,
  showExport,
  showImport,
  showAdd,
  onOpenPicker,
  dateMode,
  dateLabel,
  onChangeMode,
  color,
  onChangeColor,
}: {
  title: string;
  showExport?: boolean;
  showImport?: boolean;
  showAdd?: boolean;
  onOpenPicker?: () => void;
  dateMode?: 'all' | 'range';
  dateLabel?: string;
  onChangeMode?: (m: 'all' | 'range') => void;
  color?: 'blue' | 'green' | 'orange';
  onChangeColor?: (c: 'blue' | 'green' | 'orange') => void;
}) {
  const colorClasses = (variant: 'select' | 'button') => {
    const map: Record<string, { select: string; button: string }> = {
      blue: {
        select: 'bg-[#e9f6ff] text-[#1283e3] border-[#1283e3] hover:bg-[#d9efff]',
        button: 'bg-[#e9f6ff] text-[#1283e3] border-[#1283e3] hover:bg-[#d9efff]'
      },
      green: {
        select: 'bg-[#eef7ee] text-[#1e7b34] border-[#1e7b34] hover:bg-[#e3f3e3]',
        button: 'bg-[#eef7ee] text-[#1e7b34] border-[#1e7b34] hover:bg-[#e3f3e3]'
      },
      orange: {
        select: 'bg-[#fff3e6] text-[#b85c00] border-[#b85c00] hover:bg-[#ffe9d3]',
        button: 'bg-[#fff3e6] text-[#b85c00] border-[#b85c00] hover:bg-[#ffe9d3]'
      }
    };
    return map[(color || 'blue')][variant];
  };
  return (
    <div className="p-6 border-b border-[#e6eef7] flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="inline-flex">
            <select
              value={dateMode}
              onChange={(e) => onChangeMode && onChangeMode(e.target.value as 'all' | 'range')}
              className={`px-2 border-t border-b border-l rounded-l-lg ${colorClasses('select')}`}
            >
              <option value="range">Pilih Tanggal</option>
              <option value="all">Semua</option>
            </select>
            <button onClick={dateMode === 'range' ? onOpenPicker : undefined} className={`px-3 py-2 border-t border-b border-r rounded-r-lg ${colorClasses('button')}`}>
              <span className="inline-flex items-center gap-2"><CalendarIcon className="text-[#1d2430]" /> {dateLabel}</span>
            </button>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {showExport && (
          <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium flex items-center gap-2">
            <span>⬇️</span>
            Export
          </button>
        )}
        {showImport && <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">Import</button>}
        {showAdd && <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">+ Tambah</button>}
        <div className="flex items-center gap-2 ml-2">
          <span className="text-sm text-[#7a8190]">Warna:</span>
          <select
            value={color}
            onChange={(e) => onChangeColor && onChangeColor(e.target.value as 'blue' | 'green' | 'orange')}
            className="px-2 py-1 border border-[#e6eef7] rounded"
          >
            <option value="blue">Biru</option>
            <option value="green">Hijau</option>
            <option value="orange">Oranye</option>
          </select>
        </div>
      </div>
    </div>
  );
}

function TableShell({
  leftSelect,
  searchPlaceholder,
  columns,
  data,
  loading,
  onDetail,
}: {
  leftSelect?: boolean;
  searchPlaceholder?: string;
  columns: string[];
  data?: string[][];
  loading?: boolean;
  onDetail?: (id: string) => void;
}) {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        {leftSelect ? (
          <select className="px-3 py-2 border border-[#e6eef7] rounded-lg">
            <option>10 Baris</option>
            <option>25 Baris</option>
            <option>50 Baris</option>
          </select>
        ) : (
          <span />
        )}
        {searchPlaceholder && (
          <div className="relative">
            <input
              type="text"
              placeholder={searchPlaceholder}
              className="pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7a8190]">🔍</span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
            <tr>
              {columns.map((c) => (
                <th key={c} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                  {c} <span className="text-[#9aa5b1]">↕️</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-[#7a8190]">
                  Memuat data...
                </td>
              </tr>
            ) : !data || data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-[#7a8190]">
                  No Data
                </td>
              </tr>
            ) : (
              data.map((row, i) => (
                <tr key={i} className="border-b border-[#f1f5f9]">
                  {row.map((cell, j) => (
                    <td key={j} className="px-4 py-3 text-[#1d2430]">
                      {typeof cell === 'string' && cell.startsWith('__DETAIL__:') ? (
                        <button
                          className="text-[#1283e3] hover:text-[#0f6bb8] text-sm"
                          onClick={() => {
                            const id = cell.split(':')[1];
                            onDetail && onDetail(id);
                          }}
                        >
                          Detail
                        </button>
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2 mt-4 text-sm text-[#7a8190]">
        <button className="p-2">◀</button>
        <button className="px-3 py-1 bg-[#1283e3] text-white rounded">1</button>
        <button className="p-2">▶</button>
        <span className="ml-4">Go to</span>
        <input type="number" defaultValue={1} className="w-16 px-2 py-1 border border-[#e6eef7] rounded text-center" />
      </div>

      
    </div>
  );
}

// helper removed; direct onDetail handlers are used

