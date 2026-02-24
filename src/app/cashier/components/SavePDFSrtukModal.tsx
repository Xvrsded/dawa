interface SavePDFModalProps {
  isOpen: boolean;
  status: 'loading' | 'success' | 'error' | 'idle';
  error?: string | null;
  context?: 'ereceipt' | 'report';
  onClose?: () => void;
  onRetry?: () => void;
  onShare?: () => void;
  onPreview?: () => void;
  onDownload?: () => void;
  isSharing?: boolean;
}

export default function SavePDFSrtukModal({
  isOpen,
  status,
  error,
  context = 'ereceipt',
  onClose,
  onRetry,
  onShare,
  onPreview,
  onDownload,
  isSharing = false
}: SavePDFModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[400] p-4">
      <div className="bg-white rounded-lg w-full sm:max-w-md max-h-[85vh] overflow-y-auto modal-enter p-6">
        
        {status === 'loading' && (
          <div className="text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center mx-auto">
              <div className="w-7 h-7 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
            <h3 className="text-lg sm:text-xl font-bold">
              {context === 'report' ? (
                <>
                  <span className="text-gray-900">Membuat Rekapan Data Transaksi ke dalam</span>{' '}
                  <span className="text-red-500">PDF</span>
                </>
              ) : (
                <>
                  <span className="text-gray-900">Mencetak Struk ke Dalam</span>{' '}
                  <span className="text-red-500">PDF</span>
                </>
              )}
            </h3>
            <p className="text-sm sm:text-[15px] text-gray-600">
              {context === 'report'
                ? 'Mohon tunggu sebentar, sistem sedang membuat File PDF.'
                : 'Mohon tunggu sebentar, sistem sedang membuat E-Struk Anda.'}
            </p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-6 text-center">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto">
              <svg
                className="w-7 h-7 text-green-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-gray-900">
              {context === 'report' ? 'Rekapan Berhasil dibuat' : 'Struk Berhasil dicetak ke dalam PDF'}
            </h3>
            
            {context === 'ereceipt' && onShare && (
              <div className="space-y-3">
                <button
                  onClick={onShare}
                  disabled={isSharing}
                  className="w-full bg-green-500 disabled:opacity-70 disabled:cursor-not-allowed text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-green-600 transition-colors cursor-pointer"
                >
                  {isSharing ? 'Membuka WhatsApp...' : 'Kirim via WhatsApp'}
                </button>
                {/* {onPreview && (
                  <button
                    onClick={onPreview}
                    className="w-full bg-gray-100 text-gray-900 text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-gray-200 transition-colors cursor-pointer"
                  >
                    Lihat Struk
                  </button>
                )} */}
                {onDownload && (
                  <button
                    onClick={onDownload}
                    className="w-full bg-blue-500 text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-blue-600 transition-colors cursor-pointer"
                  >
                    Download Struk
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="w-full bg-gray-200 text-gray-800 text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            )}

            {context === 'report' && (
              <div className="space-y-3">
                {onDownload && (
                  <button
                    onClick={onDownload}
                    className="w-full bg-blue-500 text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-blue-600 transition-colors cursor-pointer"
                  >
                    Download PDF
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="w-full bg-gray-200 text-gray-800 text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            )}
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-5 text-center">
            <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mx-auto">
              <svg
                className="w-7 h-7 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01M4.93 4.93l14.14 14.14M12 5a7 7 0 00-7 7 7 7 0 0012.02 4.24"
                />
              </svg>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-gray-900">
              {context === 'report' ? 'Rekapan Gagal dibuat' : 'Struk Gagal dicetak ke dalam PDF'}
            </h3>
            {error && (
              <p className="text-xs sm:text-sm text-red-600 break-words">
                {error}
              </p>
            )}
            <div className="space-y-3">
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="w-full bg-[#1283e3] text-white text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-[#0f6bb8] transition-colors cursor-pointer"
                >
                  Coba Lagi
                </button>
              )}
              <button
                onClick={onClose}
                className="w-full bg-gray-200 text-gray-800 text-sm sm:text-[16px] font-semibold py-3 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
              >
                {context === 'report' ? 'Kembali' : 'Tutup'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}