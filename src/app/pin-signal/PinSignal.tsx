'use client';

import React, { useState, useEffect, useCallback } from 'react';
import SignalBars from './SignalBars';
import { useConnectionTimeout } from '../components/GlobalTimeoutOverlay';

// Extend global window interface
declare global {
  interface Window {
    startFormTimeoutWatch?: () => void;
    clearFormTimeoutWatch?: () => void;
  }
}

interface PingStatus {
  latency: number | null;
  online: boolean;
  lastCheck: Date;
  server?: string;
  clientIP?: string;
  jitter?: number;
  packetLoss?: number;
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
  interval = 8000,
  timeout = 10000,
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
    
    // Try multiple endpoints for reliability
    return [
      'http://localhost:3000/api/ping', // Correct port 3000
      'https://kasira-dawa.leeasy.id/api/ping',
      'https://httpbin.org/status/200' // Fallback endpoint
    ];
  };

  const [status, setStatus] = useState<PingStatus>({
    latency: null,
    online: false,
    lastCheck: new Date(),
    jitter: 0,
    packetLoss: 0
  });

  const [pingHistory, setPingHistory] = useState<number[]>([]);
  const [consecutiveFailures, setConsecutiveFailures] = useState(0);
  const [lastSuccessfulPing, setLastSuccessfulPing] = useState<number | null>(null);
  const [networkType, setNetworkType] = useState<string>('');
  const [downlink, setDownlink] = useState<number>(0);
  const [rtt, setRtt] = useState<number>(0);

  const [isChecking, setIsChecking] = useState(false);
  const [lastFetchTime, setLastFetchTime] = useState(0);
  const [maxRetries, setMaxRetries] = useState(0);
  const [currentServerIndex, setCurrentServerIndex] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(true); // Start with loading state
  const [isMounted, setIsMounted] = useState(false); // Track client-side mount
  const { triggerTimeout, clearTimeout: clearGlobalTimeout } = useConnectionTimeout();

  // Safe navigator access helper
  const isNavigatorOnline = (): boolean => {
    if (typeof window === 'undefined' || !('navigator' in window)) {
      return true; // Default to true for server-side rendering
    }
    return navigator.onLine;
  };

  const getSignalStrength = (): 'good' | 'medium' | 'poor' | 'offline' => {
    // Return consistent value during SSR and initial render
    if (!isMounted) {
      return 'medium'; // Consistent fallback for SSR
    }
    
    // Prioritize device network behavior over server ping
    const isDeviceOffline = !isNavigatorOnline() || 
                           networkType === 'none' || 
                           networkType === 'slow-2g' || 
                           networkType === 'slow-gprs';
    
    if (isDeviceOffline) {
      return 'offline';
    }
    
    // Prioritize server ping latency over device metrics for accuracy
    if (!status.online) {
      return 'offline';
    }
    
    if (status.latency) {
      if (status.latency < 100) {
        return 'good';
      }
      if (status.latency < 300) {
        return 'medium';
      }
      return 'poor';
    }
    
    // Fallback to device metrics only if server latency is unavailable
    if (downlink && rtt) {
      if (rtt < 200 && downlink >= 5) {
        return 'good';
      }
      if (rtt < 500 && downlink >= 2) {
        return 'medium';
      }
      if (rtt < 1000 && downlink >= 1) {
        return 'poor';
      }
    }
    
    return 'medium';
  };

  // Set isMounted to true after component mounts on client
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Monitor network connection directly from device
  useEffect(() => {
    if (typeof window === 'undefined' || !('navigator' in window)) return;

    const updateNetworkStatus = () => {
      // Safe access to connection API
      if (typeof window === 'undefined' || !('navigator' in window)) return;
      
      const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
      
      // Get device online status first - prioritize navigator.onLine
      const isDeviceOnline = isNavigatorOnline();
      
      if (connection) {
        const effectiveType = connection.effectiveType;
        const downlinkSpeed = connection.downlink;
        const rtt = connection.rtt;
        
        setNetworkType(effectiveType || 'unknown');
        setDownlink(downlinkSpeed || 0);
        setRtt(rtt || 0);
        
        // Enhanced offline detection - prioritize navigator.onLine
        const isOffline = !isDeviceOnline || 
                           effectiveType === 'none' || 
                           effectiveType === 'slow-2g' || 
                           effectiveType === 'slow-gprs';
        
        // Update status based on device online status
        if (isOffline) {
          console.log('🔴 Device is OFFLINE - setting status to offline');
          setStatus(prev => ({
            ...prev,
            online: false,
            latency: null,
            lastCheck: new Date()
          }));
          // Trigger timeout overlay when device goes offline
          triggerTimeout();
        } else {
          // Device is online - use device metrics for latency
          const deviceLatency = rtt || 100; // Use RTT or default 100ms
          
          // console.log('🟢 Device is ONLINE - setting status to online with latency:', deviceLatency);
          setStatus(prev => ({
            ...prev,
            online: true,
            latency: deviceLatency,
            lastCheck: new Date()
          }));
          // Clear timeout overlay when device comes online
          clearGlobalTimeout();
        }
      } else {
        // No connection API - fallback to navigator.onLine
        if (!isDeviceOnline) {
          // console.log('🔴 Device is OFFLINE (no connection API)');
          setStatus(prev => ({
            ...prev,
            online: false,
            latency: null,
            lastCheck: new Date()
          }));
          
          // Trigger timeout overlay when device goes offline
          triggerTimeout();
        } else {
          // console.log('🟢 Device is ONLINE (no connection API)');
          setStatus(prev => ({
            ...prev,
            online: true,
            latency: 100, // Default latency
            lastCheck: new Date()
          }));
          
          // Clear timeout overlay when device comes online
          clearGlobalTimeout();
        }
      }
    };

    // Listen for online/offline events with immediate response
    const handleOnline = () => {
      // console.log('🟢 Device ONLINE event fired');
      updateNetworkStatus();
    };

    const handleOffline = () => {
      // console.log('🔴 Device OFFLINE event fired');
      updateNetworkStatus();
    };

    // Listen for network changes
    const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    if (connection) {
      connection.addEventListener('change', updateNetworkStatus);
      connection.addEventListener('typechange', updateNetworkStatus);
    }

    // Listen for online/offline events
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial status update
    updateNetworkStatus();

    // Set up continuous monitoring to catch any missed events
    let lastKnownOnlineStatus = isNavigatorOnline();
    const monitoringInterval = setInterval(() => {
      const currentOnlineStatus = isNavigatorOnline();
      const currentStatus = status.online;
      
      // Only update if browser status changed AND component status doesn't match
      if (currentOnlineStatus !== lastKnownOnlineStatus && currentOnlineStatus !== currentStatus) {
        // console.log('🔄 Browser status changed - updating immediately');
        lastKnownOnlineStatus = currentOnlineStatus;
        updateNetworkStatus();
      }
    }, 1000); // Check every second

    // Auto-trigger timeout if offline for more than 10 seconds
    const timeoutCheckInterval = setInterval(() => {
      if (!isNavigatorOnline()) {
        // console.log('🚨 Device offline for 10+ seconds - forcing timeout overlay');
        triggerTimeout();
      }
    }, 10000); // Check every 10 seconds

    return () => {
      if (connection) {
        connection.removeEventListener('change', updateNetworkStatus);
        connection.removeEventListener('typechange', updateNetworkStatus);
      }
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(monitoringInterval);
      clearInterval(timeoutCheckInterval);
    };
  }, []);

  const pingServer = useCallback(async () => {
    // Prevent multiple simultaneous fetches and rate limiting
    const now = Date.now();
    const timeSinceLastFetch = now - lastFetchTime;
    
    // Strict rate limiting: prevent if already checking OR if less than 10 seconds since last fetch
    if (isChecking || timeSinceLastFetch < 10000) {
      return;
    }
    
    // Don't ping if device is offline
    if (!isNavigatorOnline()) {
      // console.log('🚫 Skipping ping - device is offline');
      return;
    }
    
    setIsChecking(true);
    setLastFetchTime(now);
    
    const endpoints = getPingEndpoints();
    const currentEndpoint = endpoints[currentServerIndex];
    const start = performance.now();
    
    try {
      const controller = new AbortController();
      let timeoutId: NodeJS.Timeout | null = null;
      
      // Set timeout with proper cleanup
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error(`Request timeout after ${timeout}ms`));
        }, timeout);
      });
      
      // Race between fetch and timeout
      const fetchPromise = fetch(currentEndpoint, {
        method: 'GET',
        signal: controller.signal,
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      
      const response = await Promise.race([fetchPromise, timeoutPromise]) as Response;
      
      // Clear timeout if fetch completes first
      if (timeoutId) {
        clearTimeout(timeoutId);
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const end = performance.now();
      const roundTripTime = Math.round(end - start);
      
      // Parse server response for additional network info
      let responseData: any;
      try {
        responseData = await response.json();
      } catch (jsonError) {
        // Fallback for non-JSON responses (like httpbin.org)
        responseData = {
          status: 'ok',
          clientIP: 'unknown',
          serverTime: Date.now(),
          message: 'Fallback endpoint'
        };
      }
      
      const serverTime = responseData.serverTime || Date.now();
      
      // Calculate more accurate latency (half of round trip time)
      const latency = Math.round(roundTripTime / 2);
      
      // Update ping history for jitter calculation
      const newPingHistory = [...pingHistory, latency].slice(-10); // Keep last 10 pings
      setPingHistory(newPingHistory);
      
      // Calculate jitter (standard deviation of recent pings)
      let jitter = 0;
      if (newPingHistory.length > 1) {
        const avg = newPingHistory.reduce((a, b) => a + b, 0) / newPingHistory.length;
        const variance = newPingHistory.reduce((sum, ping) => sum + Math.pow(ping - avg, 2), 0) / newPingHistory.length;
        jitter = Math.round(Math.sqrt(variance));
      }
      
      // Calculate packet loss percentage based on consecutive failures
      const totalAttempts = consecutiveFailures + 1;
      const packetLoss = Math.round((consecutiveFailures / totalAttempts) * 100);

      // Only update status if device is still online
      if (isNavigatorOnline()) {
        setStatus({
          latency,
          online: true,
          lastCheck: new Date(),
          server: currentEndpoint,
          clientIP: responseData.clientIP,
          jitter,
          packetLoss
        });
      }
      
      // Reset consecutive failures on success
      setConsecutiveFailures(0);
      setMaxRetries(0); // Reset retry count
      setLastSuccessfulPing(now);

      // Stop initial loading state after first successful ping
      if (isRefreshing) {
        setIsRefreshing(false);
      }

      // Clear form timeout on good connection
      if (latency < 500 && typeof window !== 'undefined' && window.clearFormTimeoutWatch) {
        window.clearFormTimeoutWatch();
      }

    } catch (error) {
      // Don't treat AbortError as real failure
      if (error instanceof Error && error.name === 'AbortError') {
        return;
      }
      
      // Increment consecutive failures
      const newConsecutiveFailures = consecutiveFailures + 1;
      setConsecutiveFailures(newConsecutiveFailures);
      
      // Try next server if available
      const nextIndex = (currentServerIndex + 1) % endpoints.length;
      if (nextIndex !== currentServerIndex && maxRetries < 3) { 
        setCurrentServerIndex(nextIndex);
        setMaxRetries(maxRetries + 1);
        // Retry with next server after a short delay
        setTimeout(() => pingServer(), 10000);
        return;
      }

      // Calculate packet loss for failed ping
      const totalAttempts = newConsecutiveFailures + 1;
      const packetLoss = Math.round((newConsecutiveFailures / totalAttempts) * 100);

      // Only update status if device is still online
      if (isNavigatorOnline()) {
        setStatus(prev => ({
          ...prev,
          latency: null,
          online: false,
          lastCheck: new Date(),
          server: currentEndpoint,
          packetLoss
        }));
      }

      // Stop initial loading state even if ping fails
      if (isRefreshing) {
        setIsRefreshing(false);
      }

      // Start form timeout for bad signal
      if (typeof window !== 'undefined' && window.startFormTimeoutWatch) {
        window.startFormTimeoutWatch();
      }
      
      // Trigger timeout overlay if offline
      if (!isNavigatorOnline()) {
        triggerTimeout();
      }
    } finally {
      setIsChecking(false);
    }
  }, [timeout, maxRetries, isChecking, lastFetchTime, currentServerIndex, consecutiveFailures, pingHistory, isRefreshing, isMounted]); // All dependencies included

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
      // Don't auto-clear timeout on cleanup - let user manually close it
    };
  }, [triggerTimeout]);

  // Ping server periodically
  useEffect(() => {
    pingServer();
    const intervalId = setInterval(pingServer, interval);

    return () => {
      clearInterval(intervalId);
      // Don't auto-clear timeout on cleanup - let user manually close it
    };
  }, [pingServer, interval]);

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

  const getStatusText = () => {
    // Return consistent value during SSR and initial render
    if (!isMounted) {
      return 'Checking...'; // Consistent fallback for SSR
    }
    
    // Simple text: just show latency when online, 'Offline' when offline
    if (!status.online) {
      return 'Offline';
    }
    
    if (!status.latency) return 'Checking...';
    
    return `${status.latency}ms`;
  };

  // Show loading state during refresh
  const showLoadingState = isChecking || isRefreshing;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="flex items-center gap-1">
        <SignalBars strength={getSignalStrength()} />
        <span className="text-xs font-medium text-white ml-1">
          {getStatusText()}
        </span>
        {isChecking && (
          <span className="text-xs font-medium text-gray-300">
            Checking...
          </span>
        )}
      </div>
    </div>
  );
};

export default PinSignal;
