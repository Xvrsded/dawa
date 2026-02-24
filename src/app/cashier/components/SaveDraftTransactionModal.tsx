interface SaveDraftModalProps {
  isOpen: boolean;
  status: 'loading' | 'success' | 'error';
  message?: string;
  onClose?: () => void;
  onRetry?: () => void;
}

export default function SaveDraftTransactionModal({
  isOpen,
  status,
  message,
  onClose,
  onRetry
}: SaveDraftModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[400] p-4">
      <div className="bg-white rounded-lg p-6 max-w-sm w-full">
        <div className="text-center">
          {status === 'loading' && (
            <>
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Menyimpan Draft...
              </h3>
              <p className="text-sm text-gray-600">
                Mohon tunggu, sedang menyimpan draft ke database
              </p>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Draft Berhasil Disimpan!
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                Draft transaksi telah berhasil disimpan ke database
              </p>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold cursor-pointer"
              >
                OK
              </button>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Gagal Menyimpan Draft!
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                {message || 'Terjadi kesalahan saat menyimpan draft. Silakan coba lagi.'}
              </p>
              <div className="space-y-2">
                <button
                  onClick={onClose}
                  className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold"
                >
                  Tutup
                </button>
                <button
                  onClick={onRetry}
                  className="w-full px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors font-semibold"
                >
                  Coba Lagi
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}