import { Platform } from 'react-native';

/**
 * Dynamic API Configuration
 * - On Web Browser (localhost:8081): Automatically uses http://localhost:5000
 * - On Mobile Device / Expo Go: Uses laptop LAN IP or Cloud URL
 */
const CLOUD_URL = 'https://95qpj8azj6.preview.c40.airoapp.ai';

function getApiUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location && window.location.hostname) {
    const host = window.location.hostname;
    return `http://${host}:5000`;
  }
  return 'http://localhost:5000';
}

export const API_URL = getApiUrl();

