import { useEffect, useRef, useState } from 'react';

export function useOnlineStatus(onReconnect?: () => void): boolean {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const prevRef = useRef(isOnline);
  const onReconnectRef = useRef(onReconnect);

  useEffect(() => {
    onReconnectRef.current = onReconnect;
  }, [onReconnect]);

  useEffect(() => {
    const handleOnline = () => {
      const wasOffline = !prevRef.current;
      prevRef.current = true;
      setIsOnline(true);
      if (wasOffline) {
        onReconnectRef.current?.();
      }
    };

    const handleOffline = () => {
      prevRef.current = false;
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
