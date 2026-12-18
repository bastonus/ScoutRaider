/**
 * AccessRequestPage.tsx — Page de demande d'accès à un document restreint.
 * Route: /access/:projectId
 *
 * Affichée automatiquement lorsqu'un utilisateur ouvre un document
 * (/d/:identifier) sans disposer des autorisations nécessaires.
 */

import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth, type AccessDeniedInfo } from '../AuthContext';
import { CloudAuthService } from '../logic/CloudAuthService';
import FleurDeLysLogo from '../components/layout/FleurDeLysLogo';
import AppFooter from '../components/layout/AppFooter';
import {
    ArrowLeft, CheckCircle2, FileText, Lock, LogIn, RefreshCw, Send, User,
} from 'lucide-react';

const FONT = "'Adwaita Sans', Cantarell, system-ui, sans-serif";

const css = `
@keyframes sr-access-spin { to { transform: rotate(360deg); } }
@keyframes sr-access-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
.sr-access-card { animation: sr-access-in .2s ease-out; }
.sr-access-input:focus { border-color: var(--accent-primary) !important; box-shadow: 0 0 0 2px rgba(171,241,186,.16) !important; }
.sr-access-primary { transition: background 120ms ease, opacity 120ms ease; }
.sr-access-primary:hover:not(:disabled) { background: var(--accent-primary-hover) !important; }
.sr-access-secondary { transition: border-color 120ms ease, color 120ms ease; }
.sr-access-secondary:hover:not(:disabled) { border-color: #3F3F46 !important; color: #FAFAFA !important; }
.sr-access-link:hover { color: var(--accent-hover) !important; }
.sr-access-input::placeholder { color: #52525B; }
`;

