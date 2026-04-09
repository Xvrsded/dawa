import DashboardSummaryCards from "../components/DashboardSummaryCards";
import DashboardSetoranTable from "../components/DashboardSetoranTable";

export default function DashboardRiwayatSetoranPage() {
  // Dummy data summary
  const summary = {
    omzetTotal: 1050000,
    omzetQris: 250000,
    omzetCash: 800000,
    omzetDiterima: 0,
    persenQris: 0,
    persenCash: 0,
  };

  // Dummy data tabel
  const tableData = [
    {
      id: "TKT-001",
      outlet: "DAWA Sudirman",
      penjaga: "Budi Santoso",
      ar: "Doni Collector",
      omzetHarian: 450000,
      outstandingHarian: 0,
      setoranHarian: 450000,
      omzetAkm: 2250000,
      outstandingAkm: 0,
      setoranAkm: 2250000,
      statusVisit: "Visit",
      statusVerif1: "Sudah",
      statusVerif2: "Sudah",
    },
    {
      id: "TKT-002",
      outlet: "DAWA Kemang",
      penjaga: "Budi Santoso",
      ar: "Doni Collector",
      omzetHarian: 450000,
      outstandingHarian: 300000,
      setoranHarian: 320000,
      omzetAkm: 2250000,
      outstandingAkm: 650000,
      setoranAkm: 1600000,
      statusVisit: "Visit",
      statusVerif1: "Sudah",
      statusVerif2: "Belum",
    },
    // Tambah data lain sesuai kebutuhan
  ];

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Dashboard Riwayat Setoran</h1>
      <DashboardSummaryCards data={summary} />
      {/* Filter bisa ditambahkan di sini */}
      <DashboardSetoranTable data={tableData} />
    </div>
  );
}
