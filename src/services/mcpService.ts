/**
 * mcpService.ts — Client for the ScoutRaider MCP / API-key endpoints.
 *
 * Used by the account page to create durable keys, bootstrap a temporary guest
 * workspace, copy ready-to-paste client configuration and call MCP tools.
 */
import { API_BASE } from './api';

export interface McpInfo {
  server: string;
  version: string;
  mcp_version: string;
  endpoint: string;
  authentication: Record<string, string>;
  clients: Record<string, any>;
  capabilities: { tools: number; resources: number; prompts: number };
  catalog?: { modules: number; with_settings: number; hint?: string };
  limits: Record<string, number>;
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  is_active: boolean;
  is_guest: boolean;
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string | null;
}

export interface GuestSession {
  access_token: string;
  token: string;
  api_key: string;
  token_type: string;
  guest: boolean;
  user: { id: string; username: string; email: string };
  scopes: string[];
  expires_at: string;
  mcp_endpoint: string;
}

export interface ConnectorLink {
  server_url: string;
  brief_url: string;
  read_url: string;
  endpoint: string;
  token: string;
  key_id: string;
  expires_at: string | null;
  connection_status_url: string;
  claude: {
    title: string;
    steps: string[];
    server_url_field: string;
  };
  any_ai?: {
    json: string;
    direct: string;
    hint: string;
  };
  warning: string;
}

export interface ConnectorStatus {
  key_id: string;
  connected: boolean;
  last_used_at: string | null;
  expires_at: string | null;
  expired: boolean;
  is_guest: boolean;
  status: 'waiting' | 'connected' | 'expired';
}

export interface McpToolResult {
  content: Array<{ type: string; text?: string; data?: string; mimeType?: string }>;
  structuredContent?: any;
  isError?: boolean;
}

function token(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem('scoutraider_token');
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const current = token();
  return {
    'Content-Type': 'application/json',
    ...(current ? { Authorization: `Bearer ${current}` } : {}),
    ...extra,
  };
}

async function parse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = (data as any)?.detail;
    throw new Error(typeof detail === 'string' ? detail : `Erreur HTTP ${response.status}`);
  }
  return data as T;
}

export const mcpApi = {
  baseUrl(): string {
    return API_BASE;
  },

  endpoint(): string {
    const base = API_BASE || (typeof window !== 'undefined' ? window.location.origin : '');
    return `${base}/api/mcp`;
  },

  async getInfo(): Promise<McpInfo> {
    return parse<McpInfo>(await fetch(`${API_BASE}/api/mcp/info`));
  },

  async listKeys(): Promise<{ guest: boolean; keys: ApiKeyRecord[] }> {
    return parse(await fetch(`${API_BASE}/api/api-keys`, { headers: authHeaders() }));
  },

  async createKey(name: string, scopes: string[], expiresInDays = 365): Promise<ApiKeyRecord & { key: string }> {
    return parse(await fetch(`${API_BASE}/api/api-keys`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ name, scopes, expires_in_days: expiresInDays }),
    }));
  },

  async revokeKey(keyId: string): Promise<void> {
    const response = await fetch(`${API_BASE}/api/api-keys/${keyId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (!response.ok && response.status !== 204) {
      throw new Error('Impossible de révoquer la clé.');
    }
  },

  async createGuestSession(label = 'Session IA temporaire', ttlHours = 24): Promise<GuestSession> {
    return parse(await fetch(`${API_BASE}/api/mcp/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label, ttl_hours: ttlHours }),
    }));
  },

  async createConnectorLink(ttlHours = 24): Promise<ConnectorLink> {
    return parse(await fetch(`${API_BASE}/api/mcp/connect-link`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ ttl_hours: ttlHours }),
    }));
  },

  async getConnectionStatus(keyId: string): Promise<ConnectorStatus> {
    return parse(await fetch(`${API_BASE}/api/mcp/connection-status?key_id=${encodeURIComponent(keyId)}`));
  },

  async listTools(): Promise<Array<{ name: string; title?: string; description: string }>> {
    const data = await parse<{ tools: any[] }>(await fetch(`${API_BASE}/api/mcp/schema`));
    return data.tools || [];
  },

  async callTool(name: string, args: Record<string, any> = {}, apiKey?: string): Promise<McpToolResult> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    };
    const key = apiKey || token();
    if (key) headers.Authorization = `Bearer ${key}`;
    const response = await fetch(`${API_BASE}/api/mcp`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: `web_${Date.now()}`,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    });
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('text/event-stream')) {
      const text = await response.text();
      const dataLine = text.split('\n').find((line) => line.startsWith('data:'));
      if (!dataLine) throw new Error('Réponse MCP vide.');
      const payload = JSON.parse(dataLine.slice(5).trim());
      return payload.result ?? payload;
    }
    const payload = await parse<any>(response);
    return payload.result ?? payload;
  },

  configSnippet(apiKey: string): string {
    return JSON.stringify({
      mcpServers: {
        scoutraider: {
          type: 'http',
          url: this.endpoint(),
          headers: { Authorization: `Bearer ${apiKey}` },
        },
      },
    }, null, 2);
  },
};
