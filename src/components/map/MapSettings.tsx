import React, { useState, useRef, useEffect } from 'react';
import { Layers, Key, HelpCircle, Check, Info, ChevronDown } from 'lucide-react';
import { useUI } from '../../hooks';

const LAYERS = [
    { id: 'PLAN.IGN', name: 'Plan IGN', provider: 'IGN', needsKey: false },
    { id: 'SAT.IGN', name: 'Satellite IGN', provider: 'IGN', needsKey: false },
    { id: 'OSM', name: 'OpenStreetMap', provider: 'OSM', needsKey: false },
    { id: 'SCAN25', name: 'Scan 25/100', provider: 'IGN', needsKey: true },
    { id: 'MAPY_OUTDOOR', name: 'Mapy.cz Outdoor', provider: 'Mapy.cz', needsKey: true },
    { id: 'MAPY_SAT', name: 'Mapy.cz Satellite', provider: 'Mapy.cz', needsKey: true },
];

const keyInputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid var(--border-subtle)',
    borderRadius: '8px',
    padding: '7px 10px',
    color: 'var(--text-primary)',
    fontSize: '12px',
    outline: 'none',
};

export default function MapSettings() {
    const { activeIgnLayer, mapyApiKey, ignApiKey, dispatch } = useUI();
    const [isOpen, setIsOpen] = useState(false);
    const [showKeys, setShowKeys] = useState(false);
    const [showTutorial, setShowTutorial] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Close on click outside
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleLayerChange = (layerId: string) => {
        dispatch({ type: 'SET_IGN_LAYER', layer: layerId });
    };

    const handleKeyChange = (type: 'mapy' | 'ign', value: string) => {
        dispatch({
            type: 'SET_MAP_API_KEYS',
            mapyKey: type === 'mapy' ? value : undefined,
            ignKey: type === 'ign' ? value : undefined
        });
    };

    const panelStyle: React.CSSProperties = {
        position: 'absolute',
        top: '16px',
        right: '16px',
        zIndex: 1200,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '8px',
    };

    const toggleBtnStyle: React.CSSProperties = {
        height: '38px',
        padding: '0 12px',
        boxSizing: 'border-box',
        background: 'var(--bg-elevated)',
        border: `1px solid ${isOpen ? 'var(--accent-default)' : 'var(--border-subtle)'}`,
        borderRadius: '12px',
        color: isOpen ? 'var(--accent-default)' : 'var(--text-primary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '7px',
        cursor: 'pointer',
        boxShadow: 'var(--shadow-lg)',
        transition: 'all 0.2s',
        fontSize: '12px',
        fontWeight: 700,
        whiteSpace: 'nowrap',
    };

    const dropdownStyle: React.CSSProperties = {
        width: 'min(320px, calc(100vw - 32px))',
        maxWidth: 'calc(100vw - 32px)',
        maxHeight: 'calc(100dvh - 96px)',
        boxSizing: 'border-box',
        overflowY: 'auto',
        background: 'var(--bg-elevated)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '16px',
        boxShadow: 'var(--shadow-lg)',
        padding: '16px',
        display: isOpen ? 'flex' : 'none',
        flexDirection: 'column',
        gap: '14px',
        animation: 'fadeInScale 0.2s ease-out',
    };

    return (
        <div ref={containerRef} style={panelStyle}>
            <button
                type="button"
                className="map-settings-toggle"
                style={toggleBtnStyle}
                onClick={() => setIsOpen(!isOpen)}
                aria-expanded={isOpen}
                aria-controls="map-settings-panel"
                title={isOpen ? 'Fermer le choix du fond de carte' : 'Choisir le fond de carte'}
            >
                <Layers size={17} />
                <span>Fond de carte</span>
                <ChevronDown
                    size={14}
                    style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
                />
            </button>

            <div id="map-settings-panel" style={dropdownStyle}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <Layers size={16} color="var(--accent-default)" style={{ marginTop: 1, flexShrink: 0 }} />
                    <div>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-bright)' }}>Fond de carte</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px', lineHeight: 1.4 }}>
                            Choisissez un fond, vérifiez l’aperçu, puis annotez dans la carte.
                        </div>
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '4px' }}>
                    {LAYERS.map(l => {
                        const selected = activeIgnLayer === l.id;
                        return (
                            <button
                                key={l.id}
                                type="button"
                                className="map-settings-layer"
                                onClick={() => handleLayerChange(l.id)}
                                aria-pressed={selected}
                                style={{
                                    width: '100%',
                                    boxSizing: 'border-box',
                                    padding: '8px 12px',
                                    borderRadius: '8px',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    background: selected ? 'var(--accent-transparent)' : 'transparent',
                                    border: '1px solid',
                                    borderColor: selected ? 'rgba(110, 201, 126, 0.3)' : 'transparent',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '8px',
                                    transition: 'all 0.15s',
                                }}
                                onMouseEnter={e => { if (!selected) e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                                onMouseLeave={e => { if (!selected) e.currentTarget.style.background = 'transparent'; }}
                            >
                                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                                    <span style={{ fontSize: '12.5px', color: selected ? 'var(--accent-default)' : 'var(--text-primary)', fontWeight: selected ? 600 : 400 }}>
                                        {l.name}
                                    </span>
                                    <span style={{ fontSize: '10.5px', color: 'var(--text-dim)' }}>
                                        {l.provider}{l.needsKey ? ' · clé requise' : ''}
                                    </span>
                                </div>
                                {selected && <Check size={14} color="var(--accent-default)" />}
                            </button>
                        );
                    })}
                </div>

                <div style={{ height: '1px', background: 'rgba(255,255,255,0.06)' }} />

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <button
                        type="button"
                        className="map-settings-keys-toggle"
                        onClick={() => setShowKeys(v => !v)}
                        aria-expanded={showKeys}
                        aria-controls="map-settings-keys"
                        style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                            width: '100%', padding: 0, background: 'none', border: 'none',
                            color: 'var(--text-dim)', cursor: 'pointer', fontSize: '11.5px', fontWeight: 600,
                        }}
                    >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <Key size={13} />
                            Avancé · Clés API
                        </span>
                        <ChevronDown
                            size={14}
                            style={{ transform: showKeys ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
                        />
                    </button>

                    {showKeys && (
                        <div id="map-settings-keys" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{ fontSize: '10.5px', color: 'var(--text-dim)', lineHeight: 1.4 }}>
                                Optionnel — utile pour Scan 25/100 et Mapy.cz.
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <label htmlFor="map-settings-mapy-key" style={{ fontSize: '10.5px', color: 'var(--text-dim)', marginLeft: '2px' }}>
                                        Clé API Mapy.cz
                                    </label>
                                    <input
                                        id="map-settings-mapy-key"
                                        type="password"
                                        value={mapyApiKey || ''}
                                        onChange={(e) => handleKeyChange('mapy', e.target.value)}
                                        placeholder="votre_cle_mapy_cz"
                                        autoComplete="off"
                                        spellCheck={false}
                                        style={keyInputStyle}
                                    />
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <label htmlFor="map-settings-ign-key" style={{ fontSize: '10.5px', color: 'var(--text-dim)', marginLeft: '2px' }}>
                                        Clé HASH IGN (Scan 25)
                                    </label>
                                    <input
                                        id="map-settings-ign-key"
                                        type="password"
                                        value={ignApiKey || ''}
                                        onChange={(e) => handleKeyChange('ign', e.target.value)}
                                        placeholder="votre_cle_ign_hash"
                                        autoComplete="off"
                                        spellCheck={false}
                                        style={keyInputStyle}
                                    />
                                </div>
                            </div>

                            <button
                                type="button"
                                className="map-settings-link"
                                onClick={() => setShowTutorial(!showTutorial)}
                                aria-expanded={showTutorial}
                                style={{
                                    alignSelf: 'flex-start', background: 'none', border: 'none', padding: 0,
                                    color: 'var(--accent-default)', fontSize: '11px', cursor: 'pointer',
                                    display: 'inline-flex', alignItems: 'center', gap: '4px',
                                }}
                            >
                                <HelpCircle size={12} />
                                {showTutorial ? 'Masquer l’aide' : 'Où trouver ma clé ?'}
                            </button>

                            {showTutorial && (
                                <div style={{
                                    padding: '10px 12px',
                                    background: 'rgba(110, 201, 126, 0.05)',
                                    border: '1px solid rgba(110, 201, 126, 0.15)',
                                    borderRadius: '10px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '6px',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <Info size={13} color="var(--accent-default)" />
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-bright)' }}>Obtention des clés</span>
                                    </div>
                                    <div style={{ fontSize: '10.5px', color: 'var(--text-dim)', lineHeight: 1.45 }}>
                                        <p style={{ margin: '0 0 6px' }}>
                                            <strong>Mapy.cz :</strong> Connectez-vous sur <a href="https://developer.mapy.com" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-default)' }}>developer.mapy.com</a>, ouvrez un projet et demandez une clé REST.
                                        </p>
                                        <p style={{ margin: 0 }}>
                                            <strong>IGN Scan 25 :</strong> Connectez-vous sur <a href="https://cartes.gouv.fr" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-default)' }}>cartes.gouv.fr</a>, rejoignez la communauté <em>Scan 25/100</em>, puis copiez votre clé <strong>HASH</strong>.
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            <style>{`
                @keyframes fadeInScale {
                    from { opacity: 0; transform: scale(0.95) translateY(-10px); }
                    to { opacity: 1; transform: scale(1) translateY(0); }
                }
                .map-settings-toggle:focus-visible,
                .map-settings-layer:focus-visible,
                .map-settings-keys-toggle:focus-visible,
                .map-settings-link:focus-visible {
                    outline: 2px solid var(--accent-default);
                    outline-offset: 2px;
                }
                .map-settings-link:hover { color: var(--accent-hover); }
            `}</style>
        </div>
    );
}
