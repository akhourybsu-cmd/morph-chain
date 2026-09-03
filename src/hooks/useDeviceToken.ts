import { useState, useEffect } from 'react';

const DEVICE_TOKEN_KEY = 'morph_device_token';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getOrCreateDeviceToken(): string {
  let token = localStorage.getItem(DEVICE_TOKEN_KEY);
  if (!token || !UUID_PATTERN.test(token)) {
    token = crypto.randomUUID();
    localStorage.setItem(DEVICE_TOKEN_KEY, token);
  }
  return token;
}

/**
 * Generates or retrieves a persistent anonymous device token
 * Used for tracking guest sessions without PII
 */
export function useDeviceToken(): string {
  const [token, setToken] = useState<string>('');

  useEffect(() => {
    setToken(getOrCreateDeviceToken());
  }, []);

  return token;
}

/**
 * Get device token synchronously (for non-hook contexts)
 */
export function getDeviceToken(): string {
  return getOrCreateDeviceToken();
}