const s = {
    page: {
        position: 'relative',
        minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '28px 16px 72px', background: '#09090B', fontFamily: FONT,
    } as React.CSSProperties,
    card: {
        width: '100%', maxWidth: '460px', background: '#1C1C21',
        border: '1px solid #27272A', borderRadius: '18px', padding: '32px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.85)', color: '#FAFAFA',
    } as React.CSSProperties,
    brand: {
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: '10px', marginBottom: '24px',
    } as React.CSSProperties,
    brandText: { display: 'flex', alignItems: 'baseline', lineHeight: 1 } as React.CSSProperties,
    wordScout: { fontSize: '24px', fontWeight: 800, letterSpacing: '-1px', color: '#52525B' } as React.CSSProperties,
    wordRaider: { fontSize: '24px', fontWeight: 800, letterSpacing: '-1px', color: 'var(--accent-hover)' } as React.CSSProperties,
    badge: {
        display: 'inline-flex', alignItems: 'center', gap: '6px',
        padding: '5px 10px', marginBottom: '16px', borderRadius: 'var(--sr-nested-pill-r, 999px)',
        background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.22)',
        color: '#FCA5A5', fontSize: '11px', fontWeight: 600,
        textTransform: 'uppercase', letterSpacing: '0.05em',
    } as React.CSSProperties,
    title: {
        margin: '0 0 8px', fontSize: '21px', fontWeight: 700,
        color: '#FAFAFA', letterSpacing: '-0.3px', textAlign: 'center',
    } as React.CSSProperties,
    subtitle: {
        margin: '0 0 20px', fontSize: '13px', lineHeight: 1.55,
        color: '#9CA3AF', textAlign: 'center',
    } as React.CSSProperties,
    docBadge: {
        display: 'flex', alignItems: 'center', gap: '12px',
        padding: '12px 14px', marginBottom: '18px',
        background: '#121215', border: '1px solid #27272A', borderRadius: '12px',
    } as React.CSSProperties,
    docIcon: {
        width: '38px', height: '38px', flexShrink: 0, borderRadius: '10px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(171, 241, 186, 0.10)', border: '1px solid rgba(171, 241, 186, 0.20)',
        color: 'var(--accent-primary)',
    } as React.CSSProperties,
    docTitle: {
        fontSize: '14px', fontWeight: 600, color: '#FAFAFA',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
    } as React.CSSProperties,
    docOwner: { fontSize: '12px', color: '#9CA3AF', marginTop: '2px' } as React.CSSProperties,
    authBox: {
        display: 'flex', flexDirection: 'column', gap: '10px',
        padding: '14px', marginBottom: '16px', borderRadius: '12px',
        background: 'rgba(171, 241, 186, 0.05)', border: '1px solid rgba(171, 241, 186, 0.18)',
    } as React.CSSProperties,
    authText: { fontSize: '12px', lineHeight: 1.5, color: '#ABF1BA', textAlign: 'center' } as React.CSSProperties,
    loginBtn: {
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
        width: '100%', padding: '10px', borderRadius: '10px', border: 'none',
        background: 'var(--accent-primary)', color: 'var(--accent-primary-text)',
        fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: FONT,
    } as React.CSSProperties,
    divider: { display: 'flex', alignItems: 'center', gap: '10px', margin: '2px 0' } as React.CSSProperties,
    dividerLine: { flex: 1, height: '1px', background: '#27272A' } as React.CSSProperties,
    dividerText: {
        fontSize: '10px', fontWeight: 500, color: '#52525B',
        textTransform: 'uppercase', letterSpacing: '0.07em',
    } as React.CSSProperties,
    form: { display: 'flex', flexDirection: 'column', gap: '13px' } as React.CSSProperties,
    rowTwo: { display: 'flex', gap: '10px', flexWrap: 'wrap' } as React.CSSProperties,
    field: { display: 'flex', flexDirection: 'column', gap: '6px', flex: '1 1 160px', minWidth: 0 } as React.CSSProperties,
    label: {
        fontSize: '11.5px', fontWeight: 600, color: '#A1A1AA',
        textTransform: 'uppercase', letterSpacing: '0.03em',
    } as React.CSSProperties,
    labelOptional: { fontWeight: 400, color: '#52525B', textTransform: 'none', letterSpacing: 0 } as React.CSSProperties,
    input: {
        width: '100%', boxSizing: 'border-box', padding: '10px 12px',
        background: '#121215', border: '1px solid #27272A', borderRadius: '10px',
        color: '#FAFAFA', fontSize: '13px', outline: 'none', fontFamily: FONT,
        transition: 'border-color 120ms ease, box-shadow 120ms ease',
    } as React.CSSProperties,
    textarea: {
        width: '100%', boxSizing: 'border-box', padding: '10px 12px',
        background: '#121215', border: '1px solid #27272A', borderRadius: '10px',
        color: '#FAFAFA', fontSize: '13px', outline: 'none', fontFamily: FONT,
        resize: 'vertical', minHeight: '78px',
        transition: 'border-color 120ms ease, box-shadow 120ms ease',
    } as React.CSSProperties,
    userLine: {
        display: 'flex', alignItems: 'center', gap: '7px',
        fontSize: '12px', color: '#9CA3AF', padding: '2px 2px 0',
    } as React.CSSProperties,
    error: {
        padding: '9px 11px', borderRadius: '9px', fontSize: '12px',
        background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)',
        color: '#FCA5A5',
    } as React.CSSProperties,
    actions: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: '8px', marginTop: '4px', flexWrap: 'wrap',
    } as React.CSSProperties,
    backBtn: {
        display: 'inline-flex', alignItems: 'center', gap: '6px',
        background: 'transparent', color: '#A1A1AA', border: '1px solid #27272A',
        borderRadius: '10px', padding: '9px 12px', fontSize: '12px',
        fontWeight: 500, cursor: 'pointer', fontFamily: FONT,
    } as React.CSSProperties,
    submitBtn: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
        background: 'var(--accent-primary)', color: 'var(--accent-primary-text)',
        border: 'none', borderRadius: '10px', padding: '10px 16px',
        fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: FONT,
    } as React.CSSProperties,
    switchBtn: {
        display: 'block', margin: '14px auto 0', background: 'transparent',
        border: 'none', color: '#71717A', fontSize: '12px',
        cursor: 'pointer', fontFamily: FONT, textDecoration: 'underline',
    } as React.CSSProperties,
    success: {
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        textAlign: 'center', padding: '16px 0 4px',
    } as React.CSSProperties,
    successIcon: {
        width: '64px', height: '64px', borderRadius: '50%', marginBottom: '16px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(171, 241, 186, 0.12)', border: '1px solid rgba(171, 241, 186, 0.25)',
        color: 'var(--accent-primary)',
    } as React.CSSProperties,
    successTitle: { margin: '0 0 8px', fontSize: '19px', fontWeight: 700, color: '#FAFAFA' } as React.CSSProperties,
    successText: { margin: '0 0 22px', fontSize: '13px', lineHeight: 1.6, color: '#9CA3AF' } as React.CSSProperties,
};

