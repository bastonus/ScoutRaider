import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Layers, Key, HelpCircle, ExternalLink, Check, ChevronDown, Map as MapIcon, Plus, Trash2, X } from 'lucide-react';
import { useUI, useMapLayers } from '../../hooks';
import { PROVIDERS, CUSTOM_PROVIDER, removeCustomMapLayer } from '../../logic/MapConfig';
import CustomMapLayerModal from './CustomMapLayerModal';

function formatLayerLabel(id: string): string {
    return id
        .replace(/[._]/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .map(part => {
            const upper = part.toUpperCase();
            if (['IGN', 'OSM', 'WMS', 'WMTS', 'XYZ'].includes(upper)) return upper;
            if (/^SCAN\d+$/i.test(part)) return `Scan ${part.slice(4)}`;
            return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
        })
        .join(' ');
}

const fieldLabelStyle: React.CSSProperties = {
    fontSize: '10px',
    fontWeight: 700,
    color: 'var(--text-dim)',
    marginBottom: '4px',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
};

const keyHintStyle: React.CSSProperties = {
    fontSize: '11px',
    color: 'var(--text-dim)',
    lineHeight: 1.45,
};

// ── Component ──────────────────────────────────────────────────────────────────
interface MapSettingsModalProps {
    onClose: () => void;
}

export default function MapSettingsModal({ onClose }: MapSettingsModalProps) {
    const { activeIgnLayer, overlayIgnLayer, overlayOpacity, mapyApiKey, ignApiKey, dispatch } = useUI();
    const mapLayers = useMapLayers();
    const [activeTab, setActiveTab] = useState<'layers' | 'keys' | 'help'>('layers');
    const [isLayerSelectorOpen, setIsLayerSelectorOpen] = useState(false);
    const [showCustomForm, setShowCustomForm] = useState(false);
    const selectorRef = useRef<HTMLDivElement>(null);

    // Current layer info
    const currentLayerId = activeIgnLayer || 'PLAN.IGN';
    const currentLayer = mapLayers[currentLayerId] || mapLayers['PLAN.IGN'];

    const currentProvider = PROVIDERS[currentLayer.provider] || CUSTOM_PROVIDER;
    const currentLabel = currentLayer.label || formatLayerLabel(currentLayerId);
    const currentPreview = currentLayer.preview || currentProvider.preview;

    // Group layers by category
    const layersByCategory = useMemo(() => {
        const groups: Record<string, string[]> = {};
        Object.entries(mapLayers).forEach(([id, layer]) => {
            const cat = layer.category;
            if (!groups[cat]) groups[cat] = [];
            groups[cat].push(id);
        });
        return groups;
    }, [mapLayers]);

    // Close selector on click outside
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (selectorRef.current && !selectorRef.current.contains(e.target as Node)) {
                setIsLayerSelectorOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleLayerChange = (id: string) => {
        dispatch({ type: 'SET_IGN_LAYER', layer: id });
        setIsLayerSelectorOpen(false);
    };

    const handleKeyChange = (type: 'mapy' | 'ign', value: string) => {
        dispatch({
            type: 'SET_MAP_API_KEYS',
            mapyKey: type === 'mapy' ? value : undefined,
            ignKey: type === 'ign' ? value : undefined
        });
    };

    const closeCustomForm = () => setShowCustomForm(false);

    const handleDeleteCustomLayer = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        const label = mapLayers[id]?.label || formatLayerLabel(id);
        if (!removeCustomMapLayer(id)) return;
        if (currentLayerId === id) {
            dispatch({ type: 'SET_IGN_LAYER', layer: 'PLAN.IGN' });
        }
        dispatch({
            type: 'ADD_NOTIFICATION',
            message: `Fond de carte supprimé : ${label}`,
            notifType: 'info',
        });
    };

    const tabs: { id: 'layers' | 'keys' | 'help'; label: string; icon: React.ReactNode }[] = [
        { id: 'layers', label: 'Fond de carte', icon: <Layers size={18} /> },
        { id: 'keys', label: 'Avancé', icon: <Key size={18} /> },
        { id: 'help', label: 'Aide', icon: <HelpCircle size={18} /> },
    ];

    return (
        <div className="msm-backdrop" style={{ position: 'fixed', inset: 0, zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', boxSizing: 'border-box' }} onClick={onClose}>
            <div className="msm-dialog" style={{ background: '#0a0f0c', borderRadius: '20px', border: '1px solid rgba(110, 201, 126, 0.15)', boxShadow: '0 32px 80px rgba(0,0,0,0.95)', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>

                {/* ── SIDEBAR ── */}
                <div className="msm-sidebar">
                    <div className="msm-brand">
                        <span style={{ fontSize: '12px', fontWeight: 900, color: 'var(--accent-default)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Carte</span>
                    </div>

                    <div className="msm-tabs">
                        {tabs.map(tab => {
                            const active = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    className="msm-tab"
                                    data-active={active}
                                    onClick={() => setActiveTab(tab.id)}
                                    style={{
                                        background: active ? 'rgba(110, 201, 126, 0.1)' : 'transparent',
                                        borderLeftColor: active ? 'var(--accent-default)' : 'transparent',
                                        color: active ? '#fff' : 'rgba(255,255,255,0.45)',
                                        fontWeight: active ? 700 : 500,
                                    }}
                                >
                                    {tab.icon}
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="msm-spacer" />

                    <button
                        type="button"
                        className="msm-close"
                        onClick={onClose}
                        aria-label="Fermer les réglages et revenir à la carte"
                        title="Fermer les réglages et revenir à la carte"
                    >
                        <span className="msm-close-text">Retour à la carte</span>
                        <X className="msm-close-icon" size={18} />
                    </button>
                </div>

                {/* ── CONTENT AREA ── */}
                <div className="msm-content">

                    {activeTab === 'layers' && (
                        <div className="msm-layers">
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontSize: '10px', fontWeight: 800, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Fond de carte</div>
                                    <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'rgba(255,255,255,0.55)', lineHeight: 1.45 }}>
                                        Choisissez un fond, vérifiez l’aperçu, puis annotez dans la carte.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="msm-add"
                                    onClick={() => setShowCustomForm(true)}
                                >
                                    <Plus size={13} />
                                    Ajouter un fond
                                </button>
                            </div>

                            {/* ── Layer selector ── */}
                            <div ref={selectorRef}>
                                <button
                                    type="button"
                                    className="msm-selector"
                                    onClick={() => setIsLayerSelectorOpen(!isLayerSelectorOpen)}
                                    aria-expanded={isLayerSelectorOpen}
                                    aria-controls="msm-layer-list"
                                >
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                                        <MapIcon size={18} color="var(--accent-default)" style={{ flexShrink: 0 }} />
                                        <span style={{ minWidth: 0, textAlign: 'left' }}>
                                            <span style={{ display: 'block', fontWeight: 700, fontSize: '14px', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {currentLabel}
                                            </span>
                                            <span style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.45)', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {currentLayer.category}
                                            </span>
                                        </span>
                                    </span>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'var(--accent-default)', fontWeight: 700, flexShrink: 0 }}>
                                        Changer
                                        <ChevronDown size={18} style={{ transform: isLayerSelectorOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                                    </span>
                                </button>

                                {isLayerSelectorOpen && (
                                    <div id="msm-layer-list" className="msm-layer-list">
                                        {Object.entries(layersByCategory).map(([cat, ids]) => (
                                            <div key={cat}>
                                                <div style={{ padding: '8px 12px', fontSize: '10px', fontWeight: 800, color: 'var(--accent-default)', textTransform: 'uppercase', letterSpacing: '0.05em', opacity: 0.75 }}>
                                                    {cat}
                                                </div>
                                                {ids.map(id => {
                                                    const entry = mapLayers[id];
                                                    const selected = currentLayerId === id;
                                                    const label = entry?.label || formatLayerLabel(id);
                                                    return (
                                                        <div
                                                            key={id}
                                                            className="msm-layer-row"
                                                            style={{
                                                                borderRadius: '10px',
                                                                background: selected ? 'var(--accent-transparent)' : 'transparent',
                                                                border: `1px solid ${selected ? 'rgba(110, 201, 126, 0.3)' : 'transparent'}`,
                                                                transition: 'all 0.15s',
                                                            }}
                                                            onMouseEnter={e => { if (!selected) e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                                                            onMouseLeave={e => { if (!selected) e.currentTarget.style.background = 'transparent'; }}
                                                        >
                                                            <button
                                                                type="button"
                                                                className="msm-layer-main"
                                                                onClick={() => handleLayerChange(id)}
                                                                aria-pressed={selected}
                                                                style={{ color: selected ? '#fff' : 'rgba(255,255,255,0.7)' }}
                                                            >
                                                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: selected ? 700 : 500 }}>
                                                                        {label}
                                                                    </span>
                                                                    {entry?.needsKey && (
                                                                        <span title="Clé API requise" style={{ fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-secondary)', flexShrink: 0 }}>
                                                                            Clé
                                                                        </span>
                                                                    )}
                                                                    {entry?.isCustom && (
                                                                        <span style={{ fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-default)', opacity: 0.7, flexShrink: 0 }}>
                                                                            {entry.type === 'wms' ? 'WMS' : 'Tuiles'}
                                                                        </span>
                                                                    )}
                                                                </span>
                                                                {selected && <Check size={16} color="var(--accent-default)" strokeWidth={3} style={{ flexShrink: 0 }} />}
                                                            </button>
                                                            {entry?.isCustom && (
                                                                <button
                                                                    type="button"
                                                                    className="msm-delete"
                                                                    title="Supprimer ce fond de carte"
                                                                    aria-label={`Supprimer ${label}`}
                                                                    onClick={e => handleDeleteCustomLayer(e, id)}
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* ── Preview card ── */}
                            <div className="msm-provider-card">
                                <div className="msm-preview">
                                    {currentPreview ? (
                                        <img src={currentPreview} alt={`Aperçu du fond ${currentLabel}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                    ) : (
                                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1c2b23 0%, #0e1712 100%)' }}>
                                            <MapIcon size={48} color="var(--accent-default)" />
                                        </div>
                                    )}
                                    <span style={{ position: 'absolute', top: '8px', left: '8px', padding: '3px 7px', borderRadius: 'var(--sr-msm-badge-r, 999px)', background: 'rgba(0,0,0,0.65)', color: '#fff', fontSize: '10px', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                                        Aperçu
                                    </span>
                                    {currentProvider.logo && (
                                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '6px 8px', background: 'rgba(255,255,255,0.95)', display: 'flex', justifyContent: 'center' }}>
                                            <img src={currentProvider.logo} alt={currentProvider.name} style={{ maxHeight: '22px', maxWidth: '80%', objectFit: 'contain' }} />
                                        </div>
                                    )}
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, minWidth: 0 }}>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: 'var(--text-bright)', lineHeight: 1.25 }}>{currentLabel}</h2>
                                            {currentProvider.website && (
                                                <a
                                                    href={currentProvider.website}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    aria-label={`Site de ${currentProvider.name}`}
                                                    style={{ color: 'var(--accent-default)', display: 'inline-flex' }}
                                                >
                                                    <ExternalLink size={14} />
                                                </a>
                                            )}
                                        </div>
                                        <div style={{ fontSize: '11.5px', color: 'var(--text-dim)', marginTop: '3px' }}>
                                            {currentLayer.isCustom ? 'Fond personnalisé' : currentProvider.name}
                                        </div>
                                    </div>

                                    <p className="msm-provider-desc">
                                        {currentLayer.isCustom
                                            ? `${currentLayer.type === 'wms' ? 'Flux WMS' : 'Flux de tuiles'} personnalisé.`
                                            : currentProvider.description}
                                    </p>

                                    <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                            <button type="button" className="msm-primary" onClick={onClose}>
                                                <MapIcon size={14} />
                                                Annoter dans la carte
                                            </button>
                                        </div>
                                        <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', lineHeight: 1.4 }}>
                                            Changer de fond ne modifie pas vos itinéraires.
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* ── Technical details (collapsed) ── */}
                            <details className="msm-disclosure">
                                <summary>Détails techniques</summary>
                                <div className="msm-disclosure-body">
                                    <div className="msm-tech-grid">
                                        <div className="msm-detail-box">
                                            <div style={fieldLabelStyle}>ID du fond</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-primary)', fontFamily: 'monospace', wordBreak: 'break-all', lineHeight: 1.4 }}>{currentLayerId}</div>
                                        </div>
                                        <div className="msm-detail-box">
                                            <div style={fieldLabelStyle}>Attribution</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-primary)', lineHeight: 1.45 }}>{currentLayer.attribution}</div>
                                        </div>
                                        <div className="msm-detail-box">
                                            <div style={fieldLabelStyle}>Service</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                                                {currentLayer.serviceLabel || (currentLayer.isCustom ? (currentLayer.type === 'wms' ? 'WMS' : 'XYZ') : 'WMTS')}
                                            </div>
                                        </div>
                                        <div className="msm-detail-box">
                                            <div style={fieldLabelStyle}>Zoom max</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-primary)', lineHeight: 1.45 }}>{currentLayer.maxZoom}</div>
                                        </div>
                                    </div>
                                </div>
                            </details>

                            {/* ── Overlay (collapsed) ── */}
                            <details className="msm-disclosure">
                                <summary>Superposition (optionnel)</summary>
                                <div className="msm-disclosure-body">
                                    <div className="msm-overlay-grid">
                                        <div style={{ minWidth: 0 }}>
                                            <label htmlFor="msm-overlay-layer" style={{ ...fieldLabelStyle, display: 'block' }}>Couche superposée</label>
                                            <select
                                                id="msm-overlay-layer"
                                                className="msm-input"
                                                value={overlayIgnLayer || ''}
                                                onChange={(e) => dispatch({ type: 'SET_OVERLAY_LAYER', layer: e.target.value || null })}
                                            >
                                                <option value="">Aucune superposition</option>
                                                {Object.entries(mapLayers)
                                                    .filter(([id]) => id !== currentLayerId)
                                                    .map(([id, layer]) => (
                                                        <option key={id} value={id}>
                                                            {layer.label || formatLayerLabel(id)}
                                                        </option>
                                                    ))}
                                            </select>
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <label htmlFor="msm-overlay-opacity" style={{ ...fieldLabelStyle, display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                                                <span>Opacité</span>
                                                <span style={{ color: 'var(--accent-default)' }}>{Math.round((overlayOpacity ?? 0.45) * 100)}%</span>
                                            </label>
                                            <input
                                                id="msm-overlay-opacity"
                                                type="range"
                                                min={0}
                                                max={100}
                                                step={5}
                                                disabled={!overlayIgnLayer}
                                                value={Math.round((overlayOpacity ?? 0.45) * 100)}
                                                onChange={(e) => dispatch({ type: 'SET_OVERLAY_OPACITY', opacity: Number(e.target.value) / 100 })}
                                                style={{ width: '100%', accentColor: 'var(--accent-default)', cursor: overlayIgnLayer ? 'pointer' : 'not-allowed' }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </details>
                        </div>
                    )}

                    {activeTab === 'keys' && (
                        <div className="msm-keys">
                            <div>
                                <div style={{ fontSize: '10px', fontWeight: 800, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Avancé</div>
                                <h2 style={{ margin: '4px 0 0', fontSize: '22px', fontWeight: 800, color: 'var(--text-bright)' }}>Clés API</h2>
                                <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--text-dim)', lineHeight: 1.6 }}>
                                    Optionnel. Requis seulement pour les fonds marqués « Clé » (Scan 25/100, Mapy.cz).
                                </p>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label htmlFor="msm-mapy-key" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>Clé REST Mapy.cz</label>
                                    <div style={{ position: 'relative' }}>
                                        <input
                                            id="msm-mapy-key"
                                            className="msm-input msm-key-input"
                                            type="password"
                                            value={mapyApiKey || ''}
                                            onChange={e => handleKeyChange('mapy', e.target.value)}
                                            placeholder="votre_cle_api_mapy_cz"
                                            autoComplete="off"
                                            spellCheck={false}
                                        />
                                        <div style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', color: mapyApiKey ? 'var(--accent-default)' : 'rgba(255,255,255,0.2)', pointerEvents: 'none' }}>
                                            {mapyApiKey ? <Check size={16} /> : <Key size={16} />}
                                        </div>
                                    </div>
                                    <span style={keyHintStyle}>Pour Outdoor, Winter et Satellite Mapy.cz.</span>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label htmlFor="msm-ign-key" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>Clé HASH IGN (Communautés)</label>
                                    <div style={{ position: 'relative' }}>
                                        <input
                                            id="msm-ign-key"
                                            className="msm-input msm-key-input"
                                            type="password"
                                            value={ignApiKey || ''}
                                            onChange={e => handleKeyChange('ign', e.target.value)}
                                            placeholder="votre_cle_hash_ign"
                                            autoComplete="off"
                                            spellCheck={false}
                                        />
                                        <div style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', color: ignApiKey ? 'var(--accent-default)' : 'rgba(255,255,255,0.2)', pointerEvents: 'none' }}>
                                            {ignApiKey ? <Check size={16} /> : <Key size={16} />}
                                        </div>
                                    </div>
                                    <span style={keyHintStyle}>Pour Scan 25, Scan 50 et Cassini.</span>
                                </div>
                            </div>

                            <button type="button" className="msm-link" onClick={() => setActiveTab('help')}>
                                <HelpCircle size={14} />
                                Où trouver ma clé ?
                            </button>
                        </div>
                    )}

                    {activeTab === 'help' && (
                        <div className="msm-help">
                            <div>
                                <div style={{ fontSize: '10px', fontWeight: 800, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Aide</div>
                                <h2 style={{ margin: '4px 0 0', fontSize: '22px', fontWeight: 800, color: 'var(--text-bright)' }}>Obtenir une clé</h2>
                                <p style={{ margin: '8px 0 0', fontSize: '13px', color: 'var(--text-dim)', lineHeight: 1.6 }}>
                                    Uniquement si un fond marqué « Clé » le demande.
                                </p>
                            </div>

                            <details className="msm-disclosure">
                                <summary>IGN Scan 25/100</summary>
                                <div className="msm-disclosure-body">
                                    <ol className="msm-help-steps">
                                        <li>Rendez-vous sur <a href="https://www.cartes.gouv.fr" target="_blank" rel="noopener noreferrer">cartes.gouv.fr</a> et créez un compte.</li>
                                        <li>Ouvrez l’onglet <strong>Communautés</strong> et cherchez <em>« Scan 25 / 100 »</em>.</li>
                                        <li>Demandez à rejoindre la communauté.</li>
                                        <li>Dans votre <strong>Tableau de bord</strong>, copiez la clé <strong>HASH</strong>.</li>
                                        <li>Collez-la dans l’onglet <strong>Avancé</strong> de cette fenêtre.</li>
                                    </ol>
                                </div>
                            </details>

                            <details className="msm-disclosure">
                                <summary>Mapy.cz (Outdoor & Satellite)</summary>
                                <div className="msm-disclosure-body">
                                    <ol className="msm-help-steps">
                                        <li>Rendez-vous sur <a href="https://developer.mapy.com" target="_blank" rel="noopener noreferrer">developer.mapy.com</a>.</li>
                                        <li>Inscrivez-vous chez Seznam ou connectez-vous.</li>
                                        <li>Ouvrez un projet (par exemple « ScoutRaider »).</li>
                                        <li>Demandez une <strong>clé API REST</strong>.</li>
                                        <li>Collez-la dans l’onglet <strong>Avancé</strong> de cette fenêtre.</li>
                                    </ol>
                                </div>
                            </details>
                        </div>
                    )}

                    {showCustomForm && (
                        <CustomMapLayerModal
                            onClose={closeCustomForm}
                            onAdded={({ id, label }) => {
                                dispatch({ type: 'SET_IGN_LAYER', layer: id });
                                dispatch({
                                    type: 'ADD_NOTIFICATION',
                                    message: `Fond de carte ajouté : ${label}`,
                                    notifType: 'info',
                                });
                            }}
                        />
                    )}
                </div>
            </div>

            <style>{`
                .msm-backdrop { padding: 16px; }
                .msm-dialog {
                    width: 900px;
                    max-width: 100%;
                    height: 650px;
                    max-height: 100%;
                    box-sizing: border-box;
                    display: flex;
                }
                .msm-sidebar {
                    width: 220px;
                    flex-shrink: 0;
                    border-right: 1px solid rgba(255,255,255,0.06);
                    display: flex;
                    flex-direction: column;
                    padding: 24px 0;
                    background: rgba(255,255,255,0.01);
                    box-sizing: border-box;
                }
                .msm-brand { padding: 0 24px; margin-bottom: 28px; }
                .msm-tabs { display: flex; flex-direction: column; }
                .msm-tab {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    width: 100%;
                    padding: 12px 24px;
                    box-sizing: border-box;
                    cursor: pointer;
                    transition: background 0.2s, color 0.2s;
                    font-family: inherit;
                    font-size: 13px;
                    border: 0;
                    border-left: 4px solid transparent;
                    background: transparent;
                    text-align: left;
                }
                .msm-spacer { flex: 1; }
                .msm-close {
                    margin: 0 24px;
                    padding: 11px 12px;
                    background: rgba(255,255,255,0.03);
                    border: 1px solid rgba(255,255,255,0.08);
                    border-radius: 10px;
                    color: rgba(255,255,255,0.6);
                    cursor: pointer;
                    font-family: inherit;
                    font-size: 12.5px;
                    font-weight: 600;
                    transition: all 0.2s;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                }
                .msm-close:hover { background: rgba(255,255,255,0.06); color: #fff; }
                .msm-close-icon { display: none; }
                .msm-content {
                    flex: 1;
                    min-width: 0;
                    min-height: 0;
                    display: flex;
                    flex-direction: column;
                    position: relative;
                    background: linear-gradient(135deg, rgba(14,22,17,1) 0%, rgba(10,15,12,1) 100%);
                }
                .msm-layers {
                    flex: 1;
                    min-height: 0;
                    padding: 24px 28px;
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                    overflow-y: auto;
                    overflow-x: hidden;
                    box-sizing: border-box;
                }
                .msm-add {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 7px 11px;
                    border-radius: 8px;
                    background: rgba(110, 201, 126, 0.1);
                    border: 1px solid rgba(110, 201, 126, 0.25);
                    color: var(--accent-default);
                    cursor: pointer;
                    font-family: inherit;
                    font-size: 11px;
                    font-weight: 700;
                    white-space: nowrap;
                    flex-shrink: 0;
                }
                .msm-add:hover { background: rgba(110, 201, 126, 0.16); }
                .msm-selector {
                    width: 100%;
                    height: 52px;
                    box-sizing: border-box;
                    padding: 0 16px;
                    background: rgba(110, 201, 126, 0.05);
                    border: 1px solid rgba(110, 201, 126, 0.2);
                    border-radius: 14px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    color: #fff;
                    cursor: pointer;
                    transition: all 0.2s;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                    font-family: inherit;
                }
                .msm-selector:hover { border-color: var(--accent-default); background: rgba(110, 201, 126, 0.08); }
                .msm-layer-list {
                    margin-top: 10px;
                    max-height: min(300px, 38dvh);
                    overflow-y: auto;
                    overflow-x: hidden;
                    background: #111814;
                    border: 1px solid rgba(110, 201, 126, 0.3);
                    border-radius: 14px;
                    box-shadow: 0 12px 32px rgba(0,0,0,0.55);
                    padding: 8px;
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                    box-sizing: border-box;
                    animation: msmSlideDown 0.18s ease-out;
                }
                .msm-layer-row { display: flex; align-items: center; gap: 2px; min-width: 0; }
                .msm-layer-main {
                    flex: 1;
                    min-width: 0;
                    padding: 10px 12px;
                    background: transparent;
                    border: none;
                    color: inherit;
                    cursor: pointer;
                    font-family: inherit;
                    font-size: 13px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    text-align: left;
                }
                .msm-delete {
                    background: transparent;
                    border: none;
                    padding: 8px;
                    color: rgba(255,255,255,0.35);
                    cursor: pointer;
                    display: flex;
                    flex-shrink: 0;
                }
                .msm-delete:hover { color: var(--semantic-danger, #ef4444); }
                .msm-provider-card {
                    background: rgba(255,255,255,0.02);
                    border: 1px solid rgba(255,255,255,0.05);
                    border-radius: 18px;
                    padding: 18px;
                    display: flex;
                    gap: 20px;
                    box-shadow: 0 8px 24px rgba(0,0,0,0.2);
                    box-sizing: border-box;
                }
                .msm-preview {
                    width: 180px;
                    height: 180px;
                    border-radius: 14px;
                    overflow: hidden;
                    flex-shrink: 0;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                    position: relative;
                    background: #fff;
                }
                .msm-provider-desc {
                    margin: 0;
                    font-size: 12.5px;
                    color: rgba(255,255,255,0.6);
                    line-height: 1.55;
                    display: -webkit-box;
                    -webkit-line-clamp: 3;
                    -webkit-box-orient: vertical;
                    overflow: hidden;
                }
                .msm-primary {
                    display: inline-flex;
                    align-items: center;
                    gap: 7px;
                    padding: 9px 14px;
                    border-radius: 10px;
                    border: 1px solid var(--accent-default);
                    background: var(--accent-default);
                    color: #141519;
                    cursor: pointer;
                    font-family: inherit;
                    font-size: 12px;
                    font-weight: 800;
                    white-space: nowrap;
                    transition: background 0.15s;
                }
                .msm-primary:hover { background: var(--accent-hover); }
                .msm-disclosure {
                    background: rgba(255,255,255,0.02);
                    border: 1px solid var(--border-subtle);
                    border-radius: 12px;
                    flex-shrink: 0;
                }
                .msm-disclosure > summary {
                    list-style: none;
                    cursor: pointer;
                    padding: 12px 14px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                    font-size: 11px;
                    font-weight: 800;
                    color: var(--text-dim);
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                }
                .msm-disclosure > summary::-webkit-details-marker { display: none; }
                .msm-disclosure > summary::after {
                    content: '+';
                    font-size: 16px;
                    line-height: 1;
                    color: var(--accent-default);
                    font-weight: 700;
                }
                .msm-disclosure[open] > summary::after { content: '−'; }
                .msm-disclosure-body { padding: 0 14px 14px; }
                .msm-tech-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
                .msm-detail-box {
                    padding: 11px 12px;
                    background: rgba(255,255,255,0.03);
                    border-radius: 10px;
                    border: 1px solid rgba(255,255,255,0.05);
                    min-width: 0;
                }
                .msm-overlay-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: center; }
                .msm-input {
                    width: 100%;
                    box-sizing: border-box;
                    background: rgba(255,255,255,0.04);
                    border: 1px solid var(--border-subtle);
                    border-radius: 10px;
                    padding: 10px 12px;
                    color: var(--text-primary);
                    outline: none;
                    font-family: inherit;
                    font-size: 13px;
                }
                .msm-input:focus { border-color: var(--accent-default); }
                .msm-key-input { padding-right: 40px; font-family: monospace; }
                .msm-keys, .msm-help {
                    flex: 1;
                    min-height: 0;
                    padding: 28px;
                    display: flex;
                    flex-direction: column;
                    gap: 20px;
                    overflow-y: auto;
                    overflow-x: hidden;
                    box-sizing: border-box;
                }
                .msm-link {
                    align-self: flex-start;
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 0;
                    background: none;
                    border: none;
                    color: var(--accent-default);
                    cursor: pointer;
                    font-family: inherit;
                    font-size: 12px;
                    font-weight: 600;
                }
                .msm-link:hover { color: var(--accent-hover); }
                .msm-help-steps {
                    margin: 0;
                    padding-left: 18px;
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                    font-size: 12.5px;
                    color: rgba(255,255,255,0.7);
                    line-height: 1.55;
                }
                .msm-help-steps a { color: var(--accent-default); font-weight: 700; }

                .msm-tab:focus-visible,
                .msm-close:focus-visible,
                .msm-add:focus-visible,
                .msm-selector:focus-visible,
                .msm-layer-main:focus-visible,
                .msm-delete:focus-visible,
                .msm-primary:focus-visible,
                .msm-link:focus-visible,
                .msm-disclosure > summary:focus-visible {
                    outline: 2px solid var(--accent-default);
                    outline-offset: 2px;
                }
                .msm-layer-main:focus-visible { outline-offset: -2px; border-radius: 8px; }
                .msm-disclosure > summary:focus-visible { outline-offset: -2px; border-radius: 12px; }

                @keyframes msmSlideDown {
                    from { opacity: 0; transform: translateY(-6px); }
                    to { opacity: 1; transform: translateY(0); }
                }

                @media (max-width: 820px) {
                    .msm-backdrop { padding: 8px; }
                    .msm-dialog { flex-direction: column; }
                    .msm-sidebar {
                        width: 100%;
                        flex-direction: row;
                        align-items: center;
                        gap: 6px;
                        padding: 8px;
                        border-right: 0;
                        border-bottom: 1px solid rgba(255,255,255,0.06);
                    }
                    .msm-brand { display: none; }
                    .msm-tabs {
                        flex-direction: row;
                        flex: 1;
                        min-width: 0;
                        overflow-x: auto;
                        gap: 2px;
                        scrollbar-width: none;
                    }
                    .msm-tabs::-webkit-scrollbar { display: none; }
                    .msm-tab {
                        width: auto;
                        padding: 10px 10px;
                        gap: 6px;
                        font-size: 12px;
                        white-space: nowrap;
                        border-left: 0;
                        border-bottom: 2px solid transparent;
                        border-radius: 8px;
                        flex-shrink: 0;
                        justify-content: center;
                    }
                    .msm-tab[data-active="true"] { border-bottom-color: var(--accent-default); }
                    .msm-spacer { display: none; }
                    .msm-close { margin: 0; padding: 10px; flex-shrink: 0; }
                    .msm-close-text { display: none; }
                    .msm-close-icon { display: block; }
                    .msm-layers { padding: 16px; gap: 14px; }
                    .msm-keys, .msm-help { padding: 16px; gap: 16px; }
                    .msm-provider-card { flex-direction: column; gap: 14px; padding: 14px; }
                    .msm-preview { width: 100%; height: 150px; }
                    .msm-tech-grid, .msm-overlay-grid { grid-template-columns: 1fr; }
                    .msm-selector { padding: 0 14px; }
                    .msm-layer-list { max-height: min(260px, 34dvh); }
                }

                @media (max-width: 420px) {
                    .msm-layers { padding: 12px; }
                    .msm-keys, .msm-help { padding: 12px; }
                    .msm-provider-card { padding: 12px; gap: 10px; }
                    .msm-preview { height: 100px; }
                    .msm-provider-desc { -webkit-line-clamp: 2; }
                    .msm-tab { padding: 9px 8px; gap: 4px; }
                    .msm-tab svg { display: none; }
                }
                @supports (corner-shape: superellipse(2)) {
                    .msm-close { border-radius: 18px; }
                    .msm-add, .msm-tab, .msm-layer-main:focus-visible { border-radius: 15px; }
                    .msm-selector, .msm-layer-list { border-radius: 24px; }
                    .msm-provider-card { border-radius: 36px; }
                    .msm-preview { border-radius: 18px; --sr-msm-badge-r: 10px; }
                    .msm-primary, .msm-detail-box, .msm-input { border-radius: 18px; }
                    .msm-disclosure, .msm-disclosure > summary:focus-visible { border-radius: 21px; }
                    @media (max-width: 640px) {
                        .msm-provider-card { border-radius: 32px; }
                    }
                    @media (max-width: 420px) {
                        .msm-provider-card { border-radius: 30px; }
                    }
                }
            `}</style>
        </div>
    );
}
