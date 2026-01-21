"use client";

import { useEffect, useRef, useState } from "react";

type Supplier = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
};


type CountryPhone = {
  code: string;       
  dialCode: string;   
  label: string;      
};

const COUNTRY_PHONES: CountryPhone[] = [
  { code: "ID", dialCode: "+62", label: "Indonesia" },
  { code: "SG", dialCode: "+65", label: "Singapore" },
  { code: "US", dialCode: "+1", label: "United States" },
  { code: "MY", dialCode: "+60", label: "Malaysia" },
  { code: "PH", dialCode: "+63", label: "Philippines" },
  { code: "TH", dialCode: "+66", label: "Thailand" },
  { code: "VN", dialCode: "+84", label: "Vietnam" },
  { code: "BN", dialCode: "+673", label: "Brunei" },
  { code: "KH", dialCode: "+855", label: "Cambodia" },
  { code: "LA", dialCode: "+856", label: "Laos" },
  { code: "MM", dialCode: "+95", label: "Myanmar" },
];

function formatPhoneForDisplay(phone: string | null) {
  if (!phone) return "-";

  const match = COUNTRY_PHONES.find((c) =>
    phone.startsWith(c.dialCode)
  );

  if (!match) return phone;

  const number = phone.replace(match.dialCode, "");

  return `${match.dialCode} ${number}`;
}

