'use client';

import React, { useState, useEffect, useCallback } from 'react';
import SignalBars from './SignalBars';
import { useConnectionTimeout } from '../components/GlobalTimeoutOverlay';

interface PingStatus {
  latency: number | null;
  online: boolean;
  lastCheck: Date;
  server?: string;
}

interface PinSignalProps {
  className?: string;
  showLatency?: boolean;
  interval?: number;
  timeout?: number;
  pingEndpoint?: string;
}

const PinSignal: React.FC<PinSignalProps> = ({
  className = '',
  showLatency = true,
  interval = 10000,
  timeout = 5000,
  pingEndpoint
}) => {
  // Get ping endpoints from environment or use single endpoint
  const getPingEndpoints = (): string[] => {
    if (pingEndpoint) return [pingEndpoint];
    
    const envEndpoints = process.env.NEXT_PUBLIC_PING_ENDPOINTS;
    if (envEndpoints) {
      return envEndpoints.split(',').map(url => url.trim());
    }
    
    const singleEndpoint = process.env.NEXT_PUBLIC_PING_ENDPOINT;
    if (singleEndpoint) return [singleEndpoint];
    
    return ['https://kasira-dawa.leeasy.id/api/ping'];
  };

  const [status, setStatus] = useState<PingStatus>({
    latency: null,
    online: false,
    lastCheck: new Date()
  });

  const [isChecking, setIsChecking] = useState(false);
  const [lastFetchTime, setLastFetchTime] = useState(0);
  const [currentServerIndex, setCurrentServerIndex] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(true); // Start with loading state
  const { triggerTimeout, clearTimeout: clearGlobalTimeout } = useConnectionTimeout();

  const getSignalStrength = (): 'good' | 'medium' | 'poor' | 'offline' => {
    if (!status.online) return 'offline';
    if (!status.latency) return 'poor';
    if (status.latency < 200) return 'good';
    if (status.latency < 500) return 'medium';
    return 'poor';
  };

  const pingServer = useCallback(async () => {
    // Prevent multiple simultaneous fetches and rate limiting
    const now = Date.now();
    if (isChecking || (now - lastFetchTime < 3000)) return; // Minimum 5 seconds between fetches
    
    setIsChecking(true);
    setLastFetchTime(now);
    
    const endpoints = getPingEndpoints();
    const currentEndpoint = endpoints[currentServerIndex];
    const start = performance.now();
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, timeout);

      const response = await fetch(currentEndpoint, {
        method: 'GET',
        signal: controller.signal,
        cache: 'no-cache'
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const end = performance.now();
      const latency = Math.round(end - start);

      setStatus({
        latency,
        online: true,
        lastCheck: new Date(),
        server: currentEndpoint
      });

      // Stop initial loading state after first successful ping
      if (isRefreshing) {
        setIsRefreshing(false);
      }

      // Don't automatically clear timeout - let user handle it manually
      // if (typeof window !== 'undefined' && window.clearFormTimeoutWatch) {
      //   window.clearFormTimeoutWatch();
      // }

    } catch (error) {
      // Try next server if available
      const nextIndex = (currentServerIndex + 1) % endpoints.length;
      if (nextIndex !== currentServerIndex) {
        setCurrentServerIndex(nextIndex);
        // Retry with next server after a short delay
        setTimeout(() => pingServer(), 1000);
        return;
      }

      setStatus(prev => ({
        ...prev,
        latency: null,
        online: false,
        lastCheck: new Date(),
        server: currentEndpoint
      }));

      // Stop initial loading state even if ping fails
      if (isRefreshing) {
        setIsRefreshing(false);
      }

      // Start form timeout for bad signal
      if (typeof window !== 'undefined' && window.startFormTimeoutWatch) {
        window.startFormTimeoutWatch();
      }
    } finally {
      setIsChecking(false);
    }
  }, [isChecking, lastFetchTime, currentServerIndex, timeout, isRefreshing]);

  // Form timeout watchdog
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let currentTimeoutId: NodeJS.Timeout | null = null;

    const startFormTimeoutWatch = () => {
      if (currentTimeoutId) {
        clearTimeout(currentTimeoutId);
      }

      currentTimeoutId = setTimeout(() => {
        currentTimeoutId = null;
        triggerTimeout();
      }, 10000);
    };

    const clearFormTimeoutWatch = () => {
      if (currentTimeoutId) {
        clearTimeout(currentTimeoutId);
      }
    };

    // Expose to global scope
    window.startFormTimeoutWatch = startFormTimeoutWatch;
    window.clearFormTimeoutWatch = clearFormTimeoutWatch;

    // Auto-watch for form submissions
    const handleFormSubmit = (event: Event) => {
      const form = event.target as HTMLFormElement;
      if (form && form.tagName === 'FORM') {
        const method = (form.getAttribute('method') || '').toLowerCase();
        if (method === 'post') {
          startFormTimeoutWatch();
        }
      }
    };

    document.addEventListener('submit', handleFormSubmit, true);

    return () => {
      document.removeEventListener('submit', handleFormSubmit, true);
      if (currentTimeoutId) {
        clearTimeout(currentTimeoutId);
      }
    };
  }, [triggerTimeout]);

  // Ping server periodically
  useEffect(() => {
    pingServer();
    const intervalId = setInterval(pingServer, interval);

    return () => clearInterval(intervalId);
  }, [pingServer, interval]);

  const getStatusText = () => {
    if (!status.online) return 'Offline';
    if (!status.latency) return 'Checking...';
    return `${status.latency}ms`;
  };

  // Listen for retry events
  useEffect(() => {
    const handleRetry = () => {
      pingServer();
    };

    window.addEventListener('retryConnection', handleRetry);
    return () => window.removeEventListener('retryConnection', handleRetry);
  }, [pingServer]);

  // Detect browser refresh and show loading state
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if page is being refreshed
    const isPageRefresh = (
      (window.performance as any).navigation &&
      (window.performance as any).navigation.type === 1
    ) || (
      window.performance.getEntriesByType &&
      (window.performance.getEntriesByType('navigation')[0] as any)?.type === 'reload'
    );

    if (isPageRefresh) {
      setIsRefreshing(true);
      
      // Clear refresh state after 500ms
      const refreshTimeout = setTimeout(() => {
        setIsRefreshing(false);
      }, 500);

      return () => clearTimeout(refreshTimeout);
    }
  }, []);

  // Show loading state during refresh
  const showLoadingState = isChecking || isRefreshing;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="flex items-center gap-1">
        {showLoadingState ? (
          // Signal bars with wave animation instead of spinner
          <SignalBars strength="offline" isLoading={true} />
        ) : (
          // Signal bars with actual strength
          <SignalBars strength={getSignalStrength()} />
        )}
        {showLatency && !isChecking && (
          <span className="text-xs font-medium text-white ml-1">
            {getStatusText()}
          </span>
        )}
        {isChecking && (
          <span className="text-xs font-medium text-gray-300">
            Checking...
          </span>
        )}
      </div>
    </div>
  );
};

// Extend global window interface
declare global {
  interface Window {
    startFormTimeoutWatch?: () => void;
    clearFormTimeoutWatch?: () => void;
  }
}

export default PinSignal;