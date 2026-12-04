/**
 * LoginPage.tsx — Page de connexion / inscription ScoutRaider
 * Route: / (redirige vers /projects si déjà connecté)
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import FleurDeLysLogo from '../components/layout/FleurDeLysLogo';
import AppFooter from '../components/layout/AppFooter';
import { version } from '../../package.json';
import { CloudAuthService } from '../logic/CloudAuthService';
import { getPasswordChecks, isStrongPassword } from '../logic/passwordPolicy';
import { Check, X, Loader2, MailCheck, ArrowLeft } from 'lucide-react';

type Tab = 'login' | 'register';
type CheckStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error';

/** Map raw error messages / HTTP status hints to user-friendly French messages */
function parseAuthError(raw: string, tab: Tab): { message: string; hint?: string } {
    const r = raw.toLowerCase();

    // Network / server unreachable
    if (r.includes('failed to fetch') || r.includes('networkerror') || r.includes('network') || r.includes('fetch')) {
        return {
            message: '🌐 Impossible de contacter le serveur.',
            hint: 'Vérifiez votre connexion Internet ou réessayez dans quelques instants.',
        };
    }

    // Login-specific errors
    if (tab === 'login') {
        if (r.includes('identifiant') || r.includes('incorrect') || r.includes('401') || r.includes('unauthorized')) {
            return {
                message: '❌ Nom d\'utilisateur ou mot de passe incorrect.',
                hint: 'Vérifiez vos identifiants. Pas encore de compte ? Utilisez l\'onglet "Inscription".',
            };
        }
    }

    // Register-specific errors
    if (tab === 'register') {
        if (r.includes('déjà utilisé') || r.includes('already') || r.includes('409') || r.includes('conflict')) {
            return {
                message: '⚠️ Ce nom d\'utilisateur est déjà pris.',
                hint: 'Choisissez un autre pseudo ou connectez-vous si vous avez déjà un compte.',
            };
        }
        if (r.includes('email') && (r.includes('déjà') || r.includes('already'))) {
            return {
                message: '⚠️ Cette adresse e-mail est déjà associée à un compte.',
                hint: 'Utilisez une autre adresse ou connectez-vous.',
            };
        }
        if (r.includes('3 caract') || r.includes('username')) {
            return { message: '⚠️ Le pseudo doit contenir au moins 3 caractères.' };
        }
        if (r.includes('6 caract') || r.includes('password') || r.includes('mot de passe')) {
            return { message: '⚠️ Le mot de passe doit contenir au moins 6 caractères.' };
        }
    }

    // Generic server error
    if (r.includes('500') || r.includes('internal')) {
        return {
            message: '🔧 Erreur interne du serveur.',
            hint: 'Notre serveur rencontre un problème. Réessayez dans quelques instants.',
        };
    }

    // Fallback: show raw message cleaned up
    return { message: raw.charAt(0).toUpperCase() + raw.slice(1) };
}

