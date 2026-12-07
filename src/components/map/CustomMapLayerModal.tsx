import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { addCustomMapLayer } from '../../logic/MapConfig';

export interface CustomMapLayerModalProps {
    onClose: () => void;
    onAdded?: (payload: { id: string; label: string }) => void;
}

type CustomFormState = {
    label: string;
    type: 'xyz' | 'wms';
    url: string;
    wmsLayer: string;
    wmsVersion: string;
    wmsFormat: string;
    maxZoom: string;
    attribution: string;
    wmsTransparent: boolean;
};

const EMPTY_CUSTOM_FORM: CustomFormState = {
    label: '',
    type: 'xyz',
    url: '',
    wmsLayer: '',
    wmsVersion: '1.3.0',
    wmsFormat: 'image/png',
    maxZoom: '18',
    attribution: '',
    wmsTransparent: false,
};

const fieldLabelStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontSize: '12px',
    fontWeight: 700,
    color: 'rgba(255,255,255,0.7)',
};

const inputStyle: React.CSSProperties = {
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '10px',
    padding: '11px 12px',
    color: '#fff',
    outline: 'none',
    fontSize: '13px',
};

const monoInputStyle: React.CSSProperties = {
    ...inputStyle,
    fontSize: '12.5px',
    fontFamily: 'monospace',
};

