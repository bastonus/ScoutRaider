/**
 * PresetsManager.ts — Difficulty preset management.
 * Ported from legacy/utils/presets_manager.py
 */
import type { PresetsFile, PresetData, PresetOverrides, CategoryConstraints } from './types';

const DEFAULT_PRESET: PresetData = {
    name: 'Intermédiaire (Niveau 2)',
    polygonalisation: { tolerance_angle: 25, hors_piste: false, forcer_carrefours: true },
    weights: { carte_ign: 80, texte_clair: 20 },
    overrides: {}
};

export class PresetsManager {
    private data: PresetsFile = {
        active_preset: 'seconde_classe_1',
        factory: {
            seconde_classe_1: DEFAULT_PRESET,
            arret_de_promesse_1: {
                name: 'Débutant (Niveau 1)',
                polygonalisation: { tolerance_angle: 10, hors_piste: false, forcer_carrefours: true },
                weights: { carte_ign: 80, texte_clair: 20 },
                overrides: {}
            }
        },
        custom: {}
    };
    private _activeId: string | null = 'seconde_classe_1';
    private _activeData: PresetData | null = DEFAULT_PRESET;
    private _loaded = false;

    get isLoaded(): boolean { return this._loaded; }
    get activePresetId(): string | null { return this._activeId; }
    get activePreset(): PresetData | null { return this._activeData; }

    async load(): Promise<void> {
        try {
            const res = await fetch('config/presets.json');
            this.data = await res.json();
            this._activeId = this.data.active_preset;
            this.resolveActivePreset();
            this._loaded = true;
        } catch (e) {
            console.error('Failed to load presets.json:', e);
            this._loaded = true;
        }
    }

    private resolveActivePreset(): void {
        if (!this._activeId) {
            this._activeData = null;
            return;
        }
        this._activeData =
            this.data.factory[this._activeId] ||
            this.data.custom[this._activeId] ||
            null;

        if (!this._activeData) {
            console.warn(`Preset '${this._activeId}' not found.`);
        }
    }

    /** Get polygonalisation settings from the active preset */
    getPolygonalisationSettings(): {
        tolerance_angle: number;
        hors_piste: boolean;
        forcer_carrefours: boolean;
    } {
        if (!this._activeData?.polygonalisation) {
            return { tolerance_angle: 20, hors_piste: false, forcer_carrefours: true };
        }
        return this._activeData.polygonalisation;
    }

    /** Get the weight dictionary from the active preset */
    getWeights(): Record<string, number> {
        return this._activeData?.weights || { carte_ign: 80, texte_clair: 20 };
    }

    /** Get per-module overrides from the active preset */
    getOverrides(moduleName: string): PresetOverrides {
        return this._activeData?.overrides?.[moduleName] || {};
    }

    /** Merge base category constraints with preset overrides */
    applyOverridesToCategory(
        moduleName: string,
        categoryData: CategoryConstraints
    ): CategoryConstraints {
        const overrides = this.getOverrides(moduleName);
        if (!Object.keys(overrides).length) return categoryData;
        return { ...categoryData, ...overrides };
    }

    /** Switch to a different preset */
    setActivePreset(presetId: string): void {
        this._activeId = presetId;
        this.data.active_preset = presetId;
        this.resolveActivePreset();
    }

    /** Save a custom preset (in memory — persistence via StateManager) */
    saveCustomPreset(presetId: string, preset: PresetData): void {
        this.data.custom[presetId] = preset;
    }

    /** Remove a custom preset */
    removeCustomPreset(presetId: string): void {
        delete this.data.custom[presetId];
        if (this._activeId === presetId) {
            this._activeId = 'seconde_classe_1';
            this.data.active_preset = this._activeId;
            this.resolveActivePreset();
        }
    }

    /** Get all presets (factory + custom) with their display metadata */
    getAllPresets(): Array<PresetData & { id: string; isCustom: boolean }> {
        const result: Array<PresetData & { id: string; isCustom: boolean }> = [];
        for (const [id, data] of Object.entries(this.data.factory)) {
            result.push({ ...data, id, isCustom: false });
        }
        for (const [id, data] of Object.entries(this.data.custom)) {
            result.push({ ...data, id, isCustom: true });
        }
        return result;
    }

    /** Get a single preset by id (factory or custom). */
    getPreset(presetId: string): (PresetData & { id: string; isCustom: boolean }) | null {
        const factory = this.data.factory[presetId];
        if (factory) return { ...factory, id: presetId, isCustom: false };
        const custom = this.data.custom[presetId];
        if (custom) return { ...custom, id: presetId, isCustom: true };
        return null;
    }

    /** Get raw data (for persistence) */
    toJSON(): PresetsFile {
        return this.data;
    }
}

// Singleton
export const presetsManager = new PresetsManager();
