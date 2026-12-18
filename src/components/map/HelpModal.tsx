import React from 'react';
import { X, BookOpen, Map, Navigation, FileText, ShieldAlert } from 'lucide-react';

interface HelpModalProps {
    open: boolean;
    onClose: () => void;
}

export default function HelpModal({ open, onClose }: HelpModalProps) {
    if (!open) return null;

    return (
        <div style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
        }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div style={{
                width: 'min(640px, 96vw)', maxHeight: 'min(80dvh, var(--sr-vvh, 100dvh))',
                background: 'var(--bg-panel)', border: '1px solid var(--bg-border)',
                borderRadius: '14px', boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
                display: 'flex', flexDirection: 'column', overflow: 'hidden',
                animation: 'slideInY 0.2s ease-out',
            }}>
                {/* Header */}
                <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '16px 20px', borderBottom: '1px solid var(--bg-border)',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <BookOpen size={18} color="var(--accent-default)" />
                        <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
                            Raid topographique
                        </span>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Fermer le guide" style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        color: 'var(--text-dim)', display: 'flex', padding: '4px',
                        borderRadius: '6px',
                    }}>
                        <X size={16} />
                    </button>
                </div>

                {/* Content */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
                    <div
                    role="img"
                        aria-label="Parcours du raid : tracer, calculer les étapes et azimuts, ajouter les épreuves, vérifier et exporter"
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                            alignItems: 'center',
                            gap: 8,
                            marginBottom: 14,
                        }}
                    >
                        {[
                            { label: 'Tracer', Icon: Map },
                            { label: 'Calculer', Icon: Navigation },
                            { label: 'Épreuves', Icon: FileText },
                            { label: 'Vérifier', Icon: ShieldAlert },
                        ].map(({ label, Icon }, index) => (
                            <React.Fragment key={label}>
                                <div style={{
                                    minHeight: 64,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 5,
                                    borderRadius: 9,
                                    background: 'var(--bg-surface)',
                                    border: '1px solid var(--border-subtle)',
                                    color: 'var(--text-secondary)',
                                    fontSize: 11,
                                    fontWeight: 600,
                                }}>
                                    <span
                                        aria-hidden="true"
                                        className="tabular-nums"
                                        style={{ fontSize: 9, color: 'var(--text-dim)' }}
                                    >
                                        {index + 1}
                                    </span>
                                    <Icon size={16} aria-hidden="true" />
                                    {label}
                                </div>
                            </React.Fragment>
                        ))}
                    </div>
                    <p style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--text-secondary)' }}>
                        ScoutRaider calcule le tracé, les distances et les azimuts. Le chef choisit les épreuves et vérifie le parcours.
                    </p>
                    <div
                        role="note"
                        style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 7,
                            padding: '10px 12px',
                            borderRadius: 9,
                            background: 'rgba(245, 158, 11, 0.08)',
                            border: '1px solid rgba(245, 158, 11, 0.3)',
                            color: 'var(--text-secondary)',
                            fontSize: 11.5,
                            lineHeight: 1.5,
                        }}
                    >
                        <ShieldAlert size={14} color="#f59e0b" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
                        <span><strong>Avant le départ :</strong> vérifiez les azimuts sur carte IGN et reconnaissez le terrain.</span>
                    </div>
                </div>

                {/* Footer */}
                <div style={{
                    padding: '12px 20px', borderTop: '1px solid var(--bg-border)',
                    display: 'flex', justifyContent: 'flex-end',
                }}>
                    <button type="button" onClick={onClose} style={{
                        background: 'var(--accent-default)', border: 'none', borderRadius: '8px',
                        color: '#0a0f0c', fontWeight: 700, fontSize: '12px',
                        padding: '8px 20px', cursor: 'pointer',
                    }}>
                        Fermer
                    </button>
                </div>
            </div>
        </div>
    );
}