export default function KelolaSupplierPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [formSubmitting, setFormSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState<string>("");
  const [country, setCountry] = useState<CountryPhone>(COUNTRY_PHONES[0]);
  const [phone, setPhone] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [address, setAddress] = useState<string>("");
  const fullEmail = `${email}@gmail.com`;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const [confirmIds, setConfirmIds] = useState<string[]>([]);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const allSelected = suppliers.length > 0 && selectedIds.length === suppliers.length;
  const someSelected = selectedIds.length > 0 && selectedIds.length < suppliers.length;
  const bulkButtonLabel =
    selectedIds.length === 0
      ? "Hapus Semua"
      : allSelected
      ? "Hapus Semua"
      : "Hapus Data Terpilih";

  useEffect(() => {
    if (!selectAllRef.current) return;
    selectAllRef.current.indeterminate = someSelected;
  }, [someSelected]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value;

    // buang spasi & non-digit
    value = value.replace(/\D/g, "");

    // buang leading 0
    if (value.startsWith("0")) {
      value = value.slice(1);
    }

    // kalau user paste +62xxxx / 62xxxx
    const dial = country.dialCode.replace("+", "");
    if (value.startsWith(dial)) {
      value = value.slice(dial.length);
    }

    setPhone(value);
  };

  const parsePhoneFromDB = (phone: string | null) => {
    if (!phone) return { country: COUNTRY_PHONES[0], number: "" };

    const found = COUNTRY_PHONES.find((c) => phone.startsWith(c.dialCode));

    if (!found) return { country: COUNTRY_PHONES[0], number: "" };

    return {
      country: found,
      number: phone.replace(found.dialCode, "").replace(/\D/g, ""),
    };
  };

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/warehouse/supplier-manage");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json();
      const data = Array.isArray(json?.data) ? json.data : [];
      setSuppliers(data);
    } catch (err: any) {
      setError("Gagal memuat data supplier");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const handleEdit = (supplier: Supplier) => {
    const parsed = parsePhoneFromDB(supplier.phone);

    let emailUsername = "";
    if (supplier.email) {
      emailUsername = supplier.email.replace(/@gmail\.com$/, "");
    }

    setEditingSupplier(supplier);
    setName(supplier.name || "");
    setCountry(parsed.country);
    setPhone(parsed.number);
    setEmail(emailUsername);
    setAddress(supplier.address || "");
    setFormError(null);
    setShowForm(true);
  };

  const deleteSuppliersByIds = async (ids: string[]) => {
    if (!ids.length) return;
    try {
      const remaining: Supplier[] = [];

      for (const supplier of suppliers) {
        if (!ids.includes(supplier.id)) {
          remaining.push(supplier);
          continue;
        }

        try {
          const res = await fetch("/api/warehouse/supplier-manage", {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ id: supplier.id }),
          });

          const json = await res.json().catch(() => null);
          if (!res.ok || json?.success === false) {
            console.error(
              "Gagal menghapus supplier",
              json?.message || `HTTP ${res.status}`
            );
            remaining.push(supplier);
          }
        } catch (err) {
          console.error("Error menghapus supplier", err);
          remaining.push(supplier);
        }
      }

      setSuppliers(remaining);
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } catch (err) {
      console.error("Error delete supplier", err);
      alert("Terjadi kesalahan saat menghapus data");
    }
  };

  const handleToggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      if (checked) {
        if (prev.includes(id)) return prev;
        return [...prev, id];
      }
      return prev.filter((x) => x !== id);
    });
  };

  const handleToggleSelectAll = (checked: boolean) => {
    if (!suppliers.length) return;
    setSelectedIds(checked ? suppliers.map((s) => s.id) : []);
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    await deleteSuppliersByIds(selectedIds);
    setSelectedIds([]);
  };

  const handleBulkButtonClick = () => {
    if (selectedIds.length === 0) return;
    setConfirmIds(selectedIds);
    setShowBulkConfirm(true);
  };

  const handleRowDeleteClick = (supplierId: string) => {
    setConfirmIds([supplierId]);
    setShowBulkConfirm(true);
  };

  const resetForm = () => {
    setName("");
    setPhone("");
    setEmail("");
    setAddress("");
    setFormError(null);
    setEditingSupplier(null);
  };

  const handleSubmitForm = async () => {
    if (!name.trim()) {
      setFormError("Nama supplier wajib diisi");
      return;
    }

    if (email.includes("@")) {
      setFormError("Email tidak boleh mengandung domain");
      return;
    }

    if (email.includes(" ")) {
      setFormError("Email tidak boleh mengandung spasi");
      return;
    }

    try {
      setFormSubmitting(true);
      setFormError(null);

      const payload = {
        name: name.trim(),
        phone: phone ? `${country.dialCode}${phone}` : null,
        email: email.trim() ? `${email.trim()}@gmail.com` : null,
        address: address.trim() || null,
      };

      const isEdit = !!editingSupplier;

      const res = await fetch("/api/warehouse/supplier-manage", {
        method: isEdit ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          isEdit
            ? {
                id: editingSupplier?.id,
                ...payload,
              }
            : payload
        ),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `HTTP ${res.status}`);
      }

      const saved: Supplier | null = json?.data || null;
      if (saved) {
        setSuppliers((prev) =>
          isEdit
            ? prev.map((s) => (s.id === saved.id ? saved : s))
            : [saved, ...prev]
        );
      }

      resetForm();
      setShowForm(false);
    } catch (err) {
      console.error("Gagal menyimpan supplier", err);
      setFormError("Gagal menyimpan supplier");
    } finally {
      setFormSubmitting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="px-4 py-3 border-gray-200 flex items-center justify-between">
        <h1 className="text-base sm:text-lg font-semibold text-gray-800"></h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBulkButtonClick}
            disabled={selectedIds.length === 0}
            className={`inline-flex items-center px-3 py-1.5 rounded-md border text-xs sm:text-sm font-semibold transition-colors
              ${selectedIds.length === 0
                ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed"
                : "bg-red-50 text-red-600 border-red-200 hover:bg-red-100 cursor-pointer"
              }
            `}
          >
            {bulkButtonLabel}
          </button>
          <button
            type="button"
            className="inline-flex items-center px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
          >
            + Supplier
          </button>
        </div>
      </div>

      <div className="max-w-full mx-auto bg-white rounded-lg shadow border border-gray-200">
        <div className="p-3 sm:p-4">
          {error && (
            <div className="mb-3 text-sm text-red-600 bg-red-50 p-2 rounded">
              {error}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-3 text-center font-semibold text-gray-700 uppercase tracking-wider">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      className="h-4 w-4 text-blue-600 border-gray-300 rounded cursor-pointer"
                      checked={allSelected}
                      onChange={(e) => handleToggleSelectAll(e.target.checked)}
                    />
                  </th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">Nama</th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">No. Telp</th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">Email</th>
                  <th className="px-3 py-3 text-left font-semibold text-gray-700 uppercase tracking-wider">Alamat</th>
                  <th className="px-3 py-3 text-center font-semibold text-gray-700 uppercase tracking-wider">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-4 text-center text-gray-500 text-sm"
                    >
                      Memuat data supplier...
                    </td>
                  </tr>
                )}
                {!loading &&
                  suppliers.map((supplier) => (
                    <tr key={supplier.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 align-top text-center">
                        <input
                          type="checkbox"
                          className="h-4 w-4 text-blue-600 border-gray-300 rounded cursor-pointer"
                          checked={selectedIds.includes(supplier.id)}
                          onChange={(e) => handleToggleSelect(supplier.id, e.target.checked)}
                        />
                      </td>
                      <td className="px-3 py-2 align-top text-black">
                        {supplier.name}
                      </td>
                      <td className="px-3 py-2 align-top text-black whitespace-nowrap">
                        {formatPhoneForDisplay(supplier.phone) || "-"}
                      </td>
                      <td className="px-3 py-2 align-top text-black">
                        {supplier.email || "-"}
                      </td>
                      <td className="px-3 py-2 align-top text-black">
                        {supplier.address || "-"}
                      </td>
                      <td className="px-3 py-2 align-top text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            className="inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded  text-blue-600 hover:bg-blue-50 mr-2"
                            onClick={() => handleEdit(supplier)}
                          >
                            <svg aria-hidden="true"
                              xmlns="http://www.w3.org/2000/svg"
                              width="28"
                              height="28"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#000000"
                              stroke-width="1"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            >
                              <path d="M7 7h-1a2 2 0 0 0 -2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2 -2v-1" />
                              <path d="M20.385 6.585a2.1 2.1 0 0 0 -2.97 -2.97l-8.415 8.385v3h3l8.385 -8.415z" />
                              <path d="M16 5l3 3" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            className="inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded text-red-600 hover:bg-red-50"
                            onClick={() => handleRowDeleteClick(supplier.id)}
                          >
                            <svg aria-hidden="true"
                              xmlns="http://www.w3.org/2000/svg"
                              width="28"
                              height="28"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#000000"
                              stroke-width="1"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            >
                              <path d="M4 7l16 0" />
                              <path d="M10 11l0 6" />
                              <path d="M14 11l0 6" />
                              <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
                              <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                {!loading && suppliers.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-6 text-center text-gray-500 text-sm"
                    >
                      Belum ada data supplier.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {showBulkConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-sm mx-4 p-5">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 text-center">
              {confirmIds.length === suppliers.length
                ? "Yakin ingin hapus semua data?"
                : confirmIds.length === 1
                ? "Yakin ingin hapus data ini?"
                : `Yakin ingin hapus data terpilih (${confirmIds.length})?`}
            </h2>
            <div className="flex justify-between gap-3 mt-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50"
                onClick={() => {
                  setShowBulkConfirm(false);
                  setConfirmIds([]);
                }}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold"
                onClick={async () => {
                  if (confirmIds.length === 0) return;
                  await deleteSuppliersByIds(confirmIds);
                  if (confirmIds.length === selectedIds.length) {
                    setSelectedIds([]);
                  }
                  setConfirmIds([]);
                  setShowBulkConfirm(false);
                }}
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-md mx-4">
            <div className="px-4 py-3 flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-semibold text-gray-800">
                {editingSupplier ? "Edit Supplier" : "Tambah Supplier"}
              </h2>
              <button
                type="button"
                className="text-gray-500 hover:text-gray-700 text-xl leading-none"
                onClick={() => {
                  if (!formSubmitting) {
                    setShowForm(false);
                  }
                }}
              >
                ×
              </button>
            </div>
            <div className="px-4 py-3 space-y-3">
              {formError && (
                <div className="text-xs sm:text-sm text-red-600">
                  {formError}
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  Nama Supplier
                </label>
                <input
                  type="text"
                  className="w-full border border-gray-300 rounded-md text-black px-2 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={formSubmitting}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  No. Telepon
                </label>
                <div className="flex">
                  <select
                    className="border border-gray-300 rounded-l-md text-black bg-gray-100 text-sm px-3 focus:outline-none"
                    value={country.code}
                    onChange={(e) => {
                      const found = COUNTRY_PHONES.find((c) => c.code === e.target.value);
                      setCountry(found ?? COUNTRY_PHONES[0]);
                    }}
                    disabled={formSubmitting}
                  >
                    {COUNTRY_PHONES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label} ({c.dialCode})
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    inputMode="numeric"
                    className="w-full border border-gray-300 text-black rounded-r-md pl-3 py-1.5 text-sm focus:ring-2 transition-all outline-none focus:ring-blue-500/20 focus:border-blue-500"
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="8123456789"
                    disabled={formSubmitting}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  Email
                </label>
                <div className="flex">
                  <input
                    type="text"
                    className="w-full border border-gray-300 text-black rounded-l-md px-3 py-1.5 text-sm focus:ring-2 transition-all outline-none focus:ring-blue-500/20 focus:border-blue-500"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama"
                    disabled={formSubmitting}
                  />
                  <div className="border border-l-0 border-gray-300 bg-gray-100 text-gray-700 px-3 flex items-center text-sm rounded-r-md">
                    @gmail.com
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-medium text-gray-700">
                  Alamat
                </label>
                <textarea
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl text-black px-4 py-2.5 text-sm transition-all focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none min-h-[100px] resize-none"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  disabled={formSubmitting}
                />
              </div>
            </div>
            <div className="px-4 py-3 flex justify-end gap-2">
              <button
                type="button"
                className="px-3 py-1.5 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50"
                onClick={() => {
                  if (!formSubmitting) {
                    setShowForm(false);
                  }
                }}
                disabled={formSubmitting}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={handleSubmitForm}
                disabled={formSubmitting}
              >
                {formSubmitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Proses...
                  </span>
                ) : (
                  editingSupplier ? "Update Supplier" : "Simpan Supplier"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}