"use client";

export default function OrderSupplierListPage() {
  return (
    <div className="min-h-screen w-full bg-gray-100 p-4 sm:p-6 lg:p-8 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg sm:text-xl font-semibold text-gray-900">
          Order Supplier List
        </h1>
      </div>

      {/* Panel lebar di atas untuk konten utama (nanti bisa diisi tabel / filter) */}
      <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-4 sm:p-6">
        <p className="text-sm text-gray-600">
        </p>
      </div>
    </div>
  );
}
