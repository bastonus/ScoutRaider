/**
 * AIService for ScoutRaider Suite (Frontend Client).
 * Communicates with the FastAPI backend AI endpoints:
 * - Narrative generation (thematic storylines)
 * - Encoded pedagogical riddles
 * - Safety & physical strain audits
 * - MCP and external connector discovery
 */

export interface AIConfig {
    provider: 'gemini' | 'claude' | 'openai' | 'ollama';
    modelName?: string;
    endpointUrl?: string;
    temperature?: number;
}

export interface AIProviderStatus {
    offline_mode_ready: boolean;
    ollama: { available: boolean; endpoint: string; models: string[] };
    gemini: { configured: boolean };
    claude: { configured: boolean };
    openai: { configured: boolean };
}

export interface StagePayload {
    to_label: string;
    distance_m: number;
    azimut?: number;
    poi?: string | null;
}

export interface NarrativeResponse {
    theme_title: string;
    intro_story: string;
    stage_stories: Array<{
        stage_index: number;
        title: string;
        story_snippet: string;
        moral_or_challenge?: string;
    }>;
    outro_story: string;
    suggested_music_or_atmosphere?: string;
}

export interface RiddleResponse {
    riddle_text: string;
    solution_word: string;
    encoded_solution?: string;
    pedagogical_tip?: string;
}

export interface SafetyAlert {
    severity: 'info' | 'warning' | 'critical';
    stage_index?: number;
    title: string;
    description: string;
    recommendation: string;
}

export interface SafetyAuditResponse {
    global_rating: 'safe' | 'challenging' | 'dangerous';
    summary: string;
    alerts: SafetyAlert[];
    water_points_advice: string;
    emergency_contacts_needed: string[];
}

export interface ConnectorInfo {
    id: string;
    name: string;
    description: string;
    category: string;
    requires_api_key: boolean;
    is_enabled: boolean;
    website?: string;
}

const LOCAL_STORAGE_KEY = 'scoutraider_ai_config';

export class AIService {
    private static getBaseUrl(): string {
        if (typeof window !== 'undefined') {
            const host = window.location.hostname;
            if (host && host !== 'localhost' && host !== '127.0.0.1') {
                return ''; // Relative requests handled by reverse proxy (e.g. nginx in production)
            }
        }
        return 'http://localhost:8000';
    }

    static getConfig(): AIConfig {
        try {
            const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw) as Partial<AIConfig> & { apiKey?: string };
                // Migration : les anciennes clés fournisseur stockées dans le
                // navigateur ne sont plus utilisées ni conservées.
                if ("apiKey" in parsed) {
                    delete parsed.apiKey;
                    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(parsed));
                }
                return {
                    provider: parsed.provider || 'gemini',
                    modelName: parsed.modelName,
                    endpointUrl: parsed.endpointUrl,
                    temperature: typeof parsed.temperature === 'number' ? parsed.temperature : 0.7,
                };
            }
        } catch (e) {
            console.warn('Failed to parse AI config from localStorage', e);
        }
        return {
            provider: 'gemini',
            temperature: 0.7,
        };
    }

    static saveConfig(config: AIConfig): void {
        const clean: AIConfig = {
            provider: config.provider,
            modelName: config.modelName,
            endpointUrl: config.endpointUrl,
            temperature: config.temperature,
        };
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(clean));
    }

    static async generateNarrative(
        theme: string,
        stages: StagePayload[],
        targetTone: 'epic' | 'mysterious' | 'scout_classic' | 'humorous' = 'epic',
        scoutBranch: 'louveteaux' | 'eclaireurs' | 'ainés' | 'patrouille_libre' = 'eclaireurs'
    ): Promise<NarrativeResponse> {
        const config = this.getConfig();
        const res = await fetch(`${this.getBaseUrl()}/api/ai/narrative`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                theme,
                stages,
                target_tone: targetTone,
                scout_branch: scoutBranch,
                config
            })
        });

        if (!res.ok) {
            throw new Error(`AI narrative error: ${res.statusText}`);
        }
        return await res.json();
    }

    static async generateRiddle(
        poiName: string,
        poiType?: string,
        historicalHint?: string,
        targetModule: string = 'morse',
        difficulty: 'easy' | 'medium' | 'hard' = 'medium'
    ): Promise<RiddleResponse> {
        const config = this.getConfig();
        const res = await fetch(`${this.getBaseUrl()}/api/ai/riddle`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                poi_name: poiName,
                poi_type: poiType,
                historical_hint: historicalHint,
                target_module: targetModule,
                difficulty,
                config
            })
        });

        if (!res.ok) {
            throw new Error(`AI riddle error: ${res.statusText}`);
        }
        return await res.json();
    }

    static async auditSafety(
        stages: StagePayload[],
        totalDistanceKm: number,
        totalElevationGainM: number = 0,
        ageCategory: 'louveteaux' | 'eclaireurs' | 'ainés' = 'eclaireurs'
    ): Promise<SafetyAuditResponse> {
        const config = this.getConfig();
        const res = await fetch(`${this.getBaseUrl()}/api/ai/safety-audit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                stages,
                total_distance_km: totalDistanceKm,
                total_elevation_gain_m: totalElevationGainM,
                age_category: ageCategory,
                config
            })
        });

        if (!res.ok) {
            throw new Error(`Safety audit error: ${res.statusText}`);
        }
        return await res.json();
    }

    static async listConnectors(): Promise<ConnectorInfo[]> {
        const res = await fetch(`${this.getBaseUrl()}/api/connectors`);
        if (!res.ok) return [];
        return await res.json();
    }

    static async callMCP(method: string, params: Record<string, any> = {}): Promise<any> {
        const token = typeof localStorage !== 'undefined'
            ? localStorage.getItem('scoutraider_token')
            : null;
        const res = await fetch(`${this.getBaseUrl()}/api/mcp`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json, text/event-stream',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
                jsonrpc: '2.0',
                id: Date.now(),
                method,
                params
            })
        });
        if (!res.ok) throw new Error(`MCP Call Failed: ${res.statusText}`);
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('text/event-stream')) {
            const text = await res.text();
            const dataLine = text.split('\n').find((line) => line.startsWith('data:'));
            if (dataLine) return JSON.parse(dataLine.slice(5).trim());
        }
        return await res.json();
    }

    static async searchPOIs(latitude: number, longitude: number, radiusMeters: number = 2000, categories?: string[]): Promise<any> {
        const res = await fetch(`${this.getBaseUrl()}/api/connectors/search-pois`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                latitude,
                longitude,
                radius_meters: radiusMeters,
                categories
            })
        });
        if (!res.ok) return { pois: [], count: 0 };
        return await res.json();
    }

    static async getWeatherRisk(latitude: number, longitude: number, days: number = 3): Promise<any> {
        const res = await fetch(`${this.getBaseUrl()}/api/connectors/weather-risk`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                latitude,
                longitude,
                days
            })
        });
        if (!res.ok) return { status: 'error', warnings: [] };
        return await res.json();
    }

    static async checkAIStatus(): Promise<AIProviderStatus> {
        const res = await fetch(`${this.getBaseUrl()}/api/ai/status`);
        if (!res.ok) {
            return {
                offline_mode_ready: true,
                ollama: { available: false, endpoint: 'http://localhost:11434', models: [] },
                gemini: { configured: false },
                claude: { configured: false },
                openai: { configured: false },
            };
        }
        return await res.json();
    }
}
