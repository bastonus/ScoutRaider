import React, { useCallback, useEffect, useState } from 'react';
import {
    X, UserPlus, Link, Check, Shield, Globe, Lock, Trash2, Inbox, RefreshCw,
    Cloud, Download,
} from 'lucide-react';
import { CloudAuthService, type ProjectSharingDetails } from '../../logic/CloudAuthService';
import { getDocumentUrl } from '../../logic/documentLink';
import { useAuth } from '../../AuthContext';
import { useUI, useViewport } from '../../hooks';
import SrdocFileIcon from '../layout/SrdocFileIcon';
import Modal from '../common/Modal';
import ExportModal from './ExportModal';

interface ShareModalProps {
    projectId?: string | null;
    projectTitle?: string;
    initialTab?: 'share' | 'export';
    onClose: () => void;
}

const FONT = "'Adwaita Sans', Cantarell, system-ui, sans-serif";

const css = `
@keyframes sr-share-spin { to { transform: rotate(360deg); } }
@keyframes sr-share-pulse { 0%, 100% { opacity: .45; } 50% { opacity: .85; } }
@keyframes sr-share-fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
.sr-share-overlay { animation: sr-share-fade .16s ease-out; }
.sr-share-close:hover { color: var(--text-primary) !important; background: var(--bg-hover) !important; }
.sr-share-input:focus-within { box-shadow: 0 0 0 2px var(--accent-transparent) !important; }
.sr-share-input input::placeholder, .sr-share-textarea::placeholder { color: var(--text-dim); }
.sr-share-select:focus { outline: none; box-shadow: 0 0 0 2px var(--accent-transparent); }
.sr-share-primary { transition: filter 120ms ease, opacity 120ms ease; }
.sr-share-primary:hover:not(:disabled) { filter: brightness(1.06); }
.sr-share-secondary { transition: background 120ms ease, color 120ms ease; }
.sr-share-secondary:hover:not(:disabled) { background: var(--bg-hover) !important; color: var(--text-primary) !important; }
.sr-share-row { transition: background 120ms ease; }
.sr-share-danger:hover { background: var(--semantic-danger-bg) !important; color: var(--semantic-red) !important; }
.sr-share-ghost:hover { background: var(--bg-hover) !important; color: var(--text-primary) !important; }
.sr-share-skeleton { background: var(--bg-surface); border-radius: 10px; animation: sr-share-pulse 1.2s ease-in-out infinite; }
.sr-share-scroll { scrollbar-width: thin; scrollbar-color: var(--border-strong) transparent; }
.sr-share-scroll::-webkit-scrollbar { width: 7px; }
.sr-share-scroll::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 999px; }
.sr-share-tabs { display: flex; align-items: center; gap: 6px; padding: 8px 22px 0; background: transparent; flex-shrink: 0; overflow-x: auto; scrollbar-width: none; }
.sr-share-tabs::-webkit-scrollbar { display: none; }
.sr-share-tab {
    display: inline-flex; align-items: center; gap: 6px;
    height: 32px; padding: 0 12px; border: none; border-radius: 8px;
    background: transparent; color: var(--text-dim);
    font-family: inherit; font-size: 12.5px; font-weight: 600; white-space: nowrap;
    cursor: pointer; transition: background 120ms ease, color 120ms ease;
}
.sr-share-tab[aria-selected="true"] {
    background: var(--accent-transparent);
    color: var(--accent-hover);
    font-weight: 700;
}
@media (hover: hover) {
    .sr-share-tab:hover:not([aria-selected="true"]) {
        background: var(--bg-hover);
        color: var(--text-primary);
    }
}
@media (max-width: 640px) {
    .sr-share-tabs { padding: 6px 12px 0; }
    .sr-share-tab { flex: 1 1 0; justify-content: center; min-width: 0; }
}
@supports (corner-shape: superellipse(2)) {
    .sr-share-skeleton { border-radius: 18px; }
    .sr-share-tab { border-radius: 15px; }
}
}
`;

