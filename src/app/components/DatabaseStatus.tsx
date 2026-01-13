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
  };
}

interface DatabaseStatusProps {
  onStatusChange?: (status: DatabaseStatus) => void;
}

export default function DatabaseStatus({ onStatusChange }: DatabaseStatusProps) {
  const [status, setStatus] = useState<DatabaseStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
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
      
      if (onStatusChange) {
        onStatusChange(result);
      }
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
      
      if (onStatusChange) {
        onStatusChange(errorStatus);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkConnection();
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(checkConnection, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  return (
    <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-lg p-6 border border-white/20 animate-fade-in-up" style={{animationDelay: '1.4s'}}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-gray-800 flex items-center">
          <svg className="w-5 h-5 mr-2 text-[#1283e3]" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
          </svg>
          Database Connection Status
        </h3>
        <button
          onClick={checkConnection}
          disabled={isLoading}
          className="p-2 rounded-lg bg-[#1283e3]/10 hover:bg-[#1283e3]/20 transition-colors disabled:opacity-50"
          title="Refresh connection status"
        >
          <svg 
            className={`w-4 h-4 text-[#1283e3] ${isLoading ? 'animate-spin' : ''}`} 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>

      {isLoading && !status ? (
        <div className="flex items-center justify-center py-8">
          <div className="flex items-center space-x-3">
            <svg className="animate-spin h-5 w-5 text-[#1283e3]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-gray-600">Checking database connection...</span>
          </div>
        </div>
      ) : status ? (
        <div className="space-y-4">
          {/* Connection Status */}
          <div className={`p-4 rounded-xl border-2 ${
            status.success 
              ? 'bg-green-50 border-green-200' 
              : 'bg-orange-50 border-orange-200'
          }`}>
            <div className="flex items-center">
              <div className={`w-3 h-3 rounded-full mr-3 ${
                status.success ? 'bg-green-500' : 'bg-orange-500'
              }`}></div>
              <div>
                <p className={`font-semibold ${
                  status.success ? 'text-green-800' : 'text-orange-800'
                }`}>
                  {status.success ? 'Database Connected' : 'Database Not Connected'}
                </p>
                <p className={`text-sm ${
                  status.success ? 'text-green-600' : 'text-orange-600'
                }`}>
                  {status.success ? status.message : 'Database connection is optional for login. You can still login using local authentication.'}
                </p>
              </div>
            </div>
          </div>

          {/* Database Details */}
          {status.details && (
            <div className="space-y-3">
              {status.success && status.details.config && (
                <div className="bg-gray-50 rounded-xl p-4">
                  <h4 className="font-semibold text-gray-800 mb-3 flex items-center">
                    <svg className="w-4 h-4 mr-2 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
                    </svg>
                    Connection Details
                  </h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-gray-600">Host:</span>
                      <span className="ml-2 font-mono font-semibold text-gray-800">{status.details.config.host}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Port:</span>
                      <span className="ml-2 font-mono font-semibold text-gray-800">{status.details.config.port}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Database:</span>
                      <span className="ml-2 font-mono font-semibold text-gray-800">{status.details.config.database}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">User:</span>
                      <span className="ml-2 font-mono font-semibold text-gray-800">{status.details.config.user}</span>
                    </div>
                  </div>
                  
                  {status.details.currentTime && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <div className="text-sm">
                        <span className="text-gray-600">Server Time:</span>
                        <span className="ml-2 font-mono text-gray-800">{new Date(status.details.currentTime).toLocaleString('id-ID')}</span>
                      </div>
                      {status.details.version && (
                        <div className="text-sm mt-1">
                          <span className="text-gray-600">Version:</span>
                          <span className="ml-2 font-mono text-gray-800 text-xs">{status.details.version}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {!status.success && status.details.error && (
                <div className="bg-orange-50 rounded-xl p-4">
                  <h4 className="font-semibold text-orange-800 mb-2 flex items-center">
                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    Connection Details
                  </h4>
                  <p className="text-orange-700 text-sm font-mono">{status.details.error}</p>
                  {status.details.code && (
                    <p className="text-orange-600 text-xs mt-1">Error Code: {status.details.code}</p>
                  )}
                  <div className="mt-3 p-2 bg-orange-100 rounded-lg">
                    <p className="text-orange-800 text-xs">
                      <strong>Tip:</strong> {status.details.helpfulTip || 'Make sure PostgreSQL is running and the database "dawa" exists. You can still use the application with local authentication.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Last Checked */}
          {lastChecked && (
            <div className="text-xs text-gray-500 text-center pt-2 border-t border-gray-200">
              Last checked: {formatTime(lastChecked)}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