type DeniedLocationState = Partial<AccessDeniedInfo> | null;

export default function AccessRequestPage() {
    const { projectId: routeProjectId } = useParams<{ projectId: string }>();
    const [searchParams] = useSearchParams();
    const location = useLocation();
    const navigate = useNavigate();
    const { user, isAuthenticated, isLoading, accessDenied, clearAccessDenied, logout } = useAuth();

    const locationInfo = (location.state || null) as DeniedLocationState;
    const projectId = routeProjectId || accessDenied?.projectId || locationInfo?.projectId || '';
    const projectTitle =
        searchParams.get('title')
        || locationInfo?.projectTitle
        || accessDenied?.projectTitle
        || 'Document protégé';
    const ownerUsername =
        searchParams.get('owner')
        || locationInfo?.ownerUsername
        || accessDenied?.ownerUsername
        || 'le propriétaire';

    const [name, setName] = useState(user?.username || '');
    const [email, setEmail] = useState(user?.email || '');
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);
    const [alreadyHasAccess, setAlreadyHasAccess] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (!projectId && !isLoading) navigate('/projects', { replace: true });
    }, [projectId, isLoading, navigate]);

    // La page conserve ses informations via l'URL ; on nettoie l'état de refus
    // pour qu'une nouvelle tentative sur le document puisse rediriger à nouveau.
    useEffect(() => {
        clearAccessDenied();
    }, [clearAccessDenied]);

    useEffect(() => {
        setName((current) => current || user?.username || '');
        setEmail((current) => current || user?.email || '');
    }, [user?.username, user?.email]);

    const docPath = `/d/${encodeURIComponent(projectId)}`;
    const loginUrl = `/login?redirect=${encodeURIComponent(docPath)}`;

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!projectId) return;
        setErrorMsg(null);
        setSending(true);
        try {
            const res = await CloudAuthService.requestAccess(
                projectId,
                name.trim() || user?.username || 'Utilisateur anonyme',
                email.trim() || user?.email || undefined,
                message.trim() || undefined,
            );
            setAlreadyHasAccess(Boolean((res as any)?.already_has_access));
            setSent(true);
        } catch (err: any) {
            setErrorMsg(err.message || "Impossible d'envoyer la demande. Réessayez dans un instant.");
        } finally {
            setSending(false);
        }
    };

    const handleSwitchAccount = () => {
        logout();
        navigate(loginUrl);
    };

    if (isLoading) {
        return (
            <div style={{ ...s.page, display: 'flex' }}>
                <div style={{
                    width: '30px', height: '30px', borderRadius: '50%',
                    border: '2px solid #27272A', borderTopColor: 'var(--accent-primary)',
                    animation: 'sr-access-spin .8s linear infinite',
                }} />
            </div>
        );
    }

    return (
        <div style={s.page}>
            <style>{css}</style>
            <div style={s.card} className="sr-access-card">
                <div style={s.brand}>
                    <FleurDeLysLogo size={34} color="var(--accent-primary)" />
                    <div style={s.brandText}>
                        <span style={s.wordScout}>Scout</span>
                        <span style={s.wordRaider}>Raider</span>
                    </div>
                </div>

                {!sent ? (
                    <>
                        <div style={{ display: 'flex', justifyContent: 'center' }}>
                            <span style={s.badge}><Lock size={11} /> Accès restreint</span>
                        </div>

                        <h1 style={s.title}>Demander l'accès</h1>
                        <p style={s.subtitle}>
                            Ce document est protégé. Envoyez une demande au propriétaire pour pouvoir l'ouvrir.
                        </p>

                        <div style={s.docBadge}>
                            <div style={s.docIcon}><FileText size={19} /></div>
                            <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={s.docTitle} title={projectTitle}>{projectTitle}</div>
                                <div style={s.docOwner}>
                                    Propriétaire : <strong style={{ color: '#D4D4D8' }}>{ownerUsername}</strong>
                                </div>
                            </div>
                        </div>

                        {!isAuthenticated && (
                            <div style={s.authBox}>
                                <div style={s.authText}>
                                    Connectez-vous avec un compte autorisé, ou demandez l'accès en tant qu'invité.
                                </div>
                                <button type="button" className="sr-access-primary" style={s.loginBtn} onClick={() => navigate(loginUrl)}>
                                    <LogIn size={14} /> Se connecter / S'inscrire
                                </button>
                                <div style={s.divider}>
                                    <span style={s.dividerLine} />
                                    <span style={s.dividerText}>ou demander l'accès</span>
                                    <span style={s.dividerLine} />
                                </div>
                            </div>
                        )}

                        {isAuthenticated && user && (
                            <div style={s.userLine}>
                                <User size={13} style={{ color: 'var(--accent-primary)' }} />
                                Connecté en tant que <strong style={{ color: '#D4D4D8' }}>{user.username}</strong>
                                {user.email ? <span style={{ color: '#71717A' }}>({user.email})</span> : null}
                            </div>
                        )}

                        <form onSubmit={handleSend} style={s.form}>
                            {!isAuthenticated && (
                                <div style={s.rowTwo}>
                                    <div style={s.field}>
                                        <label htmlFor="access-name" style={s.label}>Votre nom ou pseudo</label>
                                        <input
                                            id="access-name"
                                            type="text"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="Scout Raider"
                                            className="sr-access-input"
                                            style={s.input}
                                        />
                                    </div>
                                    <div style={s.field}>
                                        <label htmlFor="access-email" style={s.label}>
                                            E-mail <span style={s.labelOptional}>(optionnel)</span>
                                        </label>
                                        <input
                                            id="access-email"
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="scout@exemple.fr"
                                            className="sr-access-input"
                                            style={s.input}
                                        />
                                    </div>
                                </div>
                            )}

                            <div style={s.field}>
                                <label htmlFor="access-message" style={s.label}>
                                    Message au propriétaire <span style={s.labelOptional}>(facultatif)</span>
                                </label>
                                <textarea
                                    id="access-message"
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    placeholder="Bonjour, je fais partie de l'équipe pour le raid du week-end…"
                                    className="sr-access-input"
                                    style={s.textarea}
                                    rows={3}
                                />
                            </div>

                            {errorMsg && <div role="alert" style={s.error}>{errorMsg}</div>}

                            <div style={s.actions}>
                                <button type="button" className="sr-access-secondary" style={s.backBtn} onClick={() => navigate('/projects')}>
                                    <ArrowLeft size={14} /> Mes carnets
                                </button>
                                <button type="submit" className="sr-access-primary" style={{ ...s.submitBtn, opacity: sending ? 0.65 : 1 }} disabled={sending}>
                                    {sending ? <RefreshCw size={14} style={{ animation: 'sr-access-spin 900ms linear infinite' }} /> : <Send size={14} />}
                                    {sending ? 'Envoi…' : "Demander l'accès"}
                                </button>
                            </div>
                        </form>

                        {isAuthenticated && (
                            <button type="button" style={s.switchBtn} onClick={handleSwitchAccount}>
                                Ce n'est pas moi — changer de compte
                            </button>
                        )}
                    </>
                ) : (
                    <div style={s.success}>
                        <div style={s.successIcon}><CheckCircle2 size={34} /></div>
                        <h2 style={s.successTitle}>
                            {alreadyHasAccess ? 'Vous avez déjà accès' : "Demande d'accès envoyée"}
                        </h2>
                        <p style={s.successText}>
                            {alreadyHasAccess ? (
                                <>Vous pouvez maintenant ouvrir ce document.</>
                            ) : (
                                <>
                                    Votre demande a bien été transmise à <strong style={{ color: '#D4D4D8' }}>{ownerUsername}</strong>.<br />
                                    Vous pourrez ouvrir ce document dès que le propriétaire l'aura validée.
                                </>
                            )}
                        </p>
                        <button
                            type="button"
                            className="sr-access-primary"
                            style={{ ...s.submitBtn, width: '100%' }}
                            onClick={() => navigate(alreadyHasAccess ? docPath : '/projects', { replace: alreadyHasAccess })}
                        >
                            {alreadyHasAccess ? 'Ouvrir le document' : 'Retour à mes carnets'}
                        </button>
                    </div>
                )}
            </div>
            <AppFooter style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} />
        </div>
    );
}