export default function CustomMapLayerModal({ onClose, onAdded }: CustomMapLayerModalProps) {
    const [form, setForm] = useState<CustomFormState>(EMPTY_CUSTOM_FORM);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, [onClose]);

    const update = <K extends keyof CustomFormState>(key: K, value: CustomFormState[K]) => {
        setForm(prev => ({ ...prev, [key]: value }));
        if (error) setError(null);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const label = form.label.trim();
        const url = form.url.trim();
        const maxZoom = Number(form.maxZoom);

        if (!label) {
            setError('Donnez un nom à ce fond de carte.');
            return;
        }
        if (!/^https?:\/\//i.test(url)) {
            setError('L’URL doit commencer par http:// ou https://.');
            return;
        }
        if (form.type === 'xyz' && !(url.includes('{z}') && url.includes('{x}') && url.includes('{y}'))) {
            setError('L’URL de tuiles doit contenir les jokers {z}, {x} et {y}.');
            return;
        }
        if (form.type === 'wms' && !form.wmsLayer.trim()) {
            setError('Indiquez le nom du calque WMS (paramètre LAYERS).');
            return;
        }
        if (!Number.isFinite(maxZoom) || maxZoom < 1 || maxZoom > 24) {
            setError('Le zoom maximal doit être compris entre 1 et 24.');
            return;
        }

        try {
            const { id } = addCustomMapLayer({
                label,
                url,
                type: form.type,
                maxZoom,
                attribution: form.attribution.trim() || '© Carte personnalisée',
                wmsLayer: form.wmsLayer.trim(),
                wmsVersion: form.wmsVersion,
                wmsFormat: form.wmsFormat,
                wmsTransparent: form.wmsTransparent,
            });
            onAdded?.({ id, label });
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Impossible d’ajouter ce fond de carte.');
        }
    };

    if (typeof document === 'undefined') return null;

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Ajouter un fond de carte personnalisé"
            style={{
                position: 'fixed', inset: 0, zIndex: 10050,
                background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(6px)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px',
            }}
            onClick={onClose}
        >
            <form
                onClick={e => e.stopPropagation()}
                onSubmit={handleSubmit}
                style={{
                    width: '100%', maxWidth: '580px', maxHeight: '100%', overflowY: 'auto',
                    background: '#0d1511', border: '1px solid rgba(110, 201, 126, 0.25)',
                    borderRadius: '18px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px',
                    boxShadow: '0 24px 80px rgba(0,0,0,0.85)',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                    <div>
                        <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#fff' }}>Ajouter un fond de carte</h2>
                        <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: 'rgba(255,255,255,0.45)', lineHeight: 1.5 }}>
                            Tuiles WMTS/XYZ ou flux WMS en projection EPSG:3857.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Fermer"
                        style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.45)', cursor: 'pointer', padding: '4px' }}
                    >
                        <X size={18} />
                    </button>
                </div>

                <label style={fieldLabelStyle}>
                    Nom du fond *
                    <input
                        autoFocus
                        value={form.label}
                        onChange={e => update('label', e.target.value)}
                        placeholder="Ex. IGN TOP 25 (miroir)"
                        style={inputStyle}
                    />
                </label>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'rgba(255,255,255,0.7)' }}>Type de flux</span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        {([
                            { value: 'xyz' as const, label: 'Tuiles WMTS / XYZ' },
                            { value: 'wms' as const, label: 'WMS' },
                        ]).map(option => (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => update('type', option.value)}
                                style={{
                                    flex: 1, padding: '10px 12px', borderRadius: '10px', cursor: 'pointer',
                                    fontSize: '12.5px', fontWeight: 700,
                                    background: form.type === option.value ? 'rgba(110, 201, 126, 0.14)' : 'rgba(255,255,255,0.03)',
                                    border: `1px solid ${form.type === option.value ? 'rgba(110, 201, 126, 0.45)' : 'rgba(255,255,255,0.08)'}`,
                                    color: form.type === option.value ? 'var(--accent-default)' : 'rgba(255,255,255,0.55)',
                                }}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>

                <label style={fieldLabelStyle}>
                    {form.type === 'wms' ? 'URL du service WMS *' : 'URL des tuiles *'}
                    <input
                        value={form.url}
                        onChange={e => update('url', e.target.value)}
                        placeholder={form.type === 'wms' ? 'https://exemple.fr/geoserver/wms' : 'https://exemple.fr/{z}/{x}/{y}.png'}
                        style={monoInputStyle}
                    />
                    <span style={{ fontSize: '11px', fontWeight: 500, color: 'rgba(255,255,255,0.35)', lineHeight: 1.4 }}>
                        {form.type === 'wms'
                            ? 'URL de base du service, sans paramètres GetMap. Ex. : https://ign.silverhorse.fr/geoserver/ign/wms avec le calque france_25k.'
                            : 'Les jokers {z}, {x} et {y} sont obligatoires.'}
                    </span>
                </label>

                {form.type === 'wms' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <label style={{ ...fieldLabelStyle, gridColumn: '1 / -1' }}>
                            Nom du calque WMS (LAYERS) *
                            <input
                                value={form.wmsLayer}
                                onChange={e => update('wmsLayer', e.target.value)}
                                placeholder="Ex. france_25k"
                                style={monoInputStyle}
                            />
                        </label>
                        <label style={fieldLabelStyle}>
                            Version WMS
                            <select
                                value={form.wmsVersion}
                                onChange={e => update('wmsVersion', e.target.value)}
                                style={inputStyle}
                            >
                                <option value="1.3.0">1.3.0</option>
                                <option value="1.1.1">1.1.1</option>
                            </select>
                        </label>
                        <label style={fieldLabelStyle}>
                            Format d’image
                            <select
                                value={form.wmsFormat}
                                onChange={e => update('wmsFormat', e.target.value)}
                                style={inputStyle}
                            >
                                <option value="image/png">PNG</option>
                                <option value="image/jpeg">JPEG</option>
                            </select>
                        </label>
                        <label style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 600, color: 'rgba(255,255,255,0.6)' }}>
                            <input
                                type="checkbox"
                                checked={form.wmsTransparent}
                                onChange={e => update('wmsTransparent', e.target.checked)}
                            />
                            Fond transparent
                        </label>
                    </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <label style={fieldLabelStyle}>
                        Zoom maximal
                        <input
                            type="number"
                            min={1}
                            max={24}
                            value={form.maxZoom}
                            onChange={e => update('maxZoom', e.target.value)}
                            style={inputStyle}
                        />
                    </label>
                    <label style={fieldLabelStyle}>
                        Attribution
                        <input
                            value={form.attribution}
                            onChange={e => update('attribution', e.target.value)}
                            placeholder="© IGN"
                            style={inputStyle}
                        />
                    </label>
                </div>

                {error && (
                    <div role="alert" style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.35)', color: '#fca5a5', fontSize: '12.5px', lineHeight: 1.4 }}>
                        {error}
                    </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '4px' }}>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{ padding: '10px 16px', borderRadius: '10px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}
                    >
                        Annuler
                    </button>
                    <button
                        type="submit"
                        style={{ padding: '10px 18px', borderRadius: '10px', background: 'var(--accent-default)', border: '1px solid var(--accent-default)', color: '#07120a', cursor: 'pointer', fontSize: '13px', fontWeight: 800 }}
                    >
                        Ajouter le fond
                    </button>
                </div>
            </form>
        </div>,
        document.body,
    );
}
