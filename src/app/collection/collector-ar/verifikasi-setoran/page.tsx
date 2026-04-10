
"use client";
import React, { useState } from "react";

type Setoran = {
  id: string;
  outlet: string;
  dateText: string;
  omzet: number;
  tagihan: number;
  status: 1 | 2 | 3;
  kasKeluarDetail: Array<{ keterangan: string; jumlah: number }>;
  buktiTransfer?: string;
};

const sharedDummySetoran: Setoran[] = [
  {
    id: "C-CB-027-26-03-26-000001",
    outlet: "DAWA Sudirman",
    dateText: "10/4/2026, 10.54.50",
    omzet: 1200000,
    tagihan: 950000,
    status: 1,
    kasKeluarDetail: [
      { keterangan: "Operasional", jumlah: 150000 },
      { keterangan: "Transport", jumlah: 100000 },
    ],
  },
  {
    id: "C-CB-027-26-03-26-000002",
    outlet: "DAWA Kemang",
    dateText: "10/4/2026, 09.20.10",
    omzet: 900000,
    tagihan: 780000,
    status: 2,
    kasKeluarDetail: [{ keterangan: "ATK", jumlah: 120000 }],
  },
];


export default function VerifikasiSetoranPage() {
  const [setoranList, setSetoranList] = useState<Setoran[]>(sharedDummySetoran);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [confirmType, setConfirmType] = useState<"verif1" | "verif2" | null>(null);
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [uploadId, setUploadId] = useState<string | null>(null);

  // Handler untuk verifikasi 1
  const handleVerif1 = (id: string) => {
    setConfirmId(id);
    setConfirmType("verif1");
  };

  // Handler untuk verifikasi 2
  const handleVerif2 = (id: string) => {
    setConfirmId(id);
    setConfirmType("verif2");
  };

  // Konfirmasi pop up
  const handleConfirm = () => {
    if (!confirmId || !confirmType) return;
    setSetoranList((prev) =>
      prev.map((item) =>
        item.id === confirmId
          ? {
              ...item,
              status: confirmType === "verif1" ? 2 : 3,
            }
          : item
      )
    );
    setConfirmId(null);
    setConfirmType(null);
  };

  // Upload bukti transfer (hanya simpan nama file, status tetap 2 sampai verif)
  const handleUploadBukti = (id: string, file: File) => {
    setSetoranList((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, buktiTransfer: file.name } : item
      )
    );
    setUploadId(null);
    setBuktiFile(null);
  };

  // Handler untuk setor & verif (hanya bisa jika sudah upload bukti)
  const handleSetorVerif = (id: string) => {
    setSetoranList((prev) =>
      prev.map((item) =>
        item.id === id && item.buktiTransfer ? { ...item, status: 3 } : item
      )
    );
    setConfirmId(null);
    setConfirmType(null);
  };

  // Render
  return (
    <div className="flex flex-col md:flex-row gap-6 p-4">
      {/* Verifikasi 1 */}
      <div className="flex-1 bg-yellow-50 rounded-xl p-4 border border-yellow-200">
        <h2 className="font-bold text-lg mb-4 text-yellow-800 flex items-center gap-2">
          <span>⏰</span> Verifikasi 1 (Menunggu Diterima)
        </h2>
        {setoranList.filter((s) => s.status === 1).length === 0 && (
          <div className="text-gray-400 italic">Tidak ada setoran menunggu verifikasi.</div>
        )}
        {setoranList
          .filter((s) => s.status === 1)
          .map((s) => (
            <div key={s.id} className="bg-white rounded-lg shadow p-4 mb-4 border border-yellow-100">
              <div className="font-bold text-md mb-1">
                {s.id} - {s.outlet}
              </div>
              <div className="text-xs text-gray-500 mb-2">
                {s.dateText}
              </div>
              <div className="mb-2">
                <div className="text-sm font-semibold">Omzet Cash: <span className="font-normal">Rp {s.omzet.toLocaleString("id-ID")}</span></div>
                <div className="text-sm font-semibold">Kas Keluar:</div>
                <ul className="ml-4 text-xs text-rose-700">
                  {s.kasKeluarDetail.length === 0 ? (
                    <li>- Tidak ada pengeluaran -</li>
                  ) : (
                    s.kasKeluarDetail.map((k: { keterangan: string; jumlah: number }, i: number) => (
                      <li key={i}>
                        • {k.keterangan} (Rp {k.jumlah.toLocaleString("id-ID")})
                      </li>
                    ))
                  )}
                </ul>
              </div>
              <div className="text-sm font-semibold mb-2">
                Tagihan Setoran: <span className="text-teal-700 font-bold text-lg">Rp {s.tagihan.toLocaleString("id-ID")}</span>
              </div>
              <button
                className="bg-yellow-600 hover:bg-yellow-700 text-white px-4 py-2 rounded font-semibold"
                onClick={() => handleVerif1(s.id)}
              >
                Terima Uang
              </button>
            </div>
          ))}
      </div>
      {/* Verifikasi 2 */}
      <div className="flex-1 bg-gradient-to-br from-blue-100 to-blue-50 rounded-2xl p-6 border border-blue-200 shadow-lg">
        <h2 className="font-extrabold text-2xl mb-6 text-blue-900 flex items-center gap-3 tracking-tight">
          <span className="text-3xl">💸</span> Verifikasi 2 (Setor ke Finance)
        </h2>
        {setoranList.filter((s) => s.status === 2).length === 0 && (
          <div className="text-gray-400 italic text-center py-8">Tidak ada setoran menunggu setor ke finance.</div>
        )}
        <div className="space-y-6">
        {setoranList
          .filter((s) => s.status === 2)
          .map((s) => (
            <div key={s.id} className="bg-white/80 rounded-2xl shadow-xl p-6 mb-2 border border-blue-100 flex flex-col md:flex-row md:items-center gap-6 transition-all hover:shadow-2xl">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <span className="inline-block bg-blue-200 text-blue-800 rounded-full px-3 py-1 text-xs font-bold">{s.id}</span>
                  <span className="font-bold text-lg text-blue-900">{s.outlet}</span>
                </div>
                <div className="text-xs text-gray-500 mb-2">
                  {s.dateText}
                </div>
                <div className="mb-2 flex flex-wrap gap-4">
                  <div className="text-sm font-semibold">Tagihan Setoran: <span className="text-teal-700 font-bold text-lg">Rp {s.tagihan.toLocaleString("id-ID")}</span></div>
                  <div className="text-sm font-semibold flex items-center gap-2">
                    Bukti Transfer:
                    {s.buktiTransfer ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-semibold border border-green-300">
                        <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                        {s.buktiTransfer}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-semibold border border-red-300">
                        <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                        Belum Upload
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-3 min-w-[180px] items-end">
                <button
                  className={`w-full px-5 py-2 rounded-lg font-bold text-white shadow transition-all text-base ${!s.buktiTransfer ? 'bg-gray-300 cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-teal-500 hover:from-blue-700 hover:to-teal-600'}`}
                  onClick={() => s.buktiTransfer ? handleSetorVerif(s.id) : undefined}
                  disabled={!s.buktiTransfer}
                >
                  Setor & Verif
                </button>
                <button
                  className="w-full px-5 py-2 rounded-lg font-bold text-blue-700 border-2 border-blue-300 bg-white hover:bg-blue-50 transition-all"
                  onClick={() => setUploadId(s.id)}
                >
                  {s.buktiTransfer ? 'Ganti Bukti' : 'Upload Bukti Transfer'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Pop up konfirmasi */}
      {confirmId && confirmType && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full">
            <div className="font-bold text-lg mb-2">Konfirmasi Verifikasi</div>
            <div className="mb-4 text-gray-700">
              Apakah Anda yakin data sudah benar?<br />
              Apakah Anda yakin kas keluarnya hanya segini saja?
            </div>
            <div className="flex gap-3 justify-end">
              <button
                className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 font-semibold"
                onClick={() => {
                  setConfirmId(null);
                  setConfirmType(null);
                }}
              >
                Batal
              </button>
              <button
                className="px-4 py-2 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700"
                onClick={handleConfirm}
              >
                Ya, Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Upload bukti transfer */}
      {uploadId && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full animate-fadeIn">
            <div className="font-extrabold text-xl mb-4 text-blue-900 flex items-center gap-2">
              <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.586-6.586a2 2 0 10-2.828-2.828z" /></svg>
              Upload Bukti Transfer
            </div>
            <label className="block w-full cursor-pointer border-2 border-dashed border-blue-300 rounded-xl p-6 text-center hover:bg-blue-50 transition-all">
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => setBuktiFile(e.target.files?.[0] || null)}
              />
              <span className="text-blue-700 font-semibold text-base">
                {buktiFile ? buktiFile.name : 'Pilih file gambar/pdf'}
              </span>
              <div className="mt-2 text-xs text-gray-500">Format: jpg, png, pdf. Maks 2MB.</div>
            </label>
            <div className="flex gap-3 justify-end mt-6">
              <button
                className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 font-semibold text-gray-700"
                onClick={() => {
                  setUploadId(null);
                  setBuktiFile(null);
                }}
              >
                Batal
              </button>
              <button
                className={`px-4 py-2 rounded-lg font-bold text-white transition-all ${!buktiFile ? 'bg-gray-300 cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-teal-500 hover:from-blue-700 hover:to-teal-600'}`}
                disabled={!buktiFile}
                onClick={() => {
                  if (buktiFile) handleUploadBukti(uploadId, buktiFile);
                }}
              >
                Upload & Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