const s = {
    overlay: {
        position: 'fixed', inset: 0, zIndex: 10000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px', background: 'rgba(9, 9, 11, 0.78)',
        backdropFilter: 'blur(9px)', WebkitBackdropFilter: 'blur(9px)',
        fontFamily: FONT,
    } as React.CSSProperties,
    card: {
        width: '100%', maxWidth: '720px', maxHeight: '88vh',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        background: 'var(--bg-base)', border: 'none', borderRadius: '20px',
        boxShadow: '0 28px 90px rgba(0,0,0,0.72)', color: 'var(--text-primary)',
    } as React.CSSProperties,
    header: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '16px', padding: '20px 22px',
        background: 'linear-gradient(135deg, var(--bg-dark), var(--bg-base))',
        flexShrink: 0,
    } as React.CSSProperties,
    headerMain: { display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 } as React.CSSProperties,
    iconCircle: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--text-dim)', flexShrink: 0,
    } as React.CSSProperties,
    headerText: { minWidth: 0, flex: 1 } as React.CSSProperties,
    kicker: {
        fontSize: '10.5px', fontWeight: 700, color: 'var(--text-dim)',
        textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '2px',
    } as React.CSSProperties,
    docTitleRow: { display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 } as React.CSSProperties,
    title: {
        margin: 0, fontSize: '18px', lineHeight: 1.3, fontWeight: 700,
        color: 'var(--text-primary)', letterSpacing: '-0.02em', overflow: 'hidden',
        textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0,
    } as React.CSSProperties,
    subtitle: { margin: '3px 0 0', fontSize: '12px', color: 'var(--text-dim)', lineHeight: 1.45 } as React.CSSProperties,
    headerActions: { display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 } as React.CSSProperties,
    closeBtn: {
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: '34px', height: '34px', flexShrink: 0, padding: 0,
        background: 'transparent', border: 'none', borderRadius: '10px',
        color: 'var(--text-dim)', cursor: 'pointer', transition: 'all 120ms ease',
    } as React.CSSProperties,
    body: {
        display: 'flex', flexDirection: 'column', gap: '18px',
        padding: '18px 22px 22px', overflowY: 'auto', overscrollBehavior: 'contain',
        flex: 1, minHeight: 0,
    } as React.CSSProperties,
    error: {
        padding: '10px 12px', borderRadius: '10px', fontSize: '12.5px',
        background: 'var(--semantic-danger-bg)', color: 'var(--semantic-red)',
    } as React.CSSProperties,
    sectionLabel: {
        margin: '0 0 10px', fontSize: '10.5px', fontWeight: 700, color: 'var(--text-dim)',
        textTransform: 'uppercase', letterSpacing: '0.06em',
    } as React.CSSProperties,
    inviteRow: { display: 'flex', alignItems: 'stretch', gap: '8px', flexWrap: 'wrap' } as React.CSSProperties,
    linkRow: { display: 'flex', alignItems: 'stretch', gap: '8px', flexWrap: 'wrap' } as React.CSSProperties,
    linkField: {
        flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: '8px',
        padding: '0 12px', minHeight: '42px', minWidth: 0,
        background: 'var(--bg-surface)', borderRadius: '10px',
    } as React.CSSProperties,
    linkInput: {
        flex: 1, minWidth: 0, padding: '10px 0', background: 'transparent',
        border: 'none', outline: 'none', color: 'var(--text-secondary)',
        fontSize: '11.5px', fontFamily: 'var(--font-mono)',
    } as React.CSSProperties,
    hint: {
        margin: '6px 0 0', fontSize: '11px', color: 'var(--text-dim)',
        lineHeight: 1.45,
    } as React.CSSProperties,
    inputWrap: {
        flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: '8px',
        padding: '0 12px', minHeight: '44px',
        background: 'var(--bg-surface)',
        borderRadius: '11px',
        transition: 'box-shadow 120ms ease',
    } as React.CSSProperties,
    input: {
        flex: 1, minWidth: 0, padding: '10px 0', background: 'transparent',
        border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '13px',
        fontFamily: FONT,
    } as React.CSSProperties,
    select: {
        background: 'var(--bg-surface)', color: 'var(--text-primary)',
        border: 'none', borderRadius: '8px', fontSize: '12px', padding: '8px 10px',
        cursor: 'pointer', colorScheme: 'dark', fontFamily: FONT,
    } as React.CSSProperties,
    primaryBtn: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
        background: 'var(--accent-default)', color: 'var(--accent-primary-text)',
        border: 'none', borderRadius: '10px', padding: '10px 16px',
        fontSize: '12.5px', fontWeight: 700, cursor: 'pointer', fontFamily: FONT,
    } as React.CSSProperties,
    secondaryBtn: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
        background: 'var(--bg-surface)', color: 'var(--text-primary)', border: 'none',
        borderRadius: '10px', padding: '9px 14px', fontSize: '12.5px',
        fontWeight: 600, cursor: 'pointer', fontFamily: FONT,
    } as React.CSSProperties,
    ghostBtn: {
        display: 'inline-flex', alignItems: 'center', gap: '5px',
        background: 'transparent', color: 'var(--text-dim)', border: 'none',
        borderRadius: '8px', padding: '7px 9px', fontSize: '12px',
        fontWeight: 500, cursor: 'pointer', fontFamily: FONT,
    } as React.CSSProperties,
    peopleList: { display: 'flex', flexDirection: 'column', gap: '8px' } as React.CSSProperties,
    personRow: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '12px', padding: '11px 0',
        minHeight: '52px',
    } as React.CSSProperties,
    avatar: {
        width: '36px', height: '36px', flexShrink: 0, borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)',
        background: 'var(--bg-surface)',
    } as React.CSSProperties,
    personMeta: { display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 } as React.CSSProperties,
    personName: {
        fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
    } as React.CSSProperties,
    personSub: {
        fontSize: '11px', color: 'var(--text-dim)', overflow: 'hidden',
        textOverflow: 'ellipsis', whiteSpace: 'nowrap',
    } as React.CSSProperties,
    rowActions: { display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 } as React.CSSProperties,
    iconBtn: {
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: '30px', height: '30px', padding: 0, background: 'transparent',
        border: 'none', borderRadius: '8px', color: 'var(--text-dim)',
        cursor: 'pointer', transition: 'all 120ms ease',
    } as React.CSSProperties,
    cardBox: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '12px', padding: 0,
        flexWrap: 'wrap',
    } as React.CSSProperties,
    accessIcon: {
        width: '24px', height: '24px', flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
    } as React.CSSProperties,
    footer: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '12px', flexWrap: 'wrap', padding: '8px 22px 18px',
        background: 'transparent',
    } as React.CSSProperties,
    requestCard: {
        display: 'flex', flexDirection: 'column', gap: '8px',
        padding: 0,
    } as React.CSSProperties,
    requestPill: {
        display: 'inline-flex', alignItems: 'center', gap: '5px',
        padding: '5px 9px', borderRadius: '7px', fontSize: '11px',
        fontWeight: 700, cursor: 'pointer', fontFamily: FONT,
        background: 'var(--bg-surface)', border: 'none',
        color: 'var(--text-primary)',
    } as React.CSSProperties,
    requestPillDanger: {
        display: 'inline-flex', alignItems: 'center', gap: '5px',
        padding: '5px 9px', borderRadius: '7px', fontSize: '11px',
        fontWeight: 700, cursor: 'pointer', fontFamily: FONT,
        background: 'var(--semantic-danger-bg)', border: 'none',
        color: 'var(--semantic-red)',
    } as React.CSSProperties,
    empty: {
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        gap: '14px', padding: '36px 20px', textAlign: 'center',
    } as React.CSSProperties,
};

