"use client";

import { useState, useEffect } from 'react';

interface DatabaseStatus {
  success: boolean;
  message: string;
  details?: {
    currentTime?: string;
    version?: string;
    config?: {
      host: string;
      port: number;
      database: string;
      user: string;
    };
    error?: string;
    code?: string;
    helpfulTip?: string;
  };
}

interface DatabaseConnectionPopupProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function DatabaseConnectionPopup({ isOpen, onClose }: DatabaseConnectionPopupProps) {
  const [status, setStatus] = useState<DatabaseStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);

  const checkConnection = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/database/test', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      const result = await response.json();
      setStatus(result);
      setLastChecked(new Date());
    } catch (error: any) {
      const errorStatus: DatabaseStatus = {
        success: false,
        message: `Failed to check database connection: ${error.message}`,
        details: {
          error: error.message
        }
      };
      setStatus(errorStatus);
      setLastChecked(new Date());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      checkConnection();
    }
  }, [isOpen]);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1283e3] to-[#0f6bb8] text-white p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-bold">Database Connection Status</h2>
                <p className="text-white/80 text-sm">Real-time database connection monitoring</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          {isLoading && !status ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3] mx-auto mb-4"></div>
                <p className="text-gray-600">Checking database connection...</p>
              </div>
            </div>
          ) : status ? (
            <div className="space-y-6">
              {/* Connection Status */}
              <div className={`p-6 rounded-xl border-2 ${
                status.success 
                  ? 'bg-green-50 border-green-200' 
                  : 'bg-orange-50 border-orange-200'
              }`}>
                <div className="flex items-center gap-4">
                  <div className={`w-4 h-4 rounded-full ${
                    status.success ? 'bg-green-500' : 'bg-orange-500'
                  }`}></div>
                  <div className="flex-1">
                    <h3 className={`text-lg font-bold ${
                      status.success ? 'text-green-800' : 'text-orange-800'
                    }`}>
                      {status.success ? 'Database Connected' : 'Database Not Connected'}
                    </h3>
                    <p className={`text-sm ${
                      status.success ? 'text-green-600' : 'text-orange-600'
                    }`}>
                      {status.success ? status.message : 'Database connection is optional for login. You can still login using local authentication.'}
                    </p>
                  </div>
                  <button
                    onClick={checkConnection}
                    disabled={isLoading}
                    className="p-2 rounded-lg bg-white/60 hover:bg-white/80 transition-colors disabled:opacity-50"
                    title="Refresh connection status"
                  >
                    <svg 
                      className={`w-5 h-5 text-gray-600 ${isLoading ? 'animate-spin' : ''}`} 
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Database Details */}
              {status.details && (
                <div className="space-y-4">
                  {status.success && status.details.config && (
                    <div className="bg-gray-50 rounded-xl p-6">
                      <h4 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                        <svg className="w-5 h-5 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
                        </svg>
                        Connection Details
                      </h4>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div className="bg-white rounded-lg p-3">
                          <span className="text-gray-600 block text-xs uppercase tracking-wide">Host</span>
                          <span className="font-mono font-semibold text-gray-800">{status.details.config.host}</span>
                        </div>
                        <div className="bg-white rounded-lg p-3">
                          <span className="text-gray-600 block text-xs uppercase tracking-wide">Port</span>
                          <span className="font-mono font-semibold text-gray-800">{status.details.config.port}</span>
                        </div>
                        <div className="bg-white rounded-lg p-3">
                          <span className="text-gray-600 block text-xs uppercase tracking-wide">Database</span>
                          <span className="font-mono font-semibold text-gray-800">{status.details.config.database}</span>
                        </div>
                        <div className="bg-white rounded-lg p-3">
                          <span className="text-gray-600 block text-xs uppercase tracking-wide">User</span>
                          <span className="font-mono font-semibold text-gray-800">{status.details.config.user}</span>
                        </div>
                      </div>
                      
                      {status.details.currentTime && (
                        <div className="mt-4 pt-4 border-t border-gray-200">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-white rounded-lg p-3">
                              <span className="text-gray-600 block text-xs uppercase tracking-wide">Server Time</span>
                              <span className="font-mono text-gray-800">{new Date(status.details.currentTime).toLocaleString('id-ID')}</span>
                            </div>
                            {status.details.version && (
                              <div className="bg-white rounded-lg p-3">
                                <span className="text-gray-600 block text-xs uppercase tracking-wide">PostgreSQL Version</span>
                                <span className="font-mono text-gray-800 text-xs">{status.details.version}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {!status.success && status.details.error && (
                    <div className="bg-orange-50 rounded-xl p-6">
                      <h4 className="font-semibold text-orange-800 mb-3 flex items-center gap-2">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        Error Details
                      </h4>
                      <div className="bg-white rounded-lg p-4 mb-4">
                        <p className="text-orange-700 text-sm font-mono">{status.details.error}</p>
                        {status.details.code && (
                          <p className="text-orange-600 text-xs mt-2">Error Code: {status.details.code}</p>
                        )}
                      </div>
                      <div className="bg-orange-100 rounded-lg p-4">
                        <p className="text-orange-800 text-sm">
                          <strong>Tip:</strong> {status.details.helpfulTip || 'Make sure PostgreSQL is running and the database "dawa" exists. You can still use the application with local authentication.'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Last Checked */}
              {lastChecked && (
                <div className="text-center pt-4 border-t border-gray-200">
                  <p className="text-xs text-gray-500">
                    Last checked: {formatTime(lastChecked)}
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 border-t border-gray-200">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Database connection monitoring for Le kasira POS system
            </p>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-[#1283e3] text-white rounded-lg hover:bg-[#0f6bb8] transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
