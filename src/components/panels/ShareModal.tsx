import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    X, UserPlus, Link, Check, Shield, Globe, Lock, Trash2, Inbox, RefreshCw, GripVertical, Download,
} from 'lucide-react';
import { CloudAuthService, type ProjectSharingDetails } from '../../logic/CloudAuthService';
import { getDocumentUrl } from '../../logic/documentLink';
import { useAuth } from '../../AuthContext';
import { useUI, useViewport } from '../../hooks';
import ExportModal from './ExportModal';

interface ShareModalProps {
    projectId?: string | null;
    projectTitle?: string;
    initialTab?: 'share' | 'export';
    onClose: () => void;
}

const FONT = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";

const css = `
@keyframes sr-share-spin { to { transform: rotate(360deg); } }
@keyframes sr-share-pulse { 0%, 100% { opacity: .45; } 50% { opacity: .85; } }
.sr-share-overlay { animation: sr-share-fade .14s ease-out; }
@keyframes sr-share-fade { from { opacity: 0; } to { opacity: 1; } }
.sr-share-close:hover { color: #FAFAFA !important; background: #27272A !important; }
.sr-share-input:focus-within { border-color: var(--accent-primary) !important; box-shadow: 0 0 0 2px rgba(171,241,186,.14); }
.sr-share-input input::placeholder, .sr-share-textarea::placeholder { color: #52525B; }
.sr-share-select:focus { border-color: var(--accent-primary) !important; outline: none; }
.sr-share-primary { transition: background 120ms ease, opacity 120ms ease; }
.sr-share-primary:hover:not(:disabled) { background: var(--accent-primary-hover) !important; }
.sr-share-secondary { transition: border-color 120ms ease, color 120ms ease, background 120ms ease; }
.sr-share-secondary:hover:not(:disabled) { border-color: #3F3F46 !important; color: #FAFAFA !important; background: #1C1C21 !important; }
.sr-share-row { transition: border-color 120ms ease, background 120ms ease; }
.sr-share-row:hover { border-color: #3F3F46 !important; }
.sr-share-danger:hover { background: rgba(239,68,68,.16) !important; color: #FCA5A5 !important; }
.sr-share-ghost:hover { background: #27272A !important; color: #FAFAFA !important; }
.sr-share-skeleton { background: #27272A; border-radius: 8px; animation: sr-share-pulse 1.2s ease-in-out infinite; }
.sr-share-scroll { scrollbar-width: thin; scrollbar-color: #3F3F46 transparent; }
.sr-share-scroll::-webkit-scrollbar { width: 7px; }
.sr-share-scroll::-webkit-scrollbar-thumb { background: #3F3F46; border-radius: 999px; }
`;