function initials(name: string): string {
    return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

export default function ShareModal({ projectId: propProjectId, projectTitle: propProjectTitle, initialTab = 'share', onClose }: ShareModalProps) {
    const { cloudProjectId, saveToCloudNow } = useAuth();
    const { documentTitle: uiDocumentTitle, dispatch } = useUI();

    const activeProjectId = propProjectId || cloudProjectId;
    const documentTitle = propProjectTitle || uiDocumentTitle || 'Carnet sans titre';

    const cached = activeProjectId ? CloudAuthService.peekSharingDetails(activeProjectId) : null;
    const [loading, setLoading] = useState(!cached);
    const [refreshing, setRefreshing] = useState(!!cached);
    const [sharingDetails, setSharingDetails] = useState<ProjectSharingDetails | null>(cached);
    const [inviteInput, setInviteInput] = useState('');
    const [inviteRole, setInviteRole] = useState<'viewer' | 'editor'>('viewer');
    const [submittingInvite, setSubmittingInvite] = useState(false);
    const [copied, setCopied] = useState(false);
    const [updatingGeneralAccess, setUpdatingGeneralAccess] = useState(false);
    const [respondingRequestId, setRespondingRequestId] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'share' | 'export'>(initialTab);
    const { isMobile } = useViewport();
    const showExportTab = !propProjectId;

    useEffect(() => {
        setActiveTab(showExportTab ? initialTab : 'share');
    }, [initialTab, showExportTab]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const notify = (message: string, notifType: 'info' | 'success' | 'warning' | 'error' = 'info') =>
        dispatch({ type: 'ADD_NOTIFICATION', message, notifType });

    const loadDetails = useCallback(async (silent = false) => {
        if (!activeProjectId) {
            setLoading(false);
            setRefreshing(false);
            return;
        }
        if (silent) setRefreshing(true);
        else setLoading(true);
        setErrorMsg(null);
        try {
            const details = await CloudAuthService.getSharingDetails(activeProjectId, { force: true });
            setSharingDetails(details);
        } catch (err: any) {
            setErrorMsg(err.message || 'Impossible de charger les permissions.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [activeProjectId]);

    useEffect(() => {
        const known = activeProjectId ? CloudAuthService.peekSharingDetails(activeProjectId) : null;
        setSharingDetails(known);
        setLoading(!!activeProjectId && !known);
        setRefreshing(!!activeProjectId && !!known);
        setErrorMsg(null);
        if (!activeProjectId) {
            setLoading(false);
            setRefreshing(false);
            return;
        }
        // Stale-while-revalidate : l'UI s'affiche immédiatement si un cache existe.
        loadDetails(!!known);
    }, [activeProjectId, loadDetails]);

    const getShareUrl = () => {
        // Même lien que celui du fichier ouvert : l'UUID du projet, pas le token.
        return activeProjectId ? getDocumentUrl(activeProjectId) : '';
    };
    const shareUrl = getShareUrl();

    const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, current: 'share' | 'export') => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const next = current === 'share' ? 'export' : 'share';
        setActiveTab(next);
        window.setTimeout(() => {
            document.getElementById(`sr-share-tab-${next}`)?.focus();
        }, 0);
    };

    const handleCopyLink = async () => {
        const url = getShareUrl();
        if (!url) return;
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
            notify('Lien de partage copié dans le presse-papier.', 'success');
        } catch {
            notify('Erreur lors de la copie du lien.', 'error');
        }
    };

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inviteInput.trim() || !activeProjectId) return;
        setSubmittingInvite(true);
        setErrorMsg(null);
        try {
            await CloudAuthService.inviteCollaborator(activeProjectId, inviteInput.trim(), inviteRole);
            setInviteInput('');
            notify(`Invitation envoyée (${inviteRole === 'editor' ? 'Éditeur' : 'Lecteur'}).`, 'success');
            void loadDetails(true);
        } catch (err: any) {
            setErrorMsg(err.message || "Impossible d'ajouter ce collaborateur.");
        } finally {
            setSubmittingInvite(false);
        }
    };

    const handleRemoveCollaborator = async (collaboratorUserId: string, username: string) => {
        if (!activeProjectId) return;
        if (!confirm(`Retirer l'accès de ${username} ?`)) return;
        setSharingDetails((prev) => prev
            ? { ...prev, collaborators: prev.collaborators.filter((c) => c.user_id !== collaboratorUserId) }
            : prev);
        try {
            await CloudAuthService.removeCollaborator(activeProjectId, collaboratorUserId);
            notify(`Accès retiré pour ${username}.`, 'success');
            void loadDetails(true);
        } catch (err: any) {
            setErrorMsg(err.message || "Erreur lors du retrait de l'accès.");
            void loadDetails(true);
        }
    };

    const handleGeneralAccessChange = async (isPublic: boolean, publicRole: 'viewer' | 'editor') => {
        if (!activeProjectId) return;
        setUpdatingGeneralAccess(true);
        setErrorMsg(null);
        setSharingDetails((prev) => prev ? { ...prev, is_public: isPublic, public_role: publicRole } : prev);
        try {
            await CloudAuthService.updatePublicAccess(activeProjectId, isPublic, publicRole);
            notify('Accès général mis à jour.', 'success');
            void loadDetails(true);
        } catch (err: any) {
            setErrorMsg(err.message || 'Erreur lors de la mise à jour.');
            void loadDetails(true);
        } finally {
            setUpdatingGeneralAccess(false);
        }
    };

    const handleRespondRequest = async (requestId: string, action: 'approve' | 'reject', role: 'viewer' | 'editor' = 'viewer') => {
        if (!activeProjectId) return;
        setRespondingRequestId(requestId);
        setSharingDetails((prev) => prev
            ? { ...prev, access_requests: (prev.access_requests || []).filter((r) => r.id !== requestId) }
            : prev);
        try {
            await CloudAuthService.respondAccessRequest(activeProjectId, requestId, action, role);
            notify(
                action === 'approve'
                    ? `Demande approuvée (${role === 'editor' ? 'Éditeur' : 'Lecteur'}).`
                    : "Demande d'accès refusée.",
                'success'
            );
            void loadDetails(true);
        } catch (err: any) {
            setErrorMsg(err.message || "Impossible de traiter la demande d'accès.");
            void loadDetails(true);
        } finally {
            setRespondingRequestId(null);
        }
    };

    const pendingRequests = (sharingDetails?.access_requests || []).filter((r) => r.status === 'pending');
    const showSkeleton = loading && !sharingDetails;

    const isExportTab = showExportTab && activeTab === 'export';

    return (
        <Modal
            title={isExportTab ? 'Exporter le carnet' : 'Partager le carnet'}
            hideHeader
            onClose={onClose}
            width={isExportTab ? 'min(1180px, 96vw)' : 'min(760px, 96vw)'}
            maxWidth="96vw"
            height={isExportTab ? 'min(920px, 94dvh)' : undefined}
            maxHeight="94dvh"
            fullScreenMobile
            isMobile={isMobile}
            zIndex={10000}
        >
            <style>{css}</style>
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: 'var(--bg-base)' }}>
                {/* Barre haute : même framework que la popup Marketplace */}
                <div
                    className="sr-mkt-header-bar"
                    data-disposition="modal"
                    style={{
                        height: '52px',
                        padding: '0 clamp(12px, 3vw, 22px)',
                        background: 'var(--bg-dark)',
                        borderBottom: '1px solid var(--border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        flexShrink: 0,
                    }}
                >
                    <div className="sr-mkt-header-row" style={{ width: '100%', height: '100%' }}>
                        <div
                            className="sr-share-doc-meta"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: '1 1 auto', paddingRight: '12px' }}
                        >
                            <SrdocFileIcon size={22} />
                            <div style={{ minWidth: 0 }}>
                                <div
                                    style={{
                                        fontSize: '9px',
                                        fontWeight: 700,
                                        letterSpacing: '0.06em',
                                        textTransform: 'uppercase',
                                        color: 'var(--text-secondary)',
                                        lineHeight: 1.2,
                                        marginBottom: '3px',
                                    }}
                                >
                                    {isExportTab ? 'Exporter le carnet' : 'Partager le carnet'}
                                </div>
                                <div
                                    title={documentTitle}
                                    style={{
                                        fontSize: '13.5px',
                                        fontWeight: 650,
                                        color: 'var(--text-primary)',
                                        lineHeight: 1,
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                    }}
                                >
                                    {documentTitle}
                                </div>
                            </div>
                        </div>

                        <div className="sr-mkt-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, marginLeft: 'auto' }}>
                            {refreshing && !isExportTab && (
                                <span
                                    aria-label="Actualisation des permissions"
                                    style={{ display: 'flex', color: 'var(--text-dim)', padding: '4px' }}
                                >
                                    <RefreshCw size={14} style={{ animation: 'sr-share-spin 900ms linear infinite' }} />
                                </span>
                            )}
                            <button
                                type="button"
                                className="btn-icon"
                                onClick={onClose}
                                aria-label="Fermer"
                                style={{
                                    height: '30px',
                                    width: '30px',
                                    borderRadius: '8px',
                                    background: 'var(--bg-surface)',
                                    border: 'none',
                                    color: 'var(--text-dim)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                }}
                            >
                                <X size={15} aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                </div>

                {showExportTab && (
                    <div className="sr-share-tabs" role="tablist" aria-label="Choisir le résultat">
                        <button
                            type="button"
                            id="sr-share-tab-share"
                            role="tab"
                            aria-selected={activeTab === 'share'}
                            aria-controls="sr-share-panel-share"
                            tabIndex={activeTab === 'share' ? 0 : -1}
                            className="sr-share-tab"
                            onClick={() => setActiveTab('share')}
                            onKeyDown={(e) => handleTabKeyDown(e, 'share')}
                        >
                            <Link size={14} aria-hidden="true" />
                            Partager le lien
                        </button>
                        <button
                            type="button"
                            id="sr-share-tab-export"
                            role="tab"
                            aria-selected={activeTab === 'export'}
                            aria-controls="sr-share-panel-export"
                            tabIndex={activeTab === 'export' ? 0 : -1}
                            className="sr-share-tab"
                            onClick={() => setActiveTab('export')}
                            onKeyDown={(e) => handleTabKeyDown(e, 'export')}
                        >
                            <Download size={14} aria-hidden="true" />
                            Exporter le carnet
                        </button>
                    </div>
                )}

                {(activeTab === 'share' || !showExportTab) ? (
                <>
                {/* Body */}
                <div
                    id="sr-share-panel-share"
                    role="tabpanel"
                    aria-labelledby={showExportTab ? 'sr-share-tab-share' : undefined}
                    style={{ ...s.body, padding: isMobile ? '14px 14px 18px' : s.body.padding }}
                    className="sr-share-scroll"
                >
                    {errorMsg && <div role="alert" style={s.error}>{errorMsg}</div>}

                    {!activeProjectId ? (
                        <div style={s.empty}>
                            <div style={{ ...s.iconCircle, width: '48px', height: '48px' }}>
                                <Lock size={22} />
                            </div>
                            <div>
                                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                                    Document pas encore en ligne
                                </div>
                                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-dim)', lineHeight: 1.5 }}>
                                    Le fichier reste sur cet appareil. Synchronisez-le pour obtenir un lien de partage.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="sr-share-primary"
                                style={s.primaryBtn}
                                onClick={async () => {
                                    setLoading(true);
                                    await saveToCloudNow();
                                    await loadDetails(false);
                                }}
                            >
                                Synchroniser en ligne
                            </button>
                        </div>
                    ) : showSkeleton ? (
                        <div aria-busy="true" aria-label="Chargement des permissions" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div className="sr-share-skeleton" style={{ height: '42px', width: '100%' }} />
                            <div className="sr-share-skeleton" style={{ height: '14px', width: '34%', marginTop: '4px' }} />
                            <div className="sr-share-skeleton" style={{ height: '54px', width: '100%' }} />
                            <div className="sr-share-skeleton" style={{ height: '54px', width: '100%' }} />
                            <div className="sr-share-skeleton" style={{ height: '64px', width: '100%', marginTop: '6px' }} />
                        </div>
                    ) : (
                        <>
                            {/* Lien de partage : le résultat « partage », distinct des fichiers exportés */}
                            <section>
                                <h3 style={s.sectionLabel}>Lien de partage</h3>
                                <div style={s.linkRow}>
                                    <div style={s.linkField} className="sr-share-input">
                                        <Link size={14} color="var(--text-dim)" aria-hidden="true" />
                                        <input
                                            type="text"
                                            readOnly
                                            value={shareUrl}
                                            title={shareUrl}
                                            aria-label="Lien de partage du document"
                                            onFocus={(e) => e.currentTarget.select()}
                                            style={s.linkInput}
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleCopyLink}
                                        disabled={!shareUrl}
                                        className="sr-share-secondary"
                                        style={{ ...s.secondaryBtn, opacity: shareUrl ? 1 : 0.5, cursor: shareUrl ? 'pointer' : 'default' }}
                                    >
                                        {copied ? <Check size={15} /> : <Link size={15} />}
                                        {copied ? 'Lien copié' : 'Copier le lien'}
                                    </button>
                                </div>
                                <p style={s.hint}>
                                    {sharingDetails?.is_public
                                        ? 'Ouvre la version en ligne : toute personne avec le lien peut y accéder.'
                                        : 'Ouvre la version en ligne : seules les personnes invitées peuvent y accéder.'}
                                    {' '}Le fichier local reste sur cet appareil.
                                </p>
                            </section>

                            {/* Invite */}
                            <form onSubmit={handleInvite} style={s.inviteRow}>
                                <div style={s.inputWrap} className="sr-share-input">
                                    <UserPlus size={15} color="var(--text-dim)" aria-hidden="true" />
                                    <input
                                        type="text"
                                        placeholder="Ajouter une personne (pseudo ou e-mail)…"
                                        value={inviteInput}
                                        onChange={(e) => setInviteInput(e.target.value)}
                                        style={s.input}
                                        aria-label="Personne à inviter"
                                    />
                                    <select
                                        value={inviteRole}
                                        onChange={(e) => setInviteRole(e.target.value as 'viewer' | 'editor')}
                                        style={{ ...s.select, padding: '4px 6px', border: 'none', background: 'transparent' }}
                                        className="sr-share-select"
                                        aria-label="Rôle de la personne invitée"
                                    >
                                        <option value="viewer">Lecteur</option>
                                        <option value="editor">Éditeur</option>
                                    </select>
                                </div>
                                <button
                                    type="submit"
                                    className="sr-share-primary"
                                    disabled={!inviteInput.trim() || submittingInvite}
                                    style={{ ...s.primaryBtn, opacity: !inviteInput.trim() || submittingInvite ? 0.5 : 1, cursor: !inviteInput.trim() || submittingInvite ? 'default' : 'pointer' }}
                                >
                                    {submittingInvite ? 'Invitation…' : 'Inviter'}
                                </button>
                            </form>

                            {/* Pending access requests */}
                            {sharingDetails?.is_owner && pendingRequests.length > 0 && (
                                <section style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <h3 style={s.sectionLabel}>
                                        Demandes d'accès ({pendingRequests.length})
                                    </h3>
                                    {pendingRequests.map((req) => (
                                        <div key={req.id} style={s.requestCard}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                                                <div style={{ ...s.accessIcon, width: '30px', height: '30px', color: 'var(--accent-secondary)' }}>
                                                    <Inbox size={15} />
                                                </div>
                                                <div style={{ minWidth: 0, flex: 1 }}>
                                                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{req.requester_name}</div>
                                                    {req.requester_email && <div style={{ fontSize: '11px', color: 'var(--text-dim)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{req.requester_email}</div>}
                                                </div>
                                            </div>
                                            {req.message && (
                                                <div style={{ fontSize: '12px', color: 'var(--text-primary)', fontStyle: 'italic', paddingLeft: '11px', borderLeft: '2px solid rgba(245,158,11,.5)' }}>
                                                    « {req.message} »
                                                </div>
                                            )}
                                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                                <button type="button" disabled={respondingRequestId === req.id} style={s.requestPill} onClick={() => handleRespondRequest(req.id, 'approve', 'viewer')}>
                                                    Accepter · Lecteur
                                                </button>
                                                <button type="button" disabled={respondingRequestId === req.id} style={s.requestPill} onClick={() => handleRespondRequest(req.id, 'approve', 'editor')}>
                                                    Accepter · Éditeur
                                                </button>
                                                <button type="button" disabled={respondingRequestId === req.id} style={s.requestPillDanger} onClick={() => handleRespondRequest(req.id, 'reject')}>
                                                    Refuser
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </section>
                            )}

                            {/* People with access */}
                            <section>
                                <h3 style={s.sectionLabel}>Personnes ayant accès</h3>
                                <div style={s.peopleList}>
                                    <div style={s.personRow} className="sr-share-row">
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                            <div style={s.avatar}>
                                                {initials(sharingDetails?.owner.username || 'P')}
                                            </div>
                                            <div style={s.personMeta}>
                                                <span style={s.personName}>
                                                    {sharingDetails?.owner.username || 'Propriétaire'}{sharingDetails?.is_owner ? ' (vous)' : ''}
                                                </span>
                                                <span style={s.personSub}>Propriétaire</span>
                                            </div>
                                        </div>
                                        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', padding: '4px 8px', borderRadius: '6px', background: 'var(--bg-surface)' }}>
                                            Propriétaire
                                        </span>
                                    </div>

                                    {(sharingDetails?.collaborators || []).map((collab) => (
                                        <div key={collab.share_id} style={s.personRow} className="sr-share-row">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                                <div style={s.avatar}>
                                                    {initials(collab.username)}
                                                </div>
                                                <div style={s.personMeta}>
                                                    <span style={s.personName}>{collab.username}</span>
                                                    <span style={s.personSub}>{collab.email || (collab.role === 'editor' ? 'Éditeur' : 'Lecteur')}</span>
                                                </div>
                                            </div>

                                            <div style={s.rowActions}>
                                                {sharingDetails?.is_owner ? (
                                                    <>
                                                        <select
                                                            value={collab.role}
                                                            onChange={async (e) => {
                                                                const newRole = e.target.value as 'viewer' | 'editor';
                                                                if (!activeProjectId) return;
                                                                try {
                                                                    await CloudAuthService.inviteCollaborator(activeProjectId, collab.username, newRole);
                                                                    notify('Rôle mis à jour.', 'success');
                                                                    void loadDetails(true);
                                                                } catch (err: any) {
                                                                    setErrorMsg(err.message || 'Erreur lors du changement de rôle.');
                                                                }
                                                            }}
                                                            style={{ ...s.select, padding: '6px 8px' }}
                                                            className="sr-share-select"
                                                            aria-label={`Rôle de ${collab.username}`}
                                                        >
                                                            <option value="viewer">Lecteur</option>
                                                            <option value="editor">Éditeur</option>
                                                        </select>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveCollaborator(collab.user_id, collab.username)}
                                                            title={`Retirer l'accès de ${collab.username}`}
                                                            aria-label={`Retirer l'accès de ${collab.username}`}
                                                            style={s.iconBtn}
                                                            className="sr-share-danger"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    </>
                                                ) : (
                                                    <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                                                        {collab.role === 'editor' ? 'Éditeur' : 'Lecteur'}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    ))}

                                    {(sharingDetails?.collaborators || []).length === 0 && (
                                        <div style={{ fontSize: '12px', color: 'var(--text-dim)', padding: '2px 2px 4px' }}>
                                            Personne d'autre n'a encore accès à ce document.
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* General access */}
                            <section>
                                <h3 style={s.sectionLabel}>Accès général</h3>
                                <div style={s.cardBox}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '11px', minWidth: 0 }}>
                                        <div style={{
                                            ...s.accessIcon,
                                            color: sharingDetails?.is_public ? 'var(--text-primary)' : 'var(--text-dim)',
                                        }}>
                                            {sharingDetails?.is_public ? <Globe size={18} /> : <Lock size={18} />}
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                                                {sharingDetails?.is_public ? 'Tous les utilisateurs disposant du lien' : 'Accès limité'}
                                            </div>
                                            <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px', lineHeight: 1.4 }}>
                                                {sharingDetails?.is_public
                                                    ? 'Toute personne avec le lien peut consulter ce document.'
                                                    : "Seules les personnes invitées peuvent ouvrir ce document."}
                                            </div>
                                        </div>
                                    </div>

                                    {sharingDetails?.is_owner && (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                                            <select
                                                disabled={updatingGeneralAccess}
                                                value={sharingDetails?.is_public ? 'public' : 'restricted'}
                                                onChange={(e) => handleGeneralAccessChange(e.target.value === 'public', sharingDetails?.public_role || 'viewer')}
                                                style={s.select}
                                                className="sr-share-select"
                                                aria-label="Portée de l'accès général"
                                            >
                                                <option value="restricted">Limité</option>
                                                <option value="public">Tous avec le lien</option>
                                            </select>

                                            {sharingDetails?.is_public && (
                                                <select
                                                    disabled={updatingGeneralAccess}
                                                    value={sharingDetails?.public_role || 'viewer'}
                                                    onChange={(e) => handleGeneralAccessChange(true, e.target.value as 'viewer' | 'editor')}
                                                    style={s.select}
                                                    className="sr-share-select"
                                                    aria-label="Rôle par défaut pour les personnes avec le lien"
                                                >
                                                    <option value="viewer">Lecteur</option>
                                                    <option value="editor">Éditeur</option>
                                                </select>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </section>

                            {sharingDetails && !sharingDetails.is_owner && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(255,255,255,.03)', border: '1px solid var(--border-subtle)', fontSize: '12px', color: 'var(--text-dim)' }}>
                                    <Shield size={14} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
                                    Seul le propriétaire peut modifier les autorisations de ce document.
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer */}
                <div
                    style={{ ...s.footer, padding: isMobile ? '8px 14px calc(12px + env(safe-area-inset-bottom, 0px))' : s.footer.padding }}
                    className="sr-share-footer"
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0, fontSize: '11px', color: 'var(--text-dim)' }}>
                        {activeProjectId ? <Cloud size={13} aria-hidden="true" /> : <Lock size={13} aria-hidden="true" />}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {activeProjectId ? 'Le lien ouvre la version en ligne.' : 'Document local — aucun lien de partage.'}
                        </span>
                    </div>

                    <button type="button" onClick={onClose} className="sr-share-primary" style={s.primaryBtn}>
                        Terminé
                    </button>
                </div>
                </>
                ) : (
                    <div
                        id="sr-share-panel-export"
                        role="tabpanel"
                        aria-labelledby="sr-share-tab-export"
                        style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}
                    >
                        <ExportModal embedded onClose={() => setActiveTab('share')} />
                    </div>
                )}
            </div>
        </Modal>
    );
}
