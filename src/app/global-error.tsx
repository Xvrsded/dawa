'use client';

import { useEffect } from 'react';

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        // Log the error to an error reporting service
        console.error('Application Error:', error);
    }, [error]);

    return (
        <html>
            <body>
                <div className="min-h-screen bg-gray-50 flex flex-col justify-center items-center p-4">
                    <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-xl w-full max-w-md text-center">
                        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <svg
                                className="w-10 h-10 text-red-500"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </div>

                        <h2 className="text-2xl font-bold text-gray-800 mb-2">Oops! Terjadi Kendala</h2>
                        <p className="text-gray-600 mb-8 text-sm sm:text-base leading-relaxed">
                            Mohon maaf, sistem sedang mengalami sedikit gangguan. Jangan khawatir, hal ini biasanya bersifat sementara. Silahkan coba muat ulang halaman.
                        </p>

                        <div className="flex flex-col sm:flex-row gap-3">
                            <button
                                onClick={() => window.location.href = '/'}
                                className="flex-1 bg-gray-100 text-gray-700 px-4 py-3 rounded-xl font-semibold hover:bg-gray-200 transition-colors"
                            >
                                Ke Beranda
                            </button>
                            <button
                                // Attempt to recover by trying to re-render the segment
                                onClick={() => reset()}
                                className="flex-1 bg-[#1283e3] text-white px-4 py-3 rounded-xl font-semibold hover:bg-[#0f6bb8] transition-colors shadow-lg shadow-blue-500/30"
                            >
                                Muat Ulang
                            </button>
                        </div>
                    </div>
                </div>
            </body>
        </html>
    );
}