export default function LoginPage() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { isAuthenticated, isLoading, login, register, continueAsGuest } = useAuth();

    // Retour vers le document demandé après connexion (ex. lien partagé).
    const rawRedirect = searchParams.get('redirect');
    const redirectTo = rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
        ? rawRedirect
        : '/projects';

    const [tab, setTab] = useState<Tab>('login');
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<{ message: string; hint?: string } | null>(null);
    const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string; email?: string }>({});
    const [submitting, setSubmitting] = useState(false);
    const [usernameStatus, setUsernameStatus] = useState<CheckStatus>('idle');
    const [emailStatus, setEmailStatus] = useState<CheckStatus>('idle');
    const [registrationSuccess, setRegistrationSuccess] = useState<{ email: string } | null>(null);
    const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
    const [debugVerificationUrl, setDebugVerificationUrl] = useState<string | null>(null);

    // Flux « mot de passe oublié »
    const [authView, setAuthView] = useState<'form' | 'forgot'>(
        () => (searchParams.get('forgot') === '1' ? 'forgot' : 'form')
    );
    const [forgotEmail, setForgotEmail] = useState('');
    const [forgotSubmitting, setForgotSubmitting] = useState(false);
    const [forgotError, setForgotError] = useState<string | null>(null);
    const [forgotSent, setForgotSent] = useState(false);
    const [debugResetUrl, setDebugResetUrl] = useState<string | null>(null);

    const usernameTrimmed = username.trim();
    const emailTrimmed = email.trim();
    const usernameFormatValid = /^[a-zA-Z0-9_-]{3,50}$/.test(usernameTrimmed);
    const emailFormatValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed);
    const passwordChecks = getPasswordChecks(password);
    const passwordStrong = isStrongPassword(password);
    const registerBlocked = tab === 'register' && (
        !usernameFormatValid || usernameStatus !== 'available'
        || !emailFormatValid || emailStatus !== 'available'
        || !passwordStrong
    );

    // Redirect if already authenticated
    useEffect(() => {
        if (!isLoading && isAuthenticated && !registrationSuccess) {
            navigate(redirectTo, { replace: true });
        }
    }, [isAuthenticated, isLoading, navigate, redirectTo, registrationSuccess]);

    useEffect(() => {
        if (tab !== 'register') {
            setUsernameStatus('idle');
            return;
        }
        if (!usernameTrimmed) {
            setUsernameStatus('idle');
            return;
        }
        if (!usernameFormatValid) {
            setUsernameStatus('invalid');
            return;
        }
        let cancelled = false;
        setUsernameStatus('checking');
        const timer = window.setTimeout(async () => {
            try {
                const res = await CloudAuthService.checkAvailability({ username: usernameTrimmed });
                if (!cancelled) setUsernameStatus(res.username_available === false ? 'taken' : 'available');
            } catch {
                if (!cancelled) setUsernameStatus('error');
            }
        }, 500);
        return () => { cancelled = true; window.clearTimeout(timer); };
    }, [tab, usernameTrimmed, usernameFormatValid]);

    useEffect(() => {
        if (tab !== 'register') {
            setEmailStatus('idle');
            return;
        }
        if (!emailTrimmed) {
            setEmailStatus('idle');
            return;
        }
        if (!emailFormatValid) {
            setEmailStatus('invalid');
            return;
        }
        let cancelled = false;
        setEmailStatus('checking');
        const timer = window.setTimeout(async () => {
            try {
                const res = await CloudAuthService.checkAvailability({ email: emailTrimmed });
                if (!cancelled) setEmailStatus(res.email_available === false ? 'taken' : 'available');
            } catch {
                if (!cancelled) setEmailStatus('error');
            }
        }, 600);
        return () => { cancelled = true; window.clearTimeout(timer); };
    }, [tab, emailTrimmed, emailFormatValid]);

    /** Client-side validation before hitting the API */
    const validate = (): boolean => {
        const errs: typeof fieldErrors = {};
        if (!username.trim()) {
            errs.username = 'Le nom d\'utilisateur est requis.';
        } else if (tab === 'register' && !usernameFormatValid) {
            errs.username = '3 à 50 caractères : lettres, chiffres, tirets et underscores.';
        } else if (tab === 'register' && usernameStatus === 'taken') {
            errs.username = 'Ce nom d\'utilisateur est déjà pris.';
        }
        if (!password) {
            errs.password = 'Le mot de passe est requis.';
        } else if (tab === 'register' && !passwordStrong) {
            errs.password = 'Le mot de passe doit contenir 8 caractères, une minuscule, une majuscule et un chiffre.';
        }
        if (tab === 'register' && !emailTrimmed) {
            errs.email = 'L\'adresse e-mail est requise pour vérifier le compte.';
        } else if (tab === 'register' && !emailFormatValid) {
            errs.email = 'Adresse e-mail invalide.';
        } else if (tab === 'register' && emailStatus === 'taken') {
            errs.email = 'Cette adresse e-mail est déjà associée à un compte.';
        }
        setFieldErrors(errs);
        return Object.keys(errs).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setFieldErrors({});
        if (!validate()) return;
        setSubmitting(true);
        try {
            if (tab === 'login') {
                await login(username.trim(), password);
            } else {
                await register(username.trim(), password, email.trim() || undefined);
                setRegistrationSuccess({ email: email.trim() });
                return;
            }
            navigate(redirectTo, { replace: true });
        } catch (err: any) {
            const raw: string = err.message || 'Une erreur est survenue.';
            setError(parseAuthError(raw, tab));
        } finally {
            setSubmitting(false);
        }
    };

    const handleGuest = () => {
        continueAsGuest();
        navigate(redirectTo, { replace: true });
    };

    const openForgotPassword = () => {
        const prefill = emailTrimmed || (usernameTrimmed.includes('@') ? usernameTrimmed : '');
        setForgotEmail(prefill);
        setForgotError(null);
        setForgotSent(false);
        setDebugResetUrl(null);
        setAuthView('forgot');
    };

    const handleForgotSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setForgotError(null);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim())) {
            setForgotError('Saisissez une adresse e-mail valide.');
            return;
        }
        setForgotSubmitting(true);
        try {
            const res = await CloudAuthService.forgotPassword(forgotEmail.trim());
            if (res.debug_reset_url) setDebugResetUrl(res.debug_reset_url);
            setForgotSent(true);
        } catch (err: any) {
            setForgotError(err?.message || 'Impossible d’envoyer l’email pour le moment.');
        } finally {
            setForgotSubmitting(false);
        }
    };

    if (isLoading) {
        return (
            <div style={styles.loadingContainer}>
                <div style={styles.spinner} />
            </div>
        );
    }

    if (registrationSuccess) {
        return (
            <div style={styles.page}>
                <div style={styles.card}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '14px', padding: '18px 0' }}>
                        <div style={{ width: '52px', height: '52px', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--semantic-success-bg)', color: 'var(--semantic-green)' }}>
                            <MailCheck size={26} />
                        </div>
                        <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: '#FAFAFA' }}>Compte créé</h1>
                        <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#A1A1AA', maxWidth: '320px' }}>
                            Nous attendons la vérification de votre adresse email.
                            Un lien vient d’être envoyé à <strong style={{ color: '#FAFAFA' }}>{registrationSuccess.email}</strong>.
                        </p>
                        <p style={{ margin: 0, fontSize: '11.5px', lineHeight: 1.5, color: '#71717A' }}>
                            Cliquez sur le lien pour activer votre compte. Pensez à vérifier les spams.
                        </p>
                        {resendState === 'sent' && <span style={{ fontSize: '11.5px', color: 'var(--semantic-green)' }}>Email renvoyé.</span>}
                        {resendState === 'error' && <span style={{ fontSize: '11.5px', color: '#fca5a5' }}>Impossible de renvoyer l’email.</span>}
                        {debugVerificationUrl && (
                            <a href={debugVerificationUrl} style={{ fontSize: '11px', color: 'var(--accent-hover)', textDecoration: 'underline', wordBreak: 'break-all' }}>
                                Lien de vérification de développement
                            </a>
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', marginTop: '6px' }}>
                            <button type="button" className="sr-submit" style={styles.submitBtn} onClick={() => navigate(redirectTo, { replace: true })}>
                                Aller aux projets
                            </button>
                            <button
                                type="button"
                                className="sr-guest"
                                style={styles.guestBtn}
                                disabled={resendState === 'sending'}
                                onClick={async () => {
                                    setResendState('sending');
                                    try {
                                        const res = await CloudAuthService.resendVerification();
                                        if (res.debug_verification_url) setDebugVerificationUrl(res.debug_verification_url);
                                        setResendState('sent');
                                    } catch {
                                        setResendState('error');
                                    }
                                }}
                            >
                                {resendState === 'sending' ? 'Envoi…' : 'Renvoyer l’email de vérification'}
                            </button>
                        </div>
                    </div>
                </div>
                <AppFooter style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} />
            </div>
        );
    }

    if (authView === 'forgot') {
        return (
            <div style={styles.page}>
                <style>{`
                    @keyframes spin { to { transform: rotate(360deg); } }
                    .sr-input:focus { border-color: var(--accent-primary) !important; box-shadow: 0 0 0 2px rgba(171,241,186,0.18) !important; }
                    .sr-submit:hover:not(:disabled) { background: var(--accent-primary-hover) !important; }
                    .sr-link:hover { color: #FAFAFA !important; }
                `}</style>
                <div style={styles.card}>
                    <div style={styles.wordmark}>
                        <FleurDeLysLogo size={48} color="var(--accent-primary)" />
                        <div style={styles.wordmarkText}>
                            <span style={styles.wordScout}>Scout</span>
                            <span style={styles.wordRaider}>Raider</span>
                            <span style={styles.versionBadge}>v{version}</span>
                        </div>
                        <p style={styles.tagline}>Créateur d'énigmes & carnets de raid</p>
                    </div>

                    <button
                        type="button"
                        className="sr-link"
                        style={styles.backLink}
                        onClick={() => setAuthView('form')}
                    >
                        <ArrowLeft size={14} /> Retour à la connexion
                    </button>

                    {forgotSent ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '14px', padding: '6px 0' }}>
                            <div style={{ width: '52px', height: '52px', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--semantic-success-bg)', color: 'var(--semantic-green)' }}>
                                <MailCheck size={26} />
                            </div>
                            <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: '#FAFAFA' }}>Email envoyé</h1>
                            <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#A1A1AA', maxWidth: '320px' }}>
                                Si un compte est associé à <strong style={{ color: '#FAFAFA' }}>{forgotEmail.trim()}</strong>,
                                un lien de réinitialisation vient d’être envoyé.
                            </p>
                            <p style={{ margin: 0, fontSize: '11.5px', lineHeight: 1.5, color: '#71717A' }}>
                                Le lien est valable un temps limité (1 heure par défaut). Pensez à vérifier vos spams.
                            </p>
                            {debugResetUrl && (
                                <a href={debugResetUrl} style={{ fontSize: '11px', color: 'var(--accent-hover)', textDecoration: 'underline', wordBreak: 'break-all' }}>
                                    Lien de réinitialisation de développement
                                </a>
                            )}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', marginTop: '6px' }}>
                                <button type="button" className="sr-submit" style={styles.submitBtn} onClick={() => setAuthView('form')}>
                                    Retour à la connexion
                                </button>
                                <button
                                    type="button"
                                    className="sr-guest"
                                    style={styles.guestBtn}
                                    disabled={forgotSubmitting}
                                    onClick={() => { setForgotSent(false); setForgotError(null); }}
                                >
                                    Utiliser une autre adresse
                                </button>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleForgotSubmit} style={styles.form} noValidate>
                            <div>
                                <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: '#FAFAFA' }}>Mot de passe oublié</h1>
                                <p style={{ margin: '8px 0 0', fontSize: '12.5px', lineHeight: 1.55, color: '#A1A1AA' }}>
                                    Saisissez l’adresse e-mail associée à votre compte. Nous vous enverrons un lien sécurisé
                                    pour choisir un nouveau mot de passe.
                                </p>
                            </div>

                            <div style={styles.fieldGroup}>
                                <label htmlFor="forgot-email" style={styles.label}>Adresse e-mail</label>
                                <input
                                    id="forgot-email"
                                    name="email"
                                    className="sr-input"
                                    style={styles.input}
                                    type="email"
                                    value={forgotEmail}
                                    onChange={e => setForgotEmail(e.target.value)}
                                    placeholder="email@exemple.fr"
                                    autoComplete="email"
                                    autoFocus
                                />
                            </div>

                            {forgotError && (
                                <div role="alert" style={styles.errorBox}>{forgotError}</div>
                            )}

                            <button
                                className="sr-submit"
                                style={{ ...styles.submitBtn, opacity: forgotSubmitting ? 0.65 : 1 }}
                                type="submit"
                                disabled={forgotSubmitting}
                            >
                                {forgotSubmitting ? 'Envoi…' : 'Envoyer le lien de réinitialisation'}
                            </button>
                        </form>
                    )}
                </div>
                <AppFooter style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} />
            </div>
        );
    }

    return (
        <div style={styles.page}>
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                .sr-input:focus { border-color: var(--accent-primary) !important; box-shadow: 0 0 0 2px rgba(171,241,186,0.18) !important; }
                .sr-submit:hover:not(:disabled) { background: var(--accent-primary-hover) !important; }
                .sr-guest:hover { border-color: #3F3F46 !important; color: #FAFAFA !important; }
                .sr-link:hover { color: #FAFAFA !important; }
            `}</style>

            <div style={styles.card}>
                {/* ── Wordmark ── */}
                <div style={styles.wordmark}>
                    <FleurDeLysLogo size={48} color="var(--accent-primary)" />
                    <div style={styles.wordmarkText}>
                        <span style={styles.wordScout}>Scout</span>
                        <span style={styles.wordRaider}>Raider</span>
                        <span style={styles.versionBadge}>v{version}</span>
                    </div>
                    <p style={styles.tagline}>Créateur d'énigmes & carnets de raid</p>
                </div>

                {/* ── Tabs ── */}
                <div role="tablist" aria-label="Mode d'authentification" style={styles.tabRow}>
                    <button
                        role="tab"
                        aria-selected={tab === 'login'}
                        style={{ ...styles.tabBtn, ...(tab === 'login' ? styles.tabBtnActive : {}) }}
                        onClick={() => { setTab('login'); setError(null); setFieldErrors({}); }}
                        type="button"
                    >
                        Connexion
                    </button>
                    <button
                        role="tab"
                        aria-selected={tab === 'register'}
                        style={{ ...styles.tabBtn, ...(tab === 'register' ? styles.tabBtnActive : {}) }}
                        onClick={() => { setTab('register'); setError(null); setFieldErrors({}); }}
                        type="button"
                    >
                        Inscription
                    </button>
                </div>

                {/* ── Form ── */}
                <form onSubmit={handleSubmit} style={styles.form} noValidate>
                    <div style={styles.fieldGroup}>
                        <label htmlFor="login-username" style={styles.label}>Nom d'utilisateur</label>
                        <input
                            id="login-username"
                            name="username"
                            className="sr-input"
                            style={{ ...styles.input, ...(fieldErrors.username ? styles.inputError : {}) }}
                            type="text"
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            placeholder={tab === 'login' ? 'scout_raider' : 'mon_pseudo'}
                            autoComplete="username"
                            aria-invalid={!!fieldErrors.username}
                            aria-describedby={fieldErrors.username ? 'login-username-error' : undefined}
                        />
                        {fieldErrors.username && (
                            <span id="login-username-error" style={styles.fieldError}>{fieldErrors.username}</span>
                        )}
                        {tab === 'register' && usernameStatus !== 'idle' && !fieldErrors.username && (
                            <span style={{ ...styles.fieldStatus, ...(usernameStatus === 'available' ? styles.fieldStatusOk : styles.fieldStatusBad) }}>
                                {usernameStatus === 'checking' && <><Loader2 size={11} className="spin" /> Vérification…</>}
                                {usernameStatus === 'available' && <><Check size={12} /> Disponible</>}
                                {usernameStatus === 'taken' && <><X size={12} /> Déjà pris</>}
                                {usernameStatus === 'invalid' && <><X size={12} /> 3 à 50 caractères, lettres/chiffres/_/-</>}
                                {usernameStatus === 'error' && <><X size={12} /> Vérification indisponible</>}
                            </span>
                        )}
                    </div>

                    {tab === 'register' && (
                        <div style={styles.fieldGroup}>
                            <label htmlFor="login-email" style={styles.label}>
                                E-mail
                            </label>
                            <input
                                id="login-email"
                                required={tab === 'register'}
                                name="email"
                                className="sr-input"
                                style={{ ...styles.input, ...(fieldErrors.email ? styles.inputError : {}) }}
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="email@exemple.fr"
                                autoComplete="email"
                                aria-invalid={!!fieldErrors.email}
                                aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                            />
                            {fieldErrors.email && (
                                <span id="login-email-error" style={styles.fieldError}>{fieldErrors.email}</span>
                            )}
                            {tab === 'register' && emailStatus !== 'idle' && !fieldErrors.email && (
                                <span style={{ ...styles.fieldStatus, ...(emailStatus === 'available' ? styles.fieldStatusOk : styles.fieldStatusBad) }}>
                                    {emailStatus === 'checking' && <><Loader2 size={11} className="spin" /> Vérification…</>}
                                    {emailStatus === 'available' && <><Check size={12} /> Adresse valide et disponible</>}
                                    {emailStatus === 'taken' && <><X size={12} /> Déjà associée à un compte</>}
                                    {emailStatus === 'invalid' && <><X size={12} /> Format d’adresse invalide</>}
                                    {emailStatus === 'error' && <><X size={12} /> Vérification indisponible</>}
                                </span>
                            )}
                        </div>
                    )}

                    <div style={styles.fieldGroup}>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px' }}>
                            <label htmlFor="login-password" style={styles.label}>Mot de passe</label>
                            {tab === 'login' && (
                                <button type="button" className="sr-link" style={styles.forgotLink} onClick={openForgotPassword}>
                                    Mot de passe oublié ?
                                </button>
                            )}
                        </div>
                        <input
                            id="login-password"
                            name="password"
                            className="sr-input"
                            style={{ ...styles.input, ...(fieldErrors.password ? styles.inputError : {}) }}
                            type="password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="••••••••"
                            autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                            aria-invalid={!!fieldErrors.password}
                            aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                        />
                        {fieldErrors.password && (
                            <span id="login-password-error" style={styles.fieldError}>{fieldErrors.password}</span>
                        )}
                        {tab === 'register' && (
                            <div style={styles.passwordRules} aria-label="Exigences du mot de passe">
                                {passwordChecks.map((check) => (
                                    <span key={check.id} style={{ ...styles.passwordRule, ...(check.ok ? styles.passwordRuleOk : null) }}>
                                        {check.ok ? <Check size={11} /> : <X size={11} />} {check.label}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {error && (
                        <div role="alert" style={styles.errorBox}>
                            <div>{error.message}</div>
                            {error.hint && (
                                <div style={styles.errorHint}>
                                    {error.hint}
                                    {tab === 'login' && error.message.includes('incorrect') && (
                                        <> —{' '}
                                            <button
                                                type="button"
                                                style={styles.errorLink}
                                                onClick={() => { setTab('register'); setError(null); setFieldErrors({}); }}
                                            >
                                                Créer un compte
                                            </button>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    <button
                        className="sr-submit"
                        style={{ ...styles.submitBtn, opacity: submitting ? 0.65 : 1 }}
                        type="submit"
                        disabled={submitting}
                    >
                        {submitting
                            ? (tab === 'login' ? 'Connexion…' : 'Inscription…')
                            : (tab === 'login' ? 'Se connecter' : "S'inscrire")}
                    </button>
                </form>

                {/* ── Divider ── */}
                <div style={styles.divider}>
                    <span style={styles.dividerLine} />
                    <span style={styles.dividerText}>ou</span>
                    <span style={styles.dividerLine} />
                </div>

                {/* ── Guest ── */}
                <button className="sr-guest" style={styles.guestBtn} onClick={handleGuest} type="button">
                    Continuer en tant qu'invité
                </button>

                <p style={styles.disclaimer}>
                    Vos données locales sont préservées en mode invité.
                </p>
            </div>
            <AppFooter style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} />
        </div>
    );
}

/* ── Styles — charte graphique ScoutRaider ──────────────────────────── */
const styles: Record<string, React.CSSProperties> = {
    page: {
        position: 'relative',
        minHeight: '100vh',
        background: '#09090B',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px 72px',
        fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    },
    card: {
        width: '100%',
        maxWidth: '400px',
        background: '#1C1C21',
        border: '1px solid #27272A',
        borderRadius: '18px',
        padding: '40px 32px 32px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.85)',
    },
    wordmark: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '12px',
        marginBottom: '36px',
    },
    wordmarkText: {
        display: 'flex',
        alignItems: 'baseline',
        gap: '0',
        lineHeight: 1,
        position: 'relative',
    },
    wordScout: {
        fontSize: '48px',
        fontWeight: 800,
        letterSpacing: '-2px',
        color: '#52525B',
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    },
    wordRaider: {
        fontSize: '48px',
        fontWeight: 800,
        letterSpacing: '-2px',
        color: 'var(--accent-hover)',
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    },
    versionBadge: {
        position: 'absolute',
        left: '100%',
        bottom: '6px',
        marginLeft: '6px',
        fontSize: '11px',
        fontWeight: 500,
        color: 'var(--text-dim)',
        letterSpacing: '0.04em',
        whiteSpace: 'nowrap' as const,
    },
    tagline: {
        margin: 0,
        fontSize: '12px',
        color: 'var(--text-dim)',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        fontWeight: 500,
    },
    tabRow: {
        display: 'flex',
        gap: '3px',
        background: '#121215',
        border: '1px solid #27272A',
        borderRadius: '12px',
        padding: '3px',
        marginBottom: '24px',
    },
    tabBtn: {
        flex: 1,
        padding: '8px 0',
        border: 'none',
        background: 'transparent',
        color: 'var(--text-dim)',
        fontSize: '13px',
        fontWeight: 500,
        borderRadius: '9px',
        cursor: 'pointer',
        transition: 'all 120ms ease',
        fontFamily: 'inherit',
    },
    tabBtnActive: {
        background: '#27272A',
        color: '#FAFAFA',
        fontWeight: 600,
        boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
    },
    form: {
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
    },
    fieldGroup: {
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
    },
    label: {
        fontSize: '12px',
        fontWeight: 600,
        color: '#A1A1AA',
        letterSpacing: '0.03em',
        textTransform: 'uppercase',
    },
    optional: {
        fontWeight: 400,
        color: '#52525B',
        textTransform: 'none',
        letterSpacing: 0,
    },
    input: {
        background: '#121215',
        border: '1px solid #27272A',
        borderRadius: '10px',
        padding: '10px 12px',
        color: '#FAFAFA',
        fontSize: '14px',
        outline: 'none',
        transition: 'border-color 120ms ease, box-shadow 120ms ease',
        width: '100%',
        boxSizing: 'border-box',
        fontFamily: 'inherit',
    },
    errorBox: {
        background: 'rgba(239,68,68,0.08)',
        border: '1px solid rgba(239,68,68,0.25)',
        borderRadius: '10px',
        padding: '10px 12px',
        color: '#FCA5A5',
        fontSize: '13px',
    },
    errorHint: {
        marginTop: '6px',
        paddingTop: '6px',
        borderTop: '1px solid rgba(239,68,68,0.2)',
        fontSize: '12px',
        color: 'rgba(252,165,165,0.8)',
    },
    errorLink: {
        background: 'none',
        border: 'none',
        color: '#6EC97E',
        cursor: 'pointer',
        padding: 0,
        fontSize: '12px',
        textDecoration: 'underline',
    },
    forgotLink: {
        background: 'none',
        border: 'none',
        color: 'var(--accent-hover)',
        cursor: 'pointer',
        padding: 0,
        fontSize: '11.5px',
        fontWeight: 500,
        fontFamily: 'inherit',
        textTransform: 'none',
        letterSpacing: 0,
        transition: 'color 120ms ease',
    },
    backLink: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        background: 'none',
        border: 'none',
        color: '#71717A',
        cursor: 'pointer',
        padding: 0,
        marginBottom: '20px',
        fontSize: '12px',
        fontFamily: 'inherit',
        transition: 'color 120ms ease',
    },
    inputError: {
        borderColor: 'rgba(239,68,68,0.6)',
        background: 'rgba(239,68,68,0.05)',
    },
    fieldError: {
        fontSize: '11px',
        color: '#fca5a5',
        marginTop: '-2px',
        display: 'block',
    },
    fieldStatus: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        fontSize: '11px',
        marginTop: '-2px',
    },
    fieldStatusOk: {
        color: 'var(--semantic-green)',
    },
    fieldStatusBad: {
        color: '#fca5a5',
    },
    passwordRules: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px 10px',
        marginTop: '2px',
    },
    passwordRule: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        fontSize: '10.5px',
        color: '#71717a',
    },
    passwordRuleOk: {
        color: 'var(--semantic-green)',
    },
    submitBtn: {
        background: 'var(--accent-primary)',
        color: 'var(--accent-primary-text)',
        border: 'none',
        borderRadius: '10px',
        padding: '12px',
        fontSize: '14px',
        fontWeight: 700,
        cursor: 'pointer',
        transition: 'background 120ms ease, opacity 120ms ease',
        marginTop: '4px',
        fontFamily: 'inherit',
        letterSpacing: '0.02em',
    },
    divider: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        margin: '22px 0',
    },
    dividerLine: {
        flex: 1,
        height: '1px',
        background: '#27272A',
        display: 'block',
    },
    dividerText: {
        fontSize: '11px',
        color: '#3F3F46',
        fontWeight: 500,
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
    },
    guestBtn: {
        width: '100%',
        background: 'transparent',
        border: '1px solid #27272A',
        borderRadius: '10px',
        padding: '10px',
        color: '#71717A',
        fontSize: '13px',
        cursor: 'pointer',
        transition: 'border-color 120ms ease, color 120ms ease',
        fontFamily: 'inherit',
        fontWeight: 500,
    },
    disclaimer: {
        textAlign: 'center',
        fontSize: '11px',
        color: '#3F3F46',
        marginTop: '16px',
        marginBottom: 0,
    },
    loadingContainer: {
        minHeight: '100vh',
        background: '#09090B',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    spinner: {
        width: '28px',
        height: '28px',
        border: '2px solid #27272A',
        borderTopColor: 'var(--accent-primary)',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
    },
};
