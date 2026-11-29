export interface HealthResponse {
  status: 'healthy' | 'degraded';
  database: 'up' | 'down';
}

/** Estado de conectividade exibido na interface. */
export type ApiConnectionState = 'checking' | 'online' | 'degraded' | 'offline';
