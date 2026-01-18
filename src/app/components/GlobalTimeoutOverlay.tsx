'use client';

import React, { useState, useEffect } from 'react';

interface TimeoutOverlayProps {
  isVisible: boolean;
  message?: string;
  onRetry?: () => void;
}

const TimeoutOverlay: React.FC<TimeoutOverlayProps> = ({ 
  isVisible, 
  message = 'Koneksi Terputus\nSinyal buruk atau hilang, silahkan periksa koneksi Anda.',
  onRetry
}) => {
  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/70 bg-opacity-50 flex items-center justify-center z-[9999]">
      <div className="bg-white rounded-lg p-6 max-w-sm mx-4 shadow-xl">
        <div className="text-center">
          <div className="mb-4">
            <div className="w-16 h-16 mx-auto bg-red-100 rounded-full flex items-center justify-center">
              <svg 
                className="w-8 h-8 text-red-500" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  strokeWidth={2} 
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" 
                />
              </svg>
            </div>
          </div>
          
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Koneksi Timeout
          </h3>
          
          <p className="text-gray-600 mb-6 whitespace-pre-line">
            {message}
          </p>
          
          <div className="flex gap-3 justify-center">
            {onRetry && (
              <button
                onClick={onRetry}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
              >
                Coba Lagi
              </button>
            )}
            
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Refresh Halaman
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Global connection state management
let globalConnectionState: {
  isBadConnection: boolean;
  listeners: ((state: boolean) => void)[];
  isProcessing: boolean; // Add processing guard
} = {
  isBadConnection: false,
  listeners: [],
  isProcessing: false
};

export const useConnectionTimeout = () => {
  const [showTimeoutOverlay, setShowTimeoutOverlay] = useState(false);

  const triggerTimeout = () => {
    if (globalConnectionState.isProcessing) {
      // console.log('⚠️ Already processing timeout - skipping');
      return;
    }
    
    // console.log('🚨 Triggering timeout overlay - setting global state to true');
    globalConnectionState.isProcessing = true;
    globalConnectionState.isBadConnection = true;
    setShowTimeoutOverlay(true);
    
    globalConnectionState.listeners.forEach(listener => {
      try {
        listener(true);
      } catch (error) {
        console.error('Error in listener:', error);
      }
    });
    
    globalConnectionState.isProcessing = false;
  };

  const clearTimeout = () => {
    if (globalConnectionState.isProcessing) {
      // console.log('⚠️ Already processing clear - skipping');
      return;
    }
    
    // console.log('🟢 Clearing timeout overlay - setting global state to false');
    globalConnectionState.isProcessing = true;
    globalConnectionState.isBadConnection = false;
    setShowTimeoutOverlay(false);
    
    globalConnectionState.listeners.forEach(listener => {
      try {
        listener(false);
      } catch (error) {
        console.error('Error in listener:', error);
      }
    });
    
    globalConnectionState.isProcessing = false;
  };

  return {
    showTimeoutOverlay,
    triggerTimeout,
    clearTimeout
  };
};

export const GlobalTimeoutOverlay: React.FC = () => {
  const [showTimeoutOverlay, setShowTimeoutOverlay] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const listener = (isBad: boolean) => {
      // console.log('📱 GlobalTimeoutOverlay listener called with:', isBad);
      setShowTimeoutOverlay(isBad);
    };

    globalConnectionState.listeners.push(listener);
    setIsInitialized(true);

    return () => {
      const index = globalConnectionState.listeners.indexOf(listener);
      if (index > -1) {
        globalConnectionState.listeners.splice(index, 1);
      }
    };
  }, []);

  const handleRetry = () => {
    // console.log('🔄 Retry clicked - clearing global state');
    // Clear global timeout state
    globalConnectionState.isBadConnection = false;
    globalConnectionState.listeners.forEach(listener => listener(false));
    
    // Trigger recheck by dispatching custom event
    window.dispatchEvent(new CustomEvent('retryConnection'));
  };

  // Only render if initialized to prevent infinite loops
  if (!isInitialized) {
    // console.log('🎯 GlobalTimeoutOverlay not yet initialized');
    return null;
  }

  // console.log('🎯 GlobalTimeoutOverlay rendering with isVisible:', showTimeoutOverlay);

  return (
    <TimeoutOverlay 
      isVisible={showTimeoutOverlay}
      onRetry={handleRetry}
      message="Sinyal Buruk\nSinyal buruk, silahkan coba lagi."
    />
  );
};

export default TimeoutOverlay;