const s = {
    overlay: {
        position: 'fixed', inset: 0, zIndex: 10000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px', background: 'rgba(9, 9, 11, 0.82)',
        backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        fontFamily: FONT,
    } as React.CSSProperties,
    card: {
        width: '100%', maxWidth: '560px', maxHeight: '90vh',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        background: '#1C1C21', border: '1px solid #27272A', borderRadius: '18px',
        boxShadow: '0 24px 70px rgba(0,0,0,0.75)', color: '#FAFAFA',
    } as React.CSSProperties,
    header: {
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        gap: '16px', padding: '22px 24px 18px', borderBottom: '1px solid #27272A',
    } as React.CSSProperties,
    headerLeft: { display: 'flex', alignItems: 'flex-start', gap: '12px', minWidth: 0 } as React.CSSProperties,
    iconCircle: {
        width: '38px', height: '38px', flexShrink: 0, borderRadius: '11px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(171, 241, 186, 0.12)', border: '1px solid rgba(171, 241, 186, 0.22)',
        color: 'var(--accent-primary)',
    } as React.CSSProperties,
    title: {
        margin: 0, fontSize: '17px', lineHeight: 1.35, fontWeight: 700,
        color: '#FAFAFA', letterSpacing: '-0.2px', overflow: 'hidden',
        textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%',
    } as React.CSSProperties,
    subtitle: { margin: '3px 0 0', fontSize: '12px', color: '#9CA3AF', lineHeight: 1.45 } as React.CSSProperties,
    closeBtn: {
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: '32px', height: '32px', flexShrink: 0, padding: 0,
        background: 'transparent', border: 'none', borderRadius: '9px',
        color: '#9CA3AF', cursor: 'pointer', transition: 'all 120ms ease',
    } as React.CSSProperties,
    body: {
        display: 'flex', flexDirection: 'column', gap: '20px',
        padding: '20px 24px', overflowY: 'auto', overscrollBehavior: 'contain',
    } as React.CSSProperties,
    error: {
        padding: '10px 12px', borderRadius: '10px', fontSize: '13px',
        background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)',
        color: '#FCA5A5',
    } as React.CSSProperties,
    sectionLabel: {
        margin: '0 0 10px', fontSize: '12px', fontWeight: 600, color: '#A1A1AA',
        textTransform: 'uppercase', letterSpacing: '0.05em',
    } as React.CSSProperties,
    inviteRow: { display: 'flex', alignItems: 'stretch', gap: '8px', flexWrap: 'wrap' } as React.CSSProperties,
    inputWrap: {
        flex: '1 1 230px', display: 'flex', alignItems: 'center', gap: '8px',
        padding: '0 12px', minHeight: '42px',
        background: '#121215', border: '1px solid #27272A',
        borderRadius: '10px', transition: 'border-color 120ms ease, box-shadow 120ms ease',
    } as React.CSSProperties,
    input: {
        flex: 1, minWidth: 0, padding: '10px 0', background: 'transparent',
        border: 'none', outline: 'none', color: '#FAFAFA', fontSize: '13px',
        fontFamily: FONT,
    } as React.CSSProperties,
    select: {
        background: '#18181B', color: '#E4E4E7', border: '1px solid #27272A',
        borderRadius: '8px', fontSize: '12px', padding: '8px 10px',
        cursor: 'pointer', colorScheme: 'dark', fontFamily: FONT,
    } as React.CSSProperties,
    primaryBtn: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
        background: 'var(--accent-primary)', color: 'var(--accent-primary-text)',
        border: 'none', borderRadius: '10px', padding: '10px 16px',
        fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: FONT,
    } as React.CSSProperties,
    secondaryBtn: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
        background: 'transparent', color: '#D4D4D8', border: '1px solid #27272A',
        borderRadius: '10px', padding: '9px 14px', fontSize: '13px',
        fontWeight: 600, cursor: 'pointer', fontFamily: FONT,
    } as React.CSSProperties,
    ghostBtn: {
        display: 'inline-flex', alignItems: 'center', gap: '5px',
        background: 'transparent', color: '#A1A1AA', border: 'none',
        borderRadius: '8px', padding: '7px 9px', fontSize: '12px',
        fontWeight: 500, cursor: 'pointer', fontFamily: FONT,
    } as React.CSSProperties,
    peopleList: { display: 'flex', flexDirection: 'column', gap: '8px' } as React.CSSProperties,
    personRow: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '12px', padding: '10px 12px', background: '#18181B',
        border: '1px solid #27272A', borderRadius: '10px', minHeight: '54px',
    } as React.CSSProperties,
    avatar: {
        width: '34px', height: '34px', flexShrink: 0, borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '13px', fontWeight: 700, color: '#141519',
        background: 'var(--accent-primary)',
    } as React.CSSProperties,
    personMeta: { display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 } as React.CSSProperties,
    personName: {
        fontSize: '13px', fontWeight: 600, color: '#FAFAFA',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
    } as React.CSSProperties,
    personSub: {
        fontSize: '11px', color: '#71717A', overflow: 'hidden',
        textOverflow: 'ellipsis', whiteSpace: 'nowrap',
    } as React.CSSProperties,
    rowActions: { display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 } as React.CSSProperties,
    iconBtn: {
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: '30px', height: '30px', padding: 0, background: 'transparent',
        border: 'none', borderRadius: '8px', color: '#71717A',
        cursor: 'pointer', transition: 'all 120ms ease',
    } as React.CSSProperties,
    cardBox: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '12px', padding: '12px 14px', background: '#18181B',
        border: '1px solid #27272A', borderRadius: '12px', flexWrap: 'wrap',
    } as React.CSSProperties,
    accessIcon: {
        width: '38px', height: '38px', flexShrink: 0, borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
    } as React.CSSProperties,
    divider: { height: '1px', background: '#27272A' } as React.CSSProperties,
    footer: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '12px', flexWrap: 'wrap', padding: '16px 24px',
        background: '#18181B', borderTop: '1px solid #27272A',
    } as React.CSSProperties,
    requestCard: {
        display: 'flex', flexDirection: 'column', gap: '8px',
        padding: '12px', background: 'rgba(245, 158, 11, 0.06)',
        border: '1px solid rgba(245, 158, 11, 0.24)', borderRadius: '12px',
    } as React.CSSProperties,
    requestPill: {
        display: 'inline-flex', alignItems: 'center', gap: '5px',
        padding: '5px 9px', borderRadius: '7px', fontSize: '11px',
        fontWeight: 700, cursor: 'pointer', fontFamily: FONT,
        background: 'rgba(171, 241, 186, 0.10)', border: '1px solid rgba(171, 241, 186, 0.28)',
        color: '#ABF1BA',
    } as React.CSSProperties,
    requestPillDanger: {
        display: 'inline-flex', alignItems: 'center', gap: '5px',
        padding: '5px 9px', borderRadius: '7px', fontSize: '11px',
        fontWeight: 700, cursor: 'pointer', fontFamily: FONT,
        background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.24)',
        color: '#FCA5A5',
    } as React.CSSProperties,
    empty: {
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        gap: '14px', padding: '28px 16px', textAlign: 'center',
    } as React.CSSProperties,
};

