import { Platform } from 'react-native';
import { fetchWithRetry } from './utils/fetchWithRetry';

// Prefer EXPO_PUBLIC_API_URL when provided (works for physical devices via LAN/Tunnel)
const envBase = process.env.EXPO_PUBLIC_API_URL;
const BASE_URL = envBase && typeof envBase === 'string' && envBase.length > 0
  ? `${envBase.replace(/\/$/, '')}/api`
  : (Platform.OS === 'android' ? 'http://10.0.2.2:4000/api' : 'http://localhost:4000/api');

export async function register(phone, name) {
  const res = await fetchWithRetry(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, name })
  }, { retries: 2, baseDelayMs: 400 });
  if (!res.ok) throw new Error('Failed to register');
  return res.json();
}

export async function verify(phone, otp) {
  const res = await fetchWithRetry(`${BASE_URL}/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, otp })
  }, { retries: 2, baseDelayMs: 400 });
  if (!res.ok) throw new Error('Failed to verify OTP');
  return res.json();
}

export async function createReport(token, { description, location, category, priority = 'Medium', tags = [], photoUrl, voiceNoteUrl }) {
  const res = await fetchWithRetry(`${BASE_URL}/reports`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ description, location, category, priority, tags, photoUrl, voiceNoteUrl })
  }, { retries: 2, baseDelayMs: 400 });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Failed to create report: ${res.status} ${txt}`);
  }
  return res.json();
}

export const api = { register, verify, createReport };


