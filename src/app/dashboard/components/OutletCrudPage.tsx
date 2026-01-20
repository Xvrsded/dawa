"use client";

import { useEffect, useState } from "react";
import {
  SearchIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
  SaveIcon,
  XIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
  BuildingIcon,
  HomeIcon
} from "../../components/Icons";

interface OutletData {
  id: string;
  code?: string | null;
  idUsername: string;
  namaPenjaga: string;
  namaOutlet: string;
  nomorWa: string;
  lokasiGoogleMaps: string;
  latitude: string;
  longitude: string;
  alamatOutlet: string;
  alamatRumahPenjaga: string;
  namaPemilik: string[];
  waPemilik: string[];
  akunPenjagaFullName: string;
  akunPenjagaPhone: string;
  akunPenjagaUsername: string;
  akunPenjagaEmail: string;
  akunPenjagaPassword: string;
  scheduleIn: string;
  scheduleOut: string;
  keeperUserId?: string | null;
  keeperIsActive?: boolean | null;
}

export default function OutletCrudPage() {
  const [outlets, setOutlets] = useState<OutletData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [editingOutlet, setEditingOutlet] = useState<OutletData | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [passwordError, setPasswordError] = useState<string>("");
  const [showKeeperPassword, setShowKeeperPassword] = useState(false);
  const [showKeeperPasswordConfirm, setShowKeeperPasswordConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<OutletData>({
    id: "",
    code: "",
    idUsername: "",
    namaPenjaga: "",
    namaOutlet: "",
    nomorWa: "",
    lokasiGoogleMaps: "",
    latitude: "",
    longitude: "",
    alamatOutlet: "",
    alamatRumahPenjaga: "",
    namaPemilik: [""],
    waPemilik: [""],
    akunPenjagaFullName: "",
    akunPenjagaPhone: "",
    akunPenjagaUsername: "",
    akunPenjagaEmail: "",
    akunPenjagaPassword: "",
    scheduleIn: "",
    scheduleOut: "",
    keeperUserId: null,
    keeperIsActive: null,
  });

  // Helpers: format WhatsApp number to always start with +62
  const formatWa = (raw: string) => {
    // keep only digits
    let digits = raw.replace(/\D/g, "");
    if (digits.length === 0) return "+62"; // minimal prefix
    // if starts with 0 -> convert to 62
    if (digits.startsWith("0")) {
      digits = "62" + digits.slice(1);
    }
    // ensure starts with 62
    if (!digits.startsWith("62")) {
      digits = "62" + digits;
    }
    return "+" + digits;
  };

  // Helpers: parse lat,lng from Google Maps URL ATAU teks koordinat langsung
  const parseLatLngFromUrl = (raw: string): { lat: string; lng: string } | null => {
    if (!raw) return null;
    try {
      const url = String(raw).trim();

      // pattern 1: ...@lat,lng,zoom
      const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (atMatch) {
        return { lat: atMatch[1], lng: atMatch[2] };
      }
      // pattern 2: ?q=lat,lng or &q=lat,lng
      const qMatch = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (qMatch) {
        return { lat: qMatch[1], lng: qMatch[2] };
      }

      // pattern 3: /search/lat,lng di path (contoh: /maps/search/-6.187315,+106.869101?...)
      const searchPathMatch = url.match(/\/search\/([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)/);
      if (searchPathMatch) {
        return { lat: searchPathMatch[1], lng: searchPathMatch[2] };
      }

      // pattern 4: teks koordinat langsung "lat,lng" (mis: -7.12345, 112.54321)
      const coordMatch = url.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
      if (coordMatch) {
        return { lat: coordMatch[1], lng: coordMatch[2] };
      }
    } catch {
      // ignore
    }
    return null;
  };

  // Fetch outlets from API
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        setIsLoading(true);
        const res = await fetch('/api/outlet');
        const json = await res.json();
        if (json.success) {
          const mapped: OutletData[] = (json.data as any[]).map((o) => {
            const ownerNamesRaw = (o.owner_names || "") as string;
            const ownerWasRaw = (o.owner_was || "") as string;
            const ownerNames = ownerNamesRaw
              ? ownerNamesRaw.split(",").map((s) => s.trim()).filter(Boolean)
              : [];
            const ownerWas = ownerWasRaw
              ? ownerWasRaw.split(",").map((s) => s.trim()).filter(Boolean)
              : [];
            return {
              id: o.id,
              code: o.code ?? "",
              idUsername: o.keeper_usernames || "",
              namaPenjaga: o.keeper_names || "",
              namaOutlet: o.name ?? "",
              nomorWa: o.phone ?? "",
              latitude: o.latitude ? String(o.latitude) : "",
              longitude: o.longitude ? String(o.longitude) : "",
              lokasiGoogleMaps: "",
              alamatOutlet: o.address ?? "",
              alamatRumahPenjaga: o.mess_adress ?? "",
              namaPemilik: ownerNames.length ? ownerNames : [],
              waPemilik: ownerWas.length ? ownerWas : (ownerNames.length ? new Array(ownerNames.length).fill("") : []),
              akunPenjagaFullName: o.keeper_account_full_name || "",
              akunPenjagaPhone: o.keeper_account_phone || "",
              akunPenjagaUsername: o.keeper_account_username || "",
              akunPenjagaEmail: o.keeper_account_email || "",
              akunPenjagaPassword: "",
              scheduleIn: o.schedule_in ? String(o.schedule_in).substring(0, 5) : "",
              scheduleOut: o.schedule_out ? String(o.schedule_out).substring(0, 5) : "",
              keeperUserId: (o.keeper_account_user_id as string) || null,
              keeperIsActive: typeof o.keeper_account_is_active === 'boolean'
                ? o.keeper_account_is_active
                : o.keeper_account_is_active === null
                  ? null
                  : Boolean(o.keeper_account_is_active),
            };
          });
          setOutlets(mapped);
        }
      } catch (e) {
        console.error('Error fetching outlets', e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchOutlets();
  }, []);

  const handleAddPemilik = () => {
    setFormData(prev => ({
      ...prev,
      namaPemilik: [...prev.namaPemilik, ""],
      waPemilik: [...prev.waPemilik, ""],
    }));
  };

  const handleRemovePemilik = (index: number) => {
    const ok = typeof window !== "undefined"
      ? window.confirm("Apakah Anda yakin ingin menghapus pemilik ini?")
      : true;
    if (!ok) return;

    setFormData(prev => ({
      ...prev,
      namaPemilik: prev.namaPemilik.filter((_, i) => i !== index),
      waPemilik: prev.waPemilik.filter((_, i) => i !== index),
    }));
  };

  const handlePemilikChange = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      namaPemilik: prev.namaPemilik.map((name, i) => i === index ? value : name)
    }));
  };

  const handlePemilikWaChange = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      waPemilik: prev.waPemilik.map((wa, i) => i === index ? value : wa)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.akunPenjagaPassword) {
      const confirm = (formData as any).akunPenjagaPasswordConfirm || "";
      if (formData.akunPenjagaPassword !== confirm) {
        setPasswordError("Password akun penjaga dan konfirmasi password tidak sama.");
        return;
      }
    }
    setPasswordError("");
    setIsSubmitting(true);
    try {
      if (editingOutlet) {
        const payload = {
          id: editingOutlet.id,
          code: formData.code?.trim() || undefined,
          name: formData.namaOutlet,
          address: formData.alamatOutlet,
          phone: formData.nomorWa,
          latitude: formData.latitude ? formData.latitude : null,
          longitude: formData.longitude ? formData.longitude : null,
          mess_adress: formData.alamatRumahPenjaga,
          technician_pic_id: undefined,
          ownerNames: formData.namaPemilik,
          ownerWas: formData.waPemilik,
          keeperDisplayName: formData.namaPenjaga,
          keeperWa: formData.nomorWa,
          keeperUsername: formData.akunPenjagaUsername,
          keeperFullName: formData.akunPenjagaFullName || formData.namaPenjaga,
          keeperEmail: formData.akunPenjagaEmail,
          keeperPhone: formData.akunPenjagaPhone || formData.nomorWa,
          keeperPassword: formData.akunPenjagaPassword,
          schedule_in: formData.scheduleIn || null,
          schedule_out: formData.scheduleOut || null,
        } as any;
        const res = await fetch('/api/outlet', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const json = await res.json();
        if (!json.success) throw new Error(json.error || 'Gagal update outlet');
      } else {
        if (outlets.length >= 200) {
          alert("Maaf, Anda telah mencapai batas maksimal 200 akun outlet. Tidak dapat menambah outlet baru.");
          return;
        }
        const payload = {
          code: formData.code?.trim() || undefined,
          name: formData.namaOutlet,
          address: formData.alamatOutlet,
          phone: formData.nomorWa,
          latitude: formData.latitude ? formData.latitude : null,
          longitude: formData.longitude ? formData.longitude : null,
          mess_adress: formData.alamatRumahPenjaga,
          technician_pic_id: undefined,
          ownerNames: formData.namaPemilik,
          ownerWas: formData.waPemilik,
          keeperDisplayName: formData.namaPenjaga,
          keeperWa: formData.nomorWa,
          keeperUsername: formData.akunPenjagaUsername,
          keeperFullName: formData.akunPenjagaFullName || formData.namaPenjaga,
          keeperEmail: formData.akunPenjagaEmail,
          keeperPhone: formData.akunPenjagaPhone || formData.nomorWa,
          keeperPassword: formData.akunPenjagaPassword,
          schedule_in: formData.scheduleIn || null,
          schedule_out: formData.scheduleOut || null,
        } as any;
        const res = await fetch('/api/outlet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const json = await res.json();
        if (!json.success) throw new Error(json.error || 'Gagal membuat outlet');
      }
      const resList = await fetch('/api/outlet');
      const jsonList = await resList.json();
      if (jsonList.success) {
        const mapped: OutletData[] = (jsonList.data as any[]).map((o) => {
          const ownerNamesRaw = (o.owner_names || "") as string;
          const ownerWasRaw = (o.owner_was || "") as string;
          const ownerNames = ownerNamesRaw
            ? ownerNamesRaw.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
          const ownerWas = ownerWasRaw
            ? ownerWasRaw.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
          return {
            id: o.id,
            code: o.code ?? "",
            idUsername: o.keeper_usernames || "",
            namaPenjaga: o.keeper_names || "",
            namaOutlet: o.name ?? "",
            nomorWa: o.phone ?? "",
            latitude: o.latitude ? String(o.latitude) : "",
            longitude: o.longitude ? String(o.longitude) : "",
            lokasiGoogleMaps: "",
            alamatOutlet: o.address ?? "",
            alamatRumahPenjaga: o.mess_adress ?? "",
            namaPemilik: ownerNames.length ? ownerNames : [],
            waPemilik: ownerWas.length ? ownerWas : (ownerNames.length ? new Array(ownerNames.length).fill("") : []),
            akunPenjagaFullName: o.keeper_account_full_name || "",
            akunPenjagaPhone: o.keeper_account_phone || "",
            akunPenjagaUsername: o.keeper_account_username || "",
            akunPenjagaEmail: o.keeper_account_email || "",
            akunPenjagaPassword: "",
            scheduleIn: o.schedule_in ? String(o.schedule_in).substring(0, 5) : "",
            scheduleOut: o.schedule_out ? String(o.schedule_out).substring(0, 5) : "",
            keeperUserId: (o.keeper_account_user_id as string) || null,
            keeperIsActive: typeof o.keeper_account_is_active === 'boolean'
              ? o.keeper_account_is_active
              : o.keeper_account_is_active === null
                ? null
                : Boolean(o.keeper_account_is_active),
          };
        });
        setOutlets(mapped);
      }
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan saat menyimpan outlet');
    } finally {
      setIsSubmitting(false);
    }

    setIsModalOpen(false);
    setEditingOutlet(null);
    resetForm();
  };

  const handleEdit = (outlet: OutletData) => {
    setEditingOutlet(outlet);
    setIsModalOpen(true);
    setFormData({
      id: outlet.id,
      code: outlet.code ?? "",
      idUsername: outlet.idUsername,
      namaPenjaga: outlet.namaPenjaga,
      namaOutlet: outlet.namaOutlet,
      nomorWa: outlet.nomorWa,
      lokasiGoogleMaps: outlet.lokasiGoogleMaps,
      latitude: outlet.latitude,
      longitude: outlet.longitude,
      alamatOutlet: outlet.alamatOutlet,
      alamatRumahPenjaga: outlet.alamatRumahPenjaga,
      namaPemilik: outlet.namaPemilik,
      waPemilik: outlet.waPemilik,
      akunPenjagaFullName: outlet.akunPenjagaFullName,
      akunPenjagaPhone: outlet.akunPenjagaPhone,
      akunPenjagaUsername: outlet.akunPenjagaUsername,
      akunPenjagaEmail: outlet.akunPenjagaEmail,
      akunPenjagaPassword: "",
      scheduleIn: outlet.scheduleIn,
      scheduleOut: outlet.scheduleOut,
      keeperUserId: outlet.keeperUserId,
      keeperIsActive: outlet.keeperIsActive,
    });
  };

  const handleDelete = async (id: string) => {
    const outlet = outlets.find((o) => o.id === id);
    const nama = outlet?.namaOutlet || '';
    const ok = window.confirm(
      nama
        ? `Apakah Anda yakin ingin menghapus outlet ${nama}?`
        : 'Apakah Anda yakin ingin menghapus outlet ini?'
    );
    if (!ok) return;

    try {
      setDeletingId(id);
      const res = await fetch(`/api/outlet?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Gagal menghapus outlet');
      setOutlets((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      console.error(err);
      alert('Terjadi kesalahan saat menghapus outlet');
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleActive = async (outlet: OutletData) => {
    if (!outlet.keeperUserId) {
      alert('Akun kasir untuk outlet ini belum terhubung ke user id.');
      return;
    }

    const currentlyActive = outlet.keeperIsActive !== false; // default true jika null/undefined
    const targetActive = !currentlyActive;
    const label = targetActive ? 'mengaktifkan' : 'menonaktifkan';
    const ok = typeof window !== 'undefined'
      ? window.confirm(`Apakah Anda yakin ingin ${label} akun kasir ini?`)
      : true;
    if (!ok) return;

    try {
      setTogglingId(outlet.id);
      const res = await fetch(`/api/admin/user?id=${encodeURIComponent(outlet.keeperUserId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: targetActive }),
      });
      const json = await res.json().catch(() => null);
      if (res.status === 401) {
        alert('Anda tidak memiliki izin atau sesi login sudah kedaluwarsa. Silakan login ulang sebagai admin/management untuk mengubah status akun kasir.');
        return;
      }
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Gagal mengubah status akun kasir');
      }

      setOutlets(prev => prev.map(o => o.id === outlet.id ? { ...o, keeperIsActive: targetActive } : o));
    } catch (e) {
      console.error(e);
      alert('Terjadi kesalahan saat mengubah status akun kasir');
    } finally {
      setTogglingId(null);
    }
  };

  const resetForm = () => {
    setFormData({
      id: "",
      code: "",
      idUsername: "",
      namaPenjaga: "",
      namaOutlet: "",
      nomorWa: "",
      lokasiGoogleMaps: "",
      latitude: "",
      longitude: "",
      alamatOutlet: "",
      alamatRumahPenjaga: "",
      namaPemilik: [""],
      waPemilik: [""],
      akunPenjagaFullName: "",
      akunPenjagaPhone: "",
      akunPenjagaUsername: "",
      akunPenjagaEmail: "",
      akunPenjagaPassword: "",
      // default jam absen untuk outlet baru: masuk 15:00, pulang 01:00
      scheduleIn: "15:00",
      scheduleOut: "01:00",
      keeperUserId: null,
      keeperIsActive: null,
    });
    setPasswordError("");
    setShowKeeperPassword(false);
    setShowKeeperPasswordConfirm(false);
  };

  const handleSetDefaultKeeperPassword = () => {
    setFormData(prev => ({
      ...prev,
      akunPenjagaPassword: "P@ssword!",
      akunPenjagaPasswordConfirm: "P@ssword!",
    } as any));
    setPasswordError("");
  };

  const openAddModal = () => {
    resetForm();
    setEditingOutlet(null);
    setIsModalOpen(true);
  };

  // Helper: cek apakah ada perubahan di form yang belum disimpan
  const hasUnsavedChanges = () => {
    const baseline: OutletData = editingOutlet ?? {
      id: "",
      code: "",
      idUsername: "",
      namaPenjaga: "",
      namaOutlet: "",
      nomorWa: "",
      lokasiGoogleMaps: "",
      latitude: "",
      longitude: "",
      alamatOutlet: "",
      alamatRumahPenjaga: "",
      namaPemilik: [""],
      waPemilik: [""],
      akunPenjagaFullName: "",
      akunPenjagaPhone: "",
      akunPenjagaUsername: "",
      akunPenjagaEmail: "",
      akunPenjagaPassword: "",
      // samakan default dengan resetForm: masuk 15:00, pulang 01:00
      scheduleIn: "15:00",
      scheduleOut: "01:00",
      keeperUserId: null,
      keeperIsActive: null,
    };

    // Normalisasi: trim spasi di semua string (termasuk array) agar perubahan spasi saja diabaikan
    // Khusus nomorWa: perlakukan '+62' (hasil autofill onFocus tanpa input user) sama dengan kosong
    const normalize = (data: OutletData): OutletData => ({
      ...data,
      namaPenjaga: data.namaPenjaga.trim(),
      namaOutlet: data.namaOutlet.trim(),
      nomorWa: (() => {
        const trimmed = data.nomorWa.trim();
        return trimmed === "+62" ? "" : trimmed;
      })(),
      lokasiGoogleMaps: data.lokasiGoogleMaps.trim(),
      latitude: data.latitude.trim(),
      longitude: data.longitude.trim(),
      alamatOutlet: data.alamatOutlet.trim(),
      alamatRumahPenjaga: data.alamatRumahPenjaga.trim(),
      namaPemilik: data.namaPemilik.map((s) => s.trim()),
      waPemilik: data.waPemilik.map((s) => s.trim()),
      akunPenjagaFullName: data.akunPenjagaFullName.trim(),
      akunPenjagaPhone: data.akunPenjagaPhone.trim(),
      akunPenjagaUsername: data.akunPenjagaUsername.trim(),
      akunPenjagaEmail: data.akunPenjagaEmail.trim(),
      akunPenjagaPassword: data.akunPenjagaPassword.trim(),
      scheduleIn: data.scheduleIn.trim(),
      scheduleOut: data.scheduleOut.trim(),
    });

    const normalizedBaseline = normalize(baseline);
    const normalizedCurrent = normalize(formData);

    // Bandingkan nilai form saat ini dengan baseline (setelah normalisasi)
    return JSON.stringify(normalizedCurrent) !== JSON.stringify(normalizedBaseline);
  };

  // Handler umum untuk menutup modal dengan konfirmasi jika ada perubahan
  const handleCloseModal = () => {
    if (hasUnsavedChanges()) {
      const ok = typeof window !== "undefined"
        ? window.confirm("Perubahan pada form belum disimpan. Tutup tanpa menyimpan?")
        : true;
      if (!ok) return;
    }

    setIsModalOpen(false);
    setEditingOutlet(null);
    resetForm();
  };

  const filteredOutlets = outlets.filter(outlet =>
    outlet.namaOutlet.toLowerCase().includes(searchQuery.toLowerCase()) ||
    outlet.namaPenjaga.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2430]">CRUD Akun Outlet</h1>
          <p className="text-[#7a8190] mt-1">Kelola data outlet dan informasi penjaga</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <button
            onClick={() => setIsLimitModalOpen(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors bg-purple-600 text-white hover:bg-purple-700"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>Lihat Jumlah Outlet</span>
          </button>
          <button
            onClick={openAddModal}
            disabled={outlets.length >= 200}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors ${outlets.length >= 200
              ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
              : 'bg-[#1283e3] text-white hover:bg-[#0f6bb8]'
              }`}
          >
            <PlusIcon className="w-4 h-4" />
            <span>{outlets.length >= 200 ? 'Batas Maksimal Tercapai' : 'Tambah Outlet'}</span>
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
        <div className="relative">
          <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#7a8190]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari outlet atau nama penjaga..."
            className="w-full pl-10 pr-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
          />
        </div>
      </div>

      {/* Outlets List */}
      <div className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e6eef7]">
          <h3 className="text-lg font-semibold text-[#1d2430]">Daftar Outlet</h3>
        </div>
        {/* Table for md+ */}
        <div className="overflow-x-auto hidden md:block">
          <table className="w-full">
            <thead className="bg-[#f8fafc]">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">No Outlet</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">ID Username</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">Nama Outlet</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">Nama Penjaga</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">No. WhatsApp</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">Alamat Outlet</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#7a8190] uppercase tracking-wider">Pemilik</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-[#7a8190] uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-[#7a8190] uppercase tracking-wider">Aksi</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-[#e6eef7]">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-6 py-6 text-center text-[#7a8190]">Memuat data...</td>
                </tr>
              ) : filteredOutlets.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-6 text-center text-[#7a8190]">Tidak ada data outlet</td>
                </tr>
              ) : filteredOutlets.map((outlet, index) => (
                <tr key={outlet.id} className="hover:bg-[#f8fafc]">
                  <td className="px-6 py-4 whitespace-nowrap text-xs text-[#1d2430]">
                    {outlet.code && String(outlet.code).trim().length > 0
                      ? outlet.code
                      : String(index + 1).padStart(3, "0")}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-xs text-[#1d2430]">{outlet.idUsername}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-[#1d2430]">{outlet.namaOutlet}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#1d2430]">{outlet.namaPenjaga}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#1d2430]">{outlet.nomorWa}</td>
                  <td className="px-6 py-4 text-sm text-[#1d2430] max-w-xs truncate">{outlet.alamatOutlet}</td>
                  <td className="px-6 py-4 text-sm text-[#1d2430]">
                    <div className="flex flex-wrap gap-1">
                      {outlet.namaPemilik.map((pemilik, index) => (
                        <span key={index} className="inline-flex px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded">{pemilik}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center text-sm">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(outlet)}
                      disabled={!outlet.keeperUserId || deletingId === outlet.id || togglingId === outlet.id}
                      className={`px-3 py-1.5 text-xs rounded border ${outlet.keeperIsActive !== false ? 'border-green-400 text-green-700 bg-green-50' : 'border-yellow-500 text-yellow-700 bg-yellow-50'}`}
                    >
                      {outlet.keeperIsActive !== false ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#1283e3]">
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleEdit(outlet)} className="hover:underline flex items-center gap-1">
                        <EditIcon className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button onClick={() => handleDelete(outlet.id)} className="hover:underline text-red-600 flex items-center gap-1" disabled={deletingId === outlet.id || togglingId === outlet.id}>
                        <TrashIcon className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Cards for mobile */}
        <div className="md:hidden divide-y divide-[#e6eef7]">
          {filteredOutlets.map((outlet) => (
            <div key={outlet.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-[#1d2430]">{outlet.namaOutlet}</div>
                  <div className="text-sm text-[#7a8190]">Penjaga: {outlet.namaPenjaga}</div>
                  <div className="text-sm text-[#7a8190]">WA: {outlet.nomorWa}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button onClick={() => handleEdit(outlet)} className="px-3 py-1.5 text-xs rounded bg-[#e7f3ff] text-[#1283e3]">Edit</button>
                  <button onClick={() => handleDelete(outlet.id)} className="px-3 py-1.5 text-xs rounded bg-red-50 text-red-600" disabled={deletingId === outlet.id || togglingId === outlet.id}>Hapus</button>
                </div>
              </div>
              <div className="mt-2 text-sm text-[#1d2430]">{outlet.alamatOutlet}</div>
              <div className="mt-2 flex flex-wrap gap-1">
                {outlet.namaPemilik.map((pemilik, i) => (
                  <span key={i} className="inline-flex px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded">{pemilik}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Loading Overlay */}
      {(isSubmitting || deletingId || togglingId) && (
        <div className="fixed inset-0 z-60 bg-black/40 flex items-center justify-center">
          <div className="bg-white rounded-lg px-6 py-4 shadow-lg flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium text-[#1d2430]">
              {deletingId
                ? 'Menghapus outlet...'
                : togglingId
                  ? 'Mengubah status akun kasir...'
                  : 'Menyimpan data outlet...'}
            </p>
          </div>
        </div>
      )}

      {/* Modal Update Data */}
      {isModalOpen && (
        <>
          <div className="fixed inset-0 z-50 bg-black/30" onClick={handleCloseModal} />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-4xl w-[90%] max-h-[90vh] overflow-y-auto">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#1d2430]">
                  {editingOutlet ? "Edit Outlet" : "Tambah Outlet Baru"}
                </h3>
                <button
                  onClick={handleCloseModal}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Kode Outlet */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      Kode Outlet
                    </label>
                    <input
                      type="text"
                      value={formData.code || ""}
                      onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value }))}
                      placeholder="Misal: Outlet 001"
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    />
                  </div>

                  {/* Nama Penjaga Outlet */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <UserIcon className="w-4 h-4 inline mr-2" />
                      Nama Penjaga Outlet *
                    </label>
                    <input
                      type="text"
                      value={formData.namaPenjaga}
                      onChange={(e) => setFormData(prev => ({ ...prev, namaPenjaga: e.target.value }))}
                      placeholder="Masukkan nama penjaga..."
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Jam Absen Masuk & Jam Absen Pulang */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:col-span-2">
                    <div>
                      <label className="block text-sm font-medium text-[#1d2430] mb-2">
                        Jam Absen Masuk
                      </label>
                      <input
                        type="time"
                        value={formData.scheduleIn}
                        onChange={(e) => setFormData(prev => ({ ...prev, scheduleIn: e.target.value }))}
                        className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#1d2430] mb-2">
                        Jam Absen Pulang
                      </label>
                      <input
                        type="time"
                        value={formData.scheduleOut}
                        onChange={(e) => setFormData(prev => ({ ...prev, scheduleOut: e.target.value }))}
                        className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                        required
                      />
                    </div>
                  </div>

                  {/* Nama Outlet */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <BuildingIcon className="w-4 h-4 inline mr-2" />
                      Nama Outlet *
                    </label>
                    <input
                      type="text"
                      value={formData.namaOutlet}
                      onChange={(e) => setFormData(prev => ({ ...prev, namaOutlet: e.target.value }))}
                      placeholder="Masukkan nama outlet..."
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Nomor WA Penjaga */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <PhoneIcon className="w-4 h-4 inline mr-2" />
                      Nomor WA Outlet *
                    </label>
                    <input
                      type="tel"
                      value={formData.nomorWa}
                      onChange={(e) => setFormData(prev => ({ ...prev, nomorWa: formatWa(e.target.value) }))}
                      onFocus={() => {
                        setFormData(prev => ({ ...prev, nomorWa: prev.nomorWa || "+62" }));
                      }}
                      placeholder="+62 812-3456-7890"
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Lokasi Google Maps */}
                  <div>
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <MapPinIcon className="w-4 h-4 inline mr-2" />
                      Lokasi Outlet (Google Maps) *
                    </label>
                    <input
                      type="text"
                      value={formData.lokasiGoogleMaps}
                      onChange={(e) => {
                        const value = e.target.value;
                        setFormData(prev => {
                          const next = { ...prev, lokasiGoogleMaps: value };
                          const parsed = parseLatLngFromUrl(value);
                          // Jika parsing URL/teks sukses, timpa latitude/longitude dengan nilai baru.
                          if (parsed) {
                            next.latitude = parsed.lat;
                            next.longitude = parsed.lng;
                          } else if (!value) {
                            // Jika URL dikosongkan:
                            // - untuk mode edit: kembalikan ke nilai default dari DB (editingOutlet)
                            // - untuk mode tambah baru: kosongkan koordinat
                            if (editingOutlet) {
                              next.latitude = editingOutlet.latitude;
                              next.longitude = editingOutlet.longitude;
                            } else {
                              next.latitude = "";
                              next.longitude = "";
                            }
                          }
                          return next;
                        });
                      }}
                      placeholder="https://maps.google.com/?q=lat,lng"
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      // URL wajib diisi hanya jika latitude/longitude masih kosong.
                      // Jika lat & long sudah terisi (misalnya dari data lama),
                      // user boleh menyimpan tanpa mengisi ulang URL.
                      required={
                        !formData.latitude && !formData.longitude
                      }
                    />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                      <div>
                        <label className="block text-xs font-medium text-[#7a8190] mb-1">Latitude</label>
                        <input
                          type="text"
                          value={formData.latitude}
                          placeholder="Otomatis dari URL Maps"
                          readOnly
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg bg-gray-50 text-gray-700 cursor-not-allowed"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#7a8190] mb-1">Longitude</label>
                        <input
                          type="text"
                          value={formData.longitude}
                          placeholder="Otomatis dari URL Maps"
                          readOnly
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg bg-gray-50 text-gray-700 cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Alamat Outlet */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <MapPinIcon className="w-4 h-4 inline mr-2" />
                      Alamat Outlet *
                    </label>
                    <textarea
                      value={formData.alamatOutlet}
                      onChange={(e) => setFormData(prev => ({ ...prev, alamatOutlet: e.target.value }))}
                      placeholder="Masukkan alamat lengkap outlet..."
                      rows={3}
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Alamat Rumah Penjaga */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <HomeIcon className="w-4 h-4 inline mr-2" />
                      Alamat Rumah Penjaga *
                    </label>
                    <textarea
                      value={formData.alamatRumahPenjaga}
                      onChange={(e) => setFormData(prev => ({ ...prev, alamatRumahPenjaga: e.target.value }))}
                      placeholder="Masukkan alamat rumah penjaga..."
                      rows={3}
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      required
                    />
                  </div>

                  {/* Nama Pemilik Outlet */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[#1d2430] mb-2">
                      <UserIcon className="w-4 h-4 inline mr-2" />
                      Nama Pemilik Outlet * (Bisa lebih dari 1)
                    </label>
                    <div className="space-y-2">
                      {formData.namaPemilik.map((pemilik, index) => (
                        <div key={index} className="flex flex-col md:flex-row gap-2">
                          <input
                            type="text"
                            value={pemilik}
                            onChange={(e) => handlePemilikChange(index, e.target.value)}
                            placeholder={`Pemilik ${index + 1}...`}
                            className="flex-1 px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                            required={!editingOutlet}
                          />
                          <input
                            type="tel"
                            value={formData.waPemilik[index] || ""}
                            onChange={(e) => handlePemilikWaChange(index, formatWa(e.target.value))}
                            onFocus={() => {
                              setFormData(prev => {
                                const next = { ...prev };
                                const current = next.waPemilik[index] || "";
                                if (!current) {
                                  next.waPemilik = next.waPemilik.map((wa, i) =>
                                    i === index ? "+62" : (wa || "")
                                  );
                                }
                                return next;
                              });
                            }}
                            placeholder="No. WA Pemilik"
                            className="flex-1 px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                            required={!editingOutlet}
                          />
                          {formData.namaPemilik.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePemilik(index)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                            >
                              <XIcon className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={handleAddPemilik}
                        className="flex items-center gap-2 text-[#1283e3] hover:text-[#0f6bb8] text-sm"
                      >
                        <PlusIcon className="w-4 h-4" />
                        <span>Tambah Pemilik</span>
                      </button>
                    </div>
                  </div>

                  {/* Section Akun Penjaga Outlet */}
                  <div className="md:col-span-2 border-t border-[#e6eef7] pt-4 mt-2">
                    <h4 className="text-sm font-semibold text-[#1d2430] mb-3">Akun Penjaga Outlet</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Username Penjaga</label>
                        <input
                          type="text"
                          value={formData.akunPenjagaUsername}
                          onChange={(e) => setFormData(prev => ({ ...prev, akunPenjagaUsername: e.target.value }))}
                          placeholder="username penjaga"
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                          required={!editingOutlet}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Nama Lengkap (Akun)</label>
                        <input
                          type="text"
                          value={formData.akunPenjagaFullName}
                          onChange={(e) => setFormData(prev => ({ ...prev, akunPenjagaFullName: e.target.value }))}
                          placeholder="Nama lengkap penjaga untuk akun"
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                          required={!editingOutlet}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Email Penjaga</label>
                        <input
                          type="email"
                          value={formData.akunPenjagaEmail}
                          onChange={(e) => setFormData(prev => ({ ...prev, akunPenjagaEmail: e.target.value }))}
                          placeholder="Email penjaga (opsional)"
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                          required={!editingOutlet}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">No. WA Penjaga (Akun)</label>
                        <input
                          type="tel"
                          value={formData.akunPenjagaPhone}
                          onChange={(e) => setFormData(prev => ({ ...prev, akunPenjagaPhone: formatWa(e.target.value) }))}
                          onFocus={() => {
                            setFormData(prev => ({
                              ...prev,
                              akunPenjagaPhone: prev.akunPenjagaPhone || "+62",
                            }));
                          }}
                          placeholder="No. WA untuk akun penjaga"
                          className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                          required={!editingOutlet}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Password Akun Penjaga</label>
                        <div className="relative">
                          <input
                            type={showKeeperPassword ? "text" : "password"}
                            value={formData.akunPenjagaPassword}
                            onChange={(e) => setFormData(prev => ({ ...prev, akunPenjagaPassword: e.target.value }))}
                            placeholder={editingOutlet ? "Password Akun Penjaga Baru" : "Password akun penjaga"}
                            className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent pr-16"
                            required={!editingOutlet}
                          />
                          <button
                            type="button"
                            onClick={() => setShowKeeperPassword(prev => !prev)}
                            className="absolute inset-y-0 right-3 my-auto text-xs font-medium text-[#1283e3] hover:text-[#0f6bb8]"
                          >
                            {showKeeperPassword ? "Sembunyikan" : "Tampilkan"}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={handleSetDefaultKeeperPassword}
                          className="mt-1 text-[11px] font-bold text-[#1283e3] hover:text-[#0f6bb8] underline uppercase tracking-tight"
                        >
                          Gunakan Password Default
                        </button>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-[#1d2430] mb-1">Konfirmasi Password Akun Penjaga</label>
                        <div className="relative">
                          <input
                            type={showKeeperPasswordConfirm ? "text" : "password"}
                            value={(formData as any).akunPenjagaPasswordConfirm || ""}
                            onChange={(e) => {
                              setPasswordError("");
                              setFormData(prev => ({ ...(prev as any), akunPenjagaPasswordConfirm: e.target.value }));
                            }}
                            placeholder={editingOutlet ? "Konfirmasi Password Akun Penjaga Baru" : "Ulangi password akun penjaga"}
                            className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent pr-16"
                            required={!editingOutlet}
                          />
                          <button
                            type="button"
                            onClick={() => setShowKeeperPasswordConfirm(prev => !prev)}
                            className="absolute inset-y-0 right-3 my-auto text-xs font-medium text-[#1283e3] hover:text-[#0f6bb8]"
                          >
                            {showKeeperPasswordConfirm ? "Sembunyikan" : "Tampilkan"}
                          </button>
                        </div>
                        {passwordError && (
                          <p className="mt-1 text-sm text-red-600">{passwordError}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form Actions */}
                <div className="flex justify-end gap-3 pt-4 border-t border-[#e6eef7]">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f8fafc] transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-2 bg-[#1283e3] text-white px-4 py-2 rounded-lg hover:bg-[#0f6bb8] transition-colors"
                  >
                    <SaveIcon className="w-4 h-4" />
                    <span>{editingOutlet ? "Update" : "Simpan"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </>
      )}

      {/* Modal Lihat Jumlah Outlet */}
      {isLimitModalOpen && (
        <>
          <div className="fixed inset-0 z-50 bg-black/30" onClick={() => setIsLimitModalOpen(false)} />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-2xl w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#e6eef7] flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#1d2430]">
                  Lihat Limit Jumlah Outlet
                </h3>
                <button
                  onClick={() => setIsLimitModalOpen(false)}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-[#f8fafc]">
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">NO.</th>
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">NAMA ROLE</th>
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">KUOTA (LIMIT)</th>
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">TOTAL TERDAFTAR</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="hover:bg-[#f8fafc]">
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">1</td>
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">Outlet</td>
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">200</td>
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm font-semibold text-[#1d2430]">{outlets.length}</td>
                      </tr>
                      <tr className="bg-[#f8fafc] font-semibold">
                        <td colSpan={3} className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430] text-right">
                          JUMLAH TOTAL OUTLET TERDAFTAR:
                        </td>
                        <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1283e3] font-bold">
                          {outlets.length}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="mt-4 text-xs text-[#7a8190] italic">
                  * Masukkan angka 0 jika ingin kuota tidak terbatas (unlimited).
                </p>

                <div className="flex justify-end mt-6">
                  <button
                    onClick={() => setIsLimitModalOpen(false)}
                    className="px-6 py-2 bg-[#1283e3] text-white rounded-lg hover:bg-[#0f6bb8] transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