function initials(name: string): string {
    return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

export default function ShareModal({ projectId: propProjectId, projectTitle: propProjectTitle, initialTab = 'share', onClose }: ShareModalProps) {
    const { cloudProjectId, saveToCloudNow } = useAuth();
    const { documentTitle: uiDocumentTitle, dispatch } = useUI();

    const activeProjectId = propProjectId || cloudProjectId;
    const documentTitle = propProjectTitle || uiDocumentTitle || 'Document sans titre';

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
    const [winPos, setWinPos] = useState(() => {
        const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const h = typeof window !== 'undefined' ? window.innerHeight : 900;
        const panelW = Math.min(620, w - 32);
        const panelH = Math.min(780, h - 40);
        return { x: Math.max(16, (w - panelW) / 2), y: Math.max(16, (h - panelH) / 2) };
    });
    const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

    const startWindowDrag = (e: React.PointerEvent<HTMLDivElement>) => {
        if (isMobile) return;
        if ((e.target as HTMLElement).closest('button, input, select, textarea, a')) return;
        e.preventDefault();
        dragRef.current = { startX: e.clientX, startY: e.clientY, origX: winPos.x, origY: winPos.y };
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        document.body.style.userSelect = 'none';
    };
    const moveWindowDrag = (e: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (!drag) return;
        const maxX = Math.max(8, window.innerWidth - 160);
        const maxY = Math.max(8, window.innerHeight - 80);
        setWinPos({
            x: Math.max(8, Math.min(maxX, drag.origX + e.clientX - drag.startX)),
            y: Math.max(8, Math.min(maxY, drag.origY + e.clientY - drag.startY)),
        });
    };
    const endWindowDrag = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragRef.current) return;
        dragRef.current = null;
        document.body.style.userSelect = '';
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    useEffect(() => {
        setActiveTab(initialTab);
    }, [initialTab]);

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

    const handleCopyLink = async () => {
        const url = getShareUrl();
        if (!url) return;
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
            notify('Lien du document copié dans le presse-papier.', 'success');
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

    const isExportTab = activeTab === 'export';
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const viewportH = typeof window !== 'undefined' ? window.innerHeight : 900;
    const panelWidthPx = isMobile
        ? viewportW
        : isExportTab
            ? Math.min(1180, viewportW - 32)
            : Math.min(620, viewportW - 32);
    const panelHeightPx = isMobile
        ? viewportH
        : isExportTab
            ? Math.min(820, viewportH - 32)
            : Math.min(780, viewportH - 40);
    const panelLeft = isMobile ? 0 : Math.min(winPos.x, Math.max(8, viewportW - panelWidthPx - 8));
    const panelTop = isMobile ? 0 : winPos.y;

    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 10000, pointerEvents: 'none', fontFamily: FONT }}>
            <style>{css}</style>
            <div
                style={{
                    ...s.card,
                    position: 'fixed',
                    left: `${panelLeft}px`,
                    top: `${panelTop}px`,
                    width: `${panelWidthPx}px`,
                    maxWidth: 'none',
                    height: isExportTab ? `${panelHeightPx}px` : 'auto',
                    maxHeight: `${viewportH - 24}px`,
                    borderRadius: isMobile ? 0 : '18px',
                    pointerEvents: 'auto',
                }}
                role="dialog"
                aria-modal={isMobile || undefined}
                aria-labelledby="share-modal-title"
            >
                {/* Header */}
                <div
                    style={{ ...s.header, cursor: isMobile ? 'default' : 'grab', touchAction: 'none' }}
                    onPointerDown={startWindowDrag}
                    onPointerMove={moveWindowDrag}
                    onPointerUp={endWindowDrag}
                    onPointerCancel={endWindowDrag}
                    title={isMobile ? undefined : 'Glisser pour déplacer la fenêtre'}
                >
                    <div style={s.headerLeft}>
                        {!isMobile && (
                            <div style={{ display: 'flex', alignItems: 'center', color: '#52525B', flexShrink: 0, marginTop: '2px' }}>
                                <GripVertical size={16} aria-hidden="true" />
                            </div>
                        )}
                        <div style={s.iconCircle}>
                            {isExportTab ? <Download size={19} /> : <Shield size={19} />}
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <h2 id="share-modal-title" style={s.title} title={documentTitle}>
                                {isExportTab ? `Exporter « ${documentTitle} »` : `Partager « ${documentTitle} »`}
                            </h2>
                            <p style={s.subtitle}>
                                {isExportTab
                                    ? 'Export du carnet avec aperçu et paramètres de page'
                                    : 'Collaborateurs et autorisations de consultation ou d\'édition'}
                            </p>
                        </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {refreshing && !isExportTab && (
                            <span
                                aria-label="Actualisation des permissions"
                                style={{ display: 'flex', color: '#71717A', padding: '4px' }}
                            >
                                <RefreshCw size={14} style={{ animation: 'sr-share-spin 900ms linear infinite' }} />
                            </span>
                        )}
                        <button type="button" className="sr-share-close" style={s.closeBtn} onClick={onClose} aria-label="Fermer">
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Onglets Partage / Export dans la même vue flottante */}
                <div style={{ display: 'flex', gap: '4px', padding: '8px 20px', borderBottom: '1px solid #27272A', flexShrink: 0 }}>
                    {([
                        { id: 'share' as const, label: 'Partage', icon: <Shield size={14} /> },
                        { id: 'export' as const, label: 'Export', icon: <Download size={14} /> },
                    ]).map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            aria-selected={activeTab === tab.id}
                            role="tab"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                height: '32px',
                                padding: '0 12px',
                                borderRadius: '8px',
                                border: 'none',
                                background: activeTab === tab.id ? 'rgba(171,241,186,.12)' : 'transparent',
                                color: activeTab === tab.id ? 'var(--accent-primary)' : '#9CA3AF',
                                fontSize: '12.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                            }}
                        >
                            {tab.icon}
                            {tab.label}
                        </button>
                    ))}
                </div>

                {activeTab === 'share' ? (
                <>
                {/* Body */}
                <div style={s.body} className="sr-share-scroll">
                    {errorMsg && <div role="alert" style={s.error}>{errorMsg}</div>}

                    {!activeProjectId ? (
                        <div style={s.empty}>
                            <div style={{ ...s.iconCircle, width: '48px', height: '48px' }}>
                                <Lock size={22} />
                            </div>
                            <div>
                                <div style={{ fontSize: '14px', fontWeight: 600, color: '#FAFAFA', marginBottom: '6px' }}>
                                    Document non enregistré
                                </div>
                                <p style={{ margin: 0, fontSize: '13px', color: '#9CA3AF', lineHeight: 1.5 }}>
                                    Enregistrez ce document dans le cloud pour le partager avec d'autres personnes.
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
                                Enregistrer dans le Cloud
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
                            {/* Invite */}
                            <form onSubmit={handleInvite} style={s.inviteRow}>
                                <div style={s.inputWrap} className="sr-share-input">
                                    <UserPlus size={15} color="var(--accent-primary)" aria-hidden="true" />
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
                                    {submittingInvite ? 'Ajout…' : 'Envoyer'}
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
                                                <div style={{ ...s.accessIcon, width: '30px', height: '30px', background: 'rgba(245,158,11,.12)', color: '#FBBF24' }}>
                                                    <Inbox size={15} />
                                                </div>
                                                <div style={{ minWidth: 0, flex: 1 }}>
                                                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#FAFAFA' }}>{req.requester_name}</div>
                                                    {req.requester_email && <div style={{ fontSize: '11px', color: '#9CA3AF', overflow: 'hidden', textOverflow: 'ellipsis' }}>{req.requester_email}</div>}
                                                </div>
                                            </div>
                                            {req.message && (
                                                <div style={{ fontSize: '12px', color: '#D4D4D8', fontStyle: 'italic', paddingLeft: '11px', borderLeft: '2px solid rgba(245,158,11,.5)' }}>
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
                                            <div style={{ ...s.avatar, background: '#3F3F46', color: '#FAFAFA' }}>
                                                {initials(sharingDetails?.owner.username || 'P')}
                                            </div>
                                            <div style={s.personMeta}>
                                                <span style={s.personName}>
                                                    {sharingDetails?.owner.username || 'Propriétaire'}{sharingDetails?.is_owner ? ' (vous)' : ''}
                                                </span>
                                                <span style={s.personSub}>Propriétaire</span>
                                            </div>
                                        </div>
                                        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent-primary)', padding: '4px 8px', borderRadius: '6px', background: 'rgba(171,241,186,.10)' }}>
                                            Propriétaire
                                        </span>
                                    </div>

                                    {(sharingDetails?.collaborators || []).map((collab) => (
                                        <div key={collab.share_id} style={s.personRow} className="sr-share-row">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                                <div style={{ ...s.avatar, background: collab.role === 'editor' ? 'var(--accent-primary)' : '#3F3F46', color: collab.role === 'editor' ? '#141519' : '#FAFAFA' }}>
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
                                                    <span style={{ fontSize: '12px', color: '#9CA3AF' }}>
                                                        {collab.role === 'editor' ? 'Éditeur' : 'Lecteur'}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    ))}

                                    {(sharingDetails?.collaborators || []).length === 0 && (
                                        <div style={{ fontSize: '12px', color: '#71717A', padding: '2px 2px 4px' }}>
                                            Personne d'autre n'a encore accès à ce document.
                                        </div>
                                    )}
                                </div>
                            </section>

                            <div style={s.divider} />

                            {/* General access */}
                            <section>
                                <h3 style={s.sectionLabel}>Accès général</h3>
                                <div style={s.cardBox}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '11px', minWidth: 0 }}>
                                        <div style={{
                                            ...s.accessIcon,
                                            background: sharingDetails?.is_public ? 'rgba(171,241,186,.12)' : 'rgba(255,255,255,.05)',
                                            color: sharingDetails?.is_public ? 'var(--accent-primary)' : '#9CA3AF',
                                        }}>
                                            {sharingDetails?.is_public ? <Globe size={18} /> : <Lock size={18} />}
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <div style={{ fontSize: '13px', fontWeight: 600, color: '#FAFAFA' }}>
                                                {sharingDetails?.is_public ? 'Tous les utilisateurs disposant du lien' : 'Accès limité'}
                                            </div>
                                            <div style={{ fontSize: '11px', color: '#71717A', marginTop: '2px', lineHeight: 1.4 }}>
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
                                <div style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(255,255,255,.03)', border: '1px solid #27272A', fontSize: '12px', color: '#9CA3AF' }}>
                                    <Shield size={14} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                                    Seul le propriétaire peut modifier les autorisations de ce document.
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer */}
                <div style={s.footer}>
                    <button
                        type="button"
                        onClick={handleCopyLink}
                        disabled={!activeProjectId}
                        className="sr-share-secondary"
                        style={{
                            ...s.secondaryBtn,
                            opacity: activeProjectId ? 1 : 0.45,
                            cursor: activeProjectId ? 'pointer' : 'default',
                            color: copied ? 'var(--accent-primary)' : '#D4D4D8',
                            borderColor: copied ? 'rgba(171,241,186,.45)' : '#27272A',
                        }}
                    >
                        {copied ? <Check size={15} /> : <Link size={15} />}
                        {copied ? 'Lien copié' : 'Copier le lien'}
                    </button>

                    <button type="button" onClick={onClose} className="sr-share-primary" style={s.primaryBtn}>
                        Terminé
                    </button>
                </div>
                </>
                ) : (
                    <div style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
                        <ExportModal embedded onClose={() => setActiveTab('share')} />
                    </div>
                )}
            </div>
        </div>
    );
}
