"use client";
import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import { useRouter } from "next/navigation";
import { ArrowLeft, Upload, FileDown, CheckCircle, AlertCircle, Loader2 } from "lucide-react";

interface ParsedRow {
    Tanggal: string | number;
    "Kode Barang": string;
    "Nama Barang": string;
    Satuan: string;
    Qty: number;
    "Harga Satuan": number;
    "Harga Total": number;
    "Biaya Pengiriman"?: number;
    Keterangan: string;
}

interface ImportedTransactionGroup {
    date: string;
    buyer_type: "OUTLET" | "GENERAL";
    buyer_name: string;
    outlet_id: string | null;
    items: {
        item_id: string;
        qty: number;
        unit_price: number;
        name: string;
    }[];
    totalAmount: number;
    shipping_cost?: number;
    status?: "pending" | "success" | "error";
    errorMessage?: string;
}

export default function BulkImportPage() {
    const router = useRouter();
    const [file, setFile] = useState<File | null>(null);
    const [dataPreview, setDataPreview] = useState<ParsedRow[]>([]);
    const [importGroups, setImportGroups] = useState<ImportedTransactionGroup[]>([]);
    const [isParsing, setIsParsing] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [progress, setProgress] = useState(0);
    const [appAlert, setAppAlert] = useState<{
        title: string;
        message: string;
        type: "success" | "error" | "warning";
    } | null>(null);

    const [outlets, setOutlets] = useState<any[]>([]);
    const [dbItems, setDbItems] = useState<any[]>([]);
    const [bankAccounts, setBankAccounts] = useState<any[]>([]);

    useEffect(() => {
        fetch("/api/outlet?page=1&limit=500")
            .then((res) => res.json())
            .then((json) => setOutlets(json?.data || []))
            .catch((err) => console.error(err));

        fetch("/api/warehouse/safety-stock")
            .then((res) => res.json())
            .then((json) => setDbItems(json?.data || []))
            .catch((err) => console.error(err));

        fetch("/api/warehouse/wh-sale-bank-acc")
            .then((res) => res.json())
            .then((json) => setBankAccounts(json?.data || []))
            .catch((err) => console.error(err));
    }, []);

    const downloadTemplate = async () => {
        try {
            const ExcelJS = (await import("exceljs")).default;
            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet("Template_Import");

            sheet.columns = [
                { header: "Tanggal", key: "tanggal", width: 15 },
                { header: "Kode Barang", key: "kode", width: 15 },
                { header: "Nama Barang", key: "nama", width: 30 },
                { header: "Satuan", key: "satuan", width: 10 },
                { header: "Qty", key: "qty", width: 10 },
                { header: "Harga Satuan", key: "harga", width: 15 },
                { header: "Harga Total", key: "total", width: 15 },
                { header: "Biaya Pengiriman", key: "shipping", width: 20 },
                { header: "Keterangan", key: "keterangan", width: 25 },
            ];

            // Styling Header
            const headerRow = sheet.getRow(1);
            headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
            headerRow.alignment = { vertical: "middle", horizontal: "center" };
            headerRow.height = 30;

            headerRow.eachCell((cell) => {
                cell.fill = {
                    type: "pattern",
                    pattern: "solid",
                    fgColor: { argb: "FF1283E3" } // Brand primary color
                };
                cell.border = {
                    top: { style: "thin", color: { argb: "FFCCCCCC" } },
                    left: { style: "thin", color: { argb: "FFCCCCCC" } },
                    bottom: { style: "thin", color: { argb: "FFCCCCCC" } },
                    right: { style: "thin", color: { argb: "FFCCCCCC" } }
                };
            });

            // Add sample rows
            sheet.addRow({
                tanggal: "2024-02-01",
                kode: "B-001",
                nama: "Bunga Lawang",
                satuan: "gr",
                qty: 5,
                harga: 96,
                total: 480,
                shipping: 15000,
                keterangan: "Testing Nawatara",
            });
            sheet.addRow({
                tanggal: "2024-02-01",
                kode: "B-002",
                nama: "Barang Dua",
                satuan: "Pcs",
                qty: 5,
                harga: 5000,
                total: 25000,
                keterangan: "PEMBELI UMUM B",
            });

            // Format data rows
            const totalRows = sheet.rowCount;
            for (let i = 2; i <= totalRows; i++) {
                const row = sheet.getRow(i);
                row.height = 20;
                row.eachCell((cell, colNumber) => {
                    cell.border = {
                        top: { style: "thin", color: { argb: "FFDDDDDD" } },
                        left: { style: "thin", color: { argb: "FFDDDDDD" } },
                        bottom: { style: "thin", color: { argb: "FFDDDDDD" } },
                        right: { style: "thin", color: { argb: "FFDDDDDD" } }
                    };
                    // Alignments
                    if ([1, 2, 4].includes(colNumber)) { // Tanggal, Kode, Satuan
                        cell.alignment = { horizontal: "center", vertical: "middle" };
                    } else if ([5, 6, 7, 8].includes(colNumber)) { // QTY, Harga, Total, Shipping
                        cell.alignment = { horizontal: "right", vertical: "middle" };
                        // Number format for Harga & Total
                        if ([6, 7, 8].includes(colNumber)) {
                            cell.numFmt = '#,##0';
                        }
                    } else {
                        cell.alignment = { vertical: "middle" };
                    }
                });

                // Alternate row background
                if (i % 2 === 0) {
                    row.eachCell((cell) => {
                        cell.fill = {
                            type: "pattern",
                            pattern: "solid",
                            fgColor: { argb: "FFF9FAFB" } // light gray 50
                        };
                    });
                }
            }

            // Generate buffer
            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "Template_Import_Transaksi.xlsx";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Error generating template:", error);
            alert("Terjadi kesalahan saat membuat template Excel. Silakan coba lagi.");
        }
    };

    const parseExcelDate = (excelDate: string | number) => {
        if (!excelDate) return new Date().toISOString();

        let y: number, m: number, d: number;

        if (typeof excelDate === "number") {
            const parsed = XLSX.SSF.parse_date_code(excelDate);
            y = parsed.y;
            m = parsed.m - 1;
            d = parsed.d;
        } else {
            const date = new Date(excelDate);
            y = date.getFullYear();
            m = date.getMonth();
            d = date.getDate();
        }

        // PERBAIKAN BUG TANGGAL MUNDUR:
        // Set ke jam 1:00:00 UTC (Sama persis dengan jam 08:00 Pagi WIB)
        // Memastikan record di Riwayat baik server Vercel (UTC) maupun User (WIB) membaca HARI YANG SAMA persis.
        return new Date(Date.UTC(y, m, d, 1, 0, 0)).toISOString();
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (files && files[0]) {
            setFile(files[0]);
            setIsParsing(true);
            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const data = new Uint8Array(event.target?.result as ArrayBuffer);
                    const workbook = XLSX.read(data, { type: "array" });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];
                    const jsonData = XLSX.utils.sheet_to_json<ParsedRow>(worksheet);

                    setDataPreview(jsonData);
                    processPreviewData(jsonData);
                } catch (error) {
                    console.error("Error parsing file:", error);
                    alert("Gagal membaca file excel. Pastikan format sesuai template.");
                } finally {
                    setIsParsing(false);
                }
            };
            reader.readAsArrayBuffer(files[0]);
        }
    };

    const processPreviewData = (rows: ParsedRow[]) => {
        const groupsMap = new Map<string, ImportedTransactionGroup>();

        rows.forEach((row, i) => {
            if (!row["Nama Barang"] || !row.Tanggal) return; // skip row kosong

            const rowDateIso = parseExcelDate(row.Tanggal);
            const rowDateShort = rowDateIso.split("T")[0]; // YYYY-MM-DD
            const keterangan = (row.Keterangan || "UMUM").toUpperCase().trim();

            const groupKey = `${rowDateShort}_${keterangan}`;

            // Mapping outlet
            const foundOutlet = outlets.find((o) =>
                o.name.toUpperCase().includes(keterangan)
            );

            // Mapping item (kode barang atau nama)
            const foundItem = dbItems.find(
                (it) => {
                    const rowKode = (row["Kode Barang"] || "").toString().toUpperCase().trim();
                    const rowNama = (row["Nama Barang"] || "").toString().toUpperCase().trim();

                    const itSku = (it.item_sku || it.sku || "").toString().toUpperCase().trim();
                    const itNama = (it.item_name || "").toString().toUpperCase().trim();

                    return (rowKode && itSku && itSku === rowKode) || (rowNama && itNama && itNama === rowNama);
                }
            );

            const mappedItemId = foundItem ? foundItem.item_id : "UNKNOWN";

            if (!groupsMap.has(groupKey)) {
                groupsMap.set(groupKey, {
                    date: rowDateIso,
                    buyer_type: foundOutlet ? "OUTLET" : "GENERAL",
                    buyer_name: keterangan,
                    outlet_id: foundOutlet ? foundOutlet.id : null,
                    items: [],
                    totalAmount: 0,
                    shipping_cost: 0,
                    status: "pending",
                });
            }

            const group = groupsMap.get(groupKey)!;
            const qty = Number(row.Qty) || 0;
            const price = Number(row["Harga Satuan"]) || 0;
            const shipping = Number(row["Biaya Pengiriman"]) || 0;

            if (shipping > 0) {
                group.shipping_cost = shipping;
            }

            group.items.push({
                item_id: mappedItemId,
                name: row["Nama Barang"],
                qty,
                unit_price: price,
            });

            group.totalAmount += qty * price;
        });

        setImportGroups(Array.from(groupsMap.values()));
    };

    const handleImport = async () => {
        if (importGroups.length === 0) return;
        setIsImporting(true);
        setProgress(0);

        const defaultBankAcc = bankAccounts.length > 0 ? bankAccounts[0].id : null;

        if (!defaultBankAcc) {
            alert("Tidak ada rekening bank warehouse yang tersedia.");
            setIsImporting(false);
            return;
        }

        const updatedGroups = [...importGroups];

        for (let i = 0; i < updatedGroups.length; i++) {
            const group = updatedGroups[i];

            // Lewati kalau item ada yang UNKNOWN
            const unknownItems = group.items.filter((it) => it.item_id === "UNKNOWN");
            if (unknownItems.length > 0) {
                group.status = "error";
                group.errorMessage = `Barang tidak dikenal: ${unknownItems.map(it => it.name).join(", ")}. Solusi: Pastikan ejaan nama barang di file Excel dan Master Barang aplikasi sama persis.`;
                setImportGroups([...updatedGroups]);
                continue;
            }

            const payload = {
                outlet_id: group.outlet_id,
                buyer_type: group.buyer_type,
                buyer_name: group.buyer_name,
                buyer_phone: "+628000000000",
                note: `Bulk Import ${group.date}`,
                items: group.items.map((it) => ({
                    item_id: it.item_id,
                    qty: it.qty,
                    unit_price: it.unit_price,
                })),
                warehouse_sale_bank_accounts_id: defaultBankAcc,
                created_at: group.date,
                shipping_cost: group.shipping_cost,
            };

            try {
                // Panggil endpoint import yang baru dibuat (warehouse-transaction-import)
                const res = await fetch("/api/warehouse-transaction-import", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });

                const textRes = await res.text();
                let json: any = {};
                try {
                    json = JSON.parse(textRes);
                } catch (e) {
                    console.warn("Gagal parse respon server. Respon mentah:", textRes);
                }

                if (res.ok && json.success) {
                    group.status = "success";
                } else {
                    group.status = "error";

                    // Simple logic as requested by user for non-technical users
                    if (json.errorCode === "STOCK_ZERO" || json.errorCode === "STOCK_INSUFFICIENT" || (json.message && json.message.toLowerCase().includes("stok"))) {
                        group.errorMessage = "Ada stok yang tidak mencukupi, silahkan update stok terlebih dahulu";
                    } else if (json.errorCode === "DUPLICATE_IMPORT" || (json.message && json.message.toLowerCase().includes("duplikat"))) {
                        group.errorMessage = "File ini sudah diimport (Data Ganda). Sistem menolaknya untuk mencegah double stok.";
                    } else {
                        group.errorMessage = json.message || (res.status === 500 ? "Terjadi kesalahan internal pada server (500)" : "Gagal import transaksi");
                    }
                    console.warn("Detail Gagal import untuk debugging:", json.message ? json : textRes);
                }
            } catch (err: any) {
                group.status = "error";
                group.errorMessage = err?.message || "Terjadi kesalahan jaringan";
            }

            setProgress(Math.round(((i + 1) / updatedGroups.length) * 100));
            setImportGroups([...updatedGroups]);
        }

        setIsImporting(false);

        // Pengecekan ada yang gagal / sukses semua
        const hasError = updatedGroups.some((g) => g.status === "error");
        const hasSuccess = updatedGroups.some((g) => g.status === "success");

        if (hasError && hasSuccess) {
            setAppAlert({
                title: "Import Selesai dengan Beberapa Kendala",
                message: "Proses Import Selesai, namun ada beberapa transaksi yang GAGAL. Silakan periksa pesan error bertanda merah sebelum mencoba lagi!",
                type: "warning"
            });
        } else if (hasError && !hasSuccess) {
            setAppAlert({
                title: "Import Gagal Total",
                message: "Semua transaksi GAGAL diimport. Silakan periksa pesan error bertanda merah.",
                type: "error"
            });
        } else {
            setAppAlert({
                title: "Import Berhasil",
                message: "Semua transaksi Berhasil diimport!",
                type: "success"
            });
        }
    };

    return (
        <div className="flex-1 overflow-y-auto bg-gray-50 flex flex-col p-4 md:p-8 min-h-screen">
            <div className="max-w-6xl mx-auto w-full">
                <div className="flex items-center space-x-4 mb-6">
                    <button
                        onClick={() => router.back()}
                        className="p-2 bg-white text-gray-700 hover:bg-gray-100 rounded-full transition-colors shadow-sm"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <h1 className="text-2xl font-bold text-gray-800">
                        Bulk Import Transaksi Warehouse
                    </h1>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-center items-start">
                        <h2 className="text-lg font-semibold mb-2">1. Unduh Template Excel</h2>
                        <p className="text-sm text-gray-600 mb-4">
                            Gunakan template yang disediakan untuk menyiapkan data riwayat transaksi Anda. Pastikan nama barang sesuai.
                        </p>
                        <button
                            onClick={downloadTemplate}
                            className="px-4 py-2 bg-[#d7f0ff] hover:bg-[#bce4ff] text-[#1283e3] font-semibold rounded-lg flex items-center space-x-2 transition-colors"
                        >
                            <FileDown className="w-5 h-5" />
                            <span>Unduh Template</span>
                        </button>
                    </div>

                    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-center">
                        <h2 className="text-lg font-semibold mb-2">2. Upload File</h2>
                        <p className="text-sm text-gray-600 mb-4">
                            Upload file excel (.xlsx) yang telah diisi. Pastikan format kolom tidak diubah.
                        </p>
                        <div className="relative">
                            <input
                                type="file"
                                accept=".xlsx, .xls"
                                onChange={handleFileUpload}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                disabled={isImporting}
                            />
                            <div className="px-4 py-3 border-2 border-dashed border-[#1283e3] rounded-xl text-center flex flex-col items-center justify-center bg-blue-50/50 hover:bg-blue-50 transition-colors">
                                <Upload className="w-6 h-6 text-[#1283e3] mb-2" />
                                <span className="text-sm font-medium text-gray-700">
                                    {file ? file.name : "Klik atau seret file ke sini"}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {isParsing && (
                    <div className="text-center py-8">
                        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#1283e3] mb-2" />
                        <p className="text-gray-600 text-sm">Sedang memproses data excel...</p>
                    </div>
                )}

                {importGroups.length > 0 && (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-6">
                        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                            <div>
                                <h3 className="font-semibold text-gray-800">Preview Transaksi Ditemukan</h3>
                                <p className="text-sm text-gray-500">{importGroups.length} transaksi untuk diimport</p>
                            </div>
                            <button
                                onClick={handleImport}
                                disabled={isImporting || importGroups.some(g => g.status === 'success')}
                                className="px-6 py-2 bg-[#1283e3] hover:bg-blue-600 text-white font-semibold rounded-lg flex items-center space-x-2 transition-colors disabled:opacity-50"
                            >
                                {isImporting ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        <span>Mengimpor ({progress}%)</span>
                                    </>
                                ) : (
                                    <>
                                        <Upload className="w-5 h-5" />
                                        <span>Mulai Import</span>
                                    </>
                                )}
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-gray-600">
                                <thead className="bg-gray-50 border-b border-gray-100 text-gray-700">
                                    <tr>
                                        <th className="px-4 py-3 font-semibold w-12">No</th>
                                        <th className="px-4 py-3 font-semibold">Tanggal</th>
                                        <th className="px-4 py-3 font-semibold">Tipe Pembeli</th>
                                        <th className="px-4 py-3 font-semibold">Keterangan/Pembeli</th>
                                        <th className="px-4 py-3 font-semibold">Jumlah Items</th>
                                        <th className="px-4 py-3 font-semibold text-right">Total Transaksi</th>
                                        <th className="px-4 py-3 font-semibold text-center w-32">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {importGroups.map((group, idx) => {
                                        const dateObj = new Date(group.date);
                                        const formattedDate = dateObj.toLocaleDateString("id-ID", {
                                            day: "numeric", month: "short", year: "numeric"
                                        });

                                        const hasUnknownItem = group.items.some(it => it.item_id === "UNKNOWN");

                                        return (
                                            <tr key={idx} className="hover:bg-gray-50/50">
                                                <td className="px-4 py-3 text-gray-500">{idx + 1}</td>
                                                <td className="px-4 py-3 whitespace-nowrap">{formattedDate}</td>
                                                <td className="px-4 py-3">
                                                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${group.buyer_type === 'OUTLET' ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-700'}`}>
                                                        {group.buyer_type}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 font-medium text-gray-800">
                                                    {group.buyer_name}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {group.items.length} Barang
                                                    {hasUnknownItem && (
                                                        <div className="text-[10px] text-red-600 flex flex-col mt-2 font-medium bg-red-50 p-2 rounded-lg border border-red-200 shadow-sm w-full max-w-[250px]">
                                                            <div className="flex items-center mb-1.5 font-semibold text-red-700 border-b border-red-100 pb-1">
                                                                <AlertCircle className="w-3.5 h-3.5 mr-1.5" />
                                                                <span>Stok Tidak Bisa Diproses!</span>
                                                            </div>
                                                            <span className="text-gray-700 mb-1 leading-tight">Barang dari excel tidak ditemukan di Master Barang:</span>
                                                            <div className="pl-2 flex flex-col gap-0.5 mb-2 text-red-500 font-semibold">
                                                                {group.items.filter(it => it.item_id === "UNKNOWN").map((it, i) => (
                                                                    <div key={i} className="truncate" title={it.name}>• {it.name || '(Kosong)'}</div>
                                                                ))}
                                                            </div>
                                                            <div className="bg-white p-1.5 rounded border border-red-100">
                                                                <span className="text-gray-800 font-bold block mb-0.5">Solusi:</span>
                                                                <ul className="list-disc pl-3 text-gray-600 space-y-0.5" style={{ fontSize: '9px' }}>
                                                                    <li>Perbaiki ejaan nama di Excel agar <b>sama persis</b>.</li>
                                                                    <li>Atau <b>tambahkan barang baru</b> ini di menu Master Produk.</li>
                                                                </ul>
                                                            </div>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right font-semibold">
                                                    Rp {(group.totalAmount + (group.shipping_cost || 0)).toLocaleString("id-ID")}
                                                </td>
                                                <td className="px-4 py-3 align-middle">
                                                    <div className="flex justify-center">
                                                        {group.status === "pending" && (
                                                            <span className="inline-flex items-center px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-medium">
                                                                Pending
                                                            </span>
                                                        )}
                                                        {group.status === "success" && (
                                                            <span className="inline-flex items-center px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                                                                <CheckCircle className="w-3 h-3 mr-1" /> Sukses
                                                            </span>
                                                        )}
                                                        {group.status === "error" && (
                                                            <div className="flex flex-col items-center justify-center">
                                                                <span className="inline-flex items-center px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-medium mb-1">
                                                                    <AlertCircle className="w-3 h-3 mr-1" /> Gagal
                                                                </span>
                                                                <span className="text-[10px] text-red-500 text-center max-w-[150px] leading-tight">
                                                                    {group.errorMessage}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Custom Modal Alert */}
            {appAlert && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className={`p-6 text-center ${appAlert.type === "success" ? "bg-green-50" :
                            appAlert.type === "warning" ? "bg-yellow-50" : "bg-red-50"
                            }`}>
                            <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center mb-4 shadow-sm ${appAlert.type === "success" ? "bg-green-100 text-green-600" :
                                appAlert.type === "warning" ? "bg-yellow-100 text-yellow-600" : "bg-red-100 text-red-600"
                                }`}>
                                {appAlert.type === "success" && <CheckCircle className="w-8 h-8" />}
                                {appAlert.type === "warning" && <AlertCircle className="w-8 h-8" />}
                                {appAlert.type === "error" && <AlertCircle className="w-8 h-8" />}
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">
                                {appAlert.title}
                            </h3>
                            <p className="text-gray-600 leading-relaxed mb-6 text-sm">
                                {appAlert.message}
                            </p>
                            <button
                                onClick={() => setAppAlert(null)}
                                className={`w-full py-3 px-4 rounded-xl font-semibold transition-all transform active:scale-[0.98] shadow-sm ${appAlert.type === "success" ? "bg-green-600 hover:bg-green-700 text-white" :
                                    appAlert.type === "warning" ? "bg-yellow-500 hover:bg-yellow-600 text-white" : "bg-red-600 hover:bg-red-700 text-white"
                                    }`}
                            >
                                Mengerti
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
