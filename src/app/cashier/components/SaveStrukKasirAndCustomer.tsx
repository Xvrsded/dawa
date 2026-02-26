import { ReceiptPrintMode } from "../utils/receiptFormatter";

interface SaveStrukKasirAndCustomerProps {
  showReceiptTypeOverlay: boolean;
  showFollowupReceiptOverlay: boolean;
  lastPrintedMode?: ReceiptPrintMode | null;
  onCloseReceiptType: () => void;
  onCloseFollowup: () => void;
  onSelectCustomer: () => void;
  onSelectKasir: () => void;
  onContinue: () => void;
}

export default function SaveStrukKasirAndCustomer({
  showReceiptTypeOverlay,
  showFollowupReceiptOverlay,
  lastPrintedMode,
  onCloseReceiptType,
  onCloseFollowup,
  onSelectCustomer,
  onSelectKasir,
  onContinue
}: SaveStrukKasirAndCustomerProps) {
  return (
    <>
      {/* Modal: Pilih Jenis Struk (Pelanggan/Kasir) */}
      {showReceiptTypeOverlay && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[400] p-4">
          <div 
            className="bg-white rounded-lg w-full sm:max-w-md max-h-[85vh] overflow-y-auto p-6" 
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 text-center">
              Pilih Jenis Struk yg akan Dicetak
            </h3>
            <div className="space-y-3">
              <button
                type="button"
                className="w-full bg-blue-600 text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
                onClick={onSelectCustomer}
              >
                Struk Pelanggan
              </button>
              {/* <button
                type="button"
                className="w-full bg-green-600 text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-green-700 transition-colors cursor-pointer"
                onClick={onSelectKasir}
              >
                Struk Kasir
              </button> */}
              <button
                type="button"
                className="w-full bg-gray-200 text-gray-800 text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                onClick={onCloseReceiptType}
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Lanjut Cetak Struk Versi Satunya */}
      {showFollowupReceiptOverlay && lastPrintedMode && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[400] p-4">
          <div 
            className="bg-white rounded-lg w-full sm:max-w-md max-h-[85vh] overflow-y-auto p-6" 
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 text-center">
              {lastPrintedMode === "customer"
                ? "Apakah Ingin Melanjutkan Cetak Struk Kasir?"
                : "Apakah Ingin Melanjutkan Cetak Struk Pelanggan?"}
            </h3>
            <div className="space-y-3">
              <button
                type="button"
                className="w-full bg-blue-600 text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
                onClick={onContinue}
              >
                Lanjut
              </button>
              <button
                type="button"
                className="w-full bg-gray-200 text-gray-800 text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                onClick={onCloseFollowup}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}