import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MailCheck, ShieldCheck, UserRound, KeyRound, AlertCircle, Copy, Plus, Trash2, Sparkles, Clock } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { useApp } from '../AppContext';
import { CloudAuthService } from '../logic/CloudAuthService';
import { getPasswordChecks, isStrongPassword } from '../logic/passwordPolicy';
import { mcpApi, type ApiKeyRecord, type GuestSession } from '../services/mcpService';
import MarketplaceLogoIcon from '../components/marketplace/MarketplaceLogoIcon';
import AccountButton from '../components/layout/AccountButton';
import AppFooter from '../components/layout/AppFooter';

const FONT = 'var(--font-ui)';

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: '36px',
  padding: '0 10px',
  borderRadius: '8px',
  border: '1px solid var(--border-strong)',
  background: 'var(--bg-surface)',
  color: 'var(--text-primary)',
  fontFamily: FONT,
  fontSize: '13px',
  outline: 'none',
};

const labelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '5px',
  fontSize: '11.5px',
  fontWeight: 600,
  color: 'var(--text-secondary)',
};

const cardStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '14px',
  padding: '18px',
  borderRadius: '12px',
  background: 'var(--bg-surface)',
};

const primaryButton: React.CSSProperties = {
  height: '32px',
  padding: '0 14px',
  borderRadius: '8px',
  border: 'none',
  background: 'var(--accent-default)',
  color: 'var(--accent-primary-text)',
  fontFamily: FONT,
  fontSize: '12px',
  fontWeight: 600,
  cursor: 'pointer',
};

const secondaryButton: React.CSSProperties = {
  height: '32px',
  padding: '0 12px',
  borderRadius: '8px',
  border: 'none',
  background: 'var(--bg-hover)',
  color: 'var(--text-primary)',
  fontFamily: FONT,
  fontSize: '12px',
  fontWeight: 600,
  cursor: 'pointer',
};

export default function AccountPage() {
  const { user, isAuthenticated, isLoading, refreshUser } = useAuth();
  const { dispatch } = useApp();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [profilePassword, setProfilePassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState<'profile' | 'password' | 'resend' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [debugVerificationUrl, setDebugVerificationUrl] = useState<string | null>(null);
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [keyName, setKeyName] = useState('Assistant IA');
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [guestSession, setGuestSession] = useState<GuestSession | null>(null);
  const [mcpBusy, setMcpBusy] = useState<'keys' | 'create' | 'guest' | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const loadKeys = async () => {
    try {
      const data = await mcpApi.listKeys();
      setApiKeys(data.keys.filter((key) => !key.is_guest));
    } catch {
      /* section optionnelle : ne bloque pas le profil */
    }
  };

  useEffect(() => {
    if (user) {
      setUsername(user.username);
      setEmail(user.email || '');
      void loadKeys();
    }
  }, [user]);

  if (!isLoading && !isAuthenticated) {
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: 'var(--bg-base)', color: 'var(--text-secondary)', fontFamily: FONT }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
          <span>Connectez-vous pour gérer votre compte.</span>
          <button type="button" style={primaryButton} onClick={() => navigate('/login')}>Se connecter</button>
        </div>
      </div>
    );
  }

  const notify = (message: string, notifType: 'info' | 'success' | 'warning' | 'error' = 'success') => {
    dispatch({ type: 'ADD_NOTIFICATION', message, notifType });
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const nextUsername = username.trim();
    const nextEmail = email.trim();
    if (!nextUsername || !nextEmail) {
      setError('Le nom d’utilisateur et l’adresse email sont requis.');
      return;
    }
    const emailChanged = nextEmail.toLowerCase() !== (user?.email || '').toLowerCase();
    if (emailChanged && !profilePassword) {
      setError('Saisissez votre mot de passe actuel pour changer d’adresse email.');
      return;
    }
    setBusy('profile');
    try {
      await CloudAuthService.updateProfile({
        username: nextUsername,
        email: nextEmail,
        ...(emailChanged ? { current_password: profilePassword } : {}),
      });
      await refreshUser();
      setProfilePassword('');
      notify(emailChanged ? 'Profil modifié. Vérifiez votre nouvelle adresse email.' : 'Profil mis à jour.');
    } catch (err: any) {
      setError(err.message || 'Impossible de modifier le profil.');
    } finally {
      setBusy(null);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setBusy('resend');
    try {
      const res = await CloudAuthService.resendVerification();
      if (res.debug_verification_url) setDebugVerificationUrl(res.debug_verification_url);
      notify(res.sent ? 'Email de vérification envoyé.' : 'Email non envoyé. Vérifiez la configuration SMTP.', res.sent ? 'success' : 'warning');
    } catch (err: any) {
      setError(err.message || 'Impossible d’envoyer l’email.');
    } finally {
      setBusy(null);
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isStrongPassword(newPassword)) {
      setError('Le mot de passe doit contenir 8 caractères, une minuscule, une majuscule et un chiffre.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setBusy('password');
    try {
      await CloudAuthService.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Mot de passe modifié.');
    } catch (err: any) {
      setError(err.message || 'Impossible de modifier le mot de passe.');
    } finally {
      setBusy(null);
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      notify('Copie impossible : sélectionnez le texte manuellement.', 'warning');
    }
  };

  const handleCreateKey = async () => {
    setError(null);
    setMcpBusy('create');
    try {
      const created = await mcpApi.createKey(keyName.trim() || 'Assistant IA', ['read', 'write', 'export', 'ai', 'connectors']);
      setCreatedKey(created.key);
      await loadKeys();
      notify('Clé API créée. Copiez-la maintenant : elle ne sera plus affichée.', 'success');
    } catch (err: any) {
      setError(err.message || 'Impossible d’ajouter la clé.');
    } finally {
      setMcpBusy(null);
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    setError(null);
    setMcpBusy('keys');
    try {
      await mcpApi.revokeKey(keyId);
      setApiKeys((keys) => keys.filter((key) => key.id !== keyId));
      notify('Clé API révoquée.');
    } catch (err: any) {
      setError(err.message || 'Révocation impossible.');
    } finally {
      setMcpBusy(null);
    }
  };

  const handleGuestSession = async () => {
    setError(null);
    setMcpBusy('guest');
    try {
      const session = await mcpApi.createGuestSession('Session IA temporaire', 24);
      setGuestSession(session);
      notify('Session invitée créée pour 24 h.', 'success');
    } catch (err: any) {
      setError(err.message || 'Impossible d’ouvrir la session.');
    } finally {
      setMcpBusy(null);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-base)', color: 'var(--text-default)', fontFamily: FONT, display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          height: '52px',
          background: 'var(--bg-dark)',
          display: 'flex',
          alignItems: 'center',
          position: 'fixed',
          top: 'var(--sr-vv-top, 0px)',
          left: 0,
          right: 0,
          zIndex: 100,
        }}
      >
        <div style={{ width: '100%', maxWidth: '1360px', margin: '0 auto', padding: '0 clamp(16px, 3vw, 28px)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              paddingRight: '10px',
              borderRight: '1px solid var(--border-subtle)',
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="sr-btn-ghost"
              title="Retour aux carnets"
              aria-label="Retour aux carnets"
              style={{ height: '30px', padding: '0 8px', gap: '5px', color: 'var(--text-primary)', flexShrink: 0 }}
            >
              <ArrowLeft size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} aria-hidden="true" />
              <MarketplaceLogoIcon size={20} />
              <span
                className="sr-mkt-header-title"
                style={{ fontSize: '13.5px', fontWeight: 650, lineHeight: 1, color: 'var(--text-primary)', letterSpacing: '-0.02em', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center' }}
              >
                Mon compte
              </span>
            </button>
          </div>
          <AccountButton />
        </div>
      </header>
      <div aria-hidden="true" style={{ height: '52px', flexShrink: 0 }} />

      <main style={{ width: '100%', maxWidth: '960px', margin: '0 auto', padding: 'clamp(28px, 4vw, 44px) clamp(16px, 3vw, 28px) 56px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>Profil et sécurité</h1>
          <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: 'var(--text-dim)' }}>Gérez votre identité, votre email et votre mot de passe.</p>
        </div>

        {error && (
          <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '9px', background: 'var(--semantic-danger-bg)', color: 'var(--semantic-red)', fontSize: '12px' }}>
            <AlertCircle size={15} aria-hidden="true" /> {error}
          </div>
        )}

        <section style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--bg-hover)', color: 'var(--text-primary)', fontSize: '18px', fontWeight: 700 }}>
              {user?.username.charAt(0).toUpperCase()}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>{user?.username}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>{user?.email || 'Aucun email'}</div>
            </div>
            <div style={{ marginLeft: 'auto' }}>
              {user?.email_verified ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 8px', borderRadius: '6px', background: 'var(--semantic-success-bg)', color: 'var(--semantic-green)', fontSize: '10.5px', fontWeight: 700 }}>
                  <MailCheck size={12} /> Email vérifié
                </span>
              ) : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 8px', borderRadius: '6px', background: 'var(--semantic-orange-bg)', color: 'var(--semantic-orange)', fontSize: '10.5px', fontWeight: 700 }}>
                  <AlertCircle size={12} /> Email non vérifié
                </span>
              )}
            </div>
          </div>

          {!user?.email_verified && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', padding: '10px 12px', borderRadius: '9px', background: 'var(--semantic-orange-bg)' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', flex: 1, minWidth: '180px' }}>
                Vérifiez votre adresse email pour sécuriser votre compte et recevoir les alertes de sécurité.
              </span>
              <button type="button" style={secondaryButton} onClick={handleResendVerification} disabled={busy === 'resend'}>
                {busy === 'resend' ? 'Envoi…' : 'Renvoyer l’email'}
              </button>
            </div>
          )}
          {debugVerificationUrl && (
            <a href={debugVerificationUrl} style={{ fontSize: '11.5px', color: 'var(--accent-default)', textDecoration: 'underline' }}>
              Lien de vérification de développement
            </a>
          )}
        </section>

        <form onSubmit={handleProfileSave} style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
            <UserRound size={15} /> Identité
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '12px' }}>
            <label style={labelStyle}>
              Nom d’utilisateur
              <input style={inputStyle} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
            </label>
            <label style={labelStyle}>
              Adresse email
              <input style={inputStyle} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </label>
          </div>
          {email.trim().toLowerCase() !== (user?.email || '').toLowerCase() && (
            <label style={labelStyle}>
              Mot de passe actuel (requis pour changer d’email)
              <input style={inputStyle} type="password" value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)} autoComplete="current-password" />
            </label>
          )}
          <div>
            <button type="submit" style={primaryButton} disabled={busy === 'profile'}>
              {busy === 'profile' ? 'Enregistrement…' : 'Enregistrer le profil'}
            </button>
          </div>
        </form>

        <form onSubmit={handlePasswordSave} style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
            <KeyRound size={15} /> Mot de passe
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px' }}>
            <label style={labelStyle}>
              Mot de passe actuel
              <input style={inputStyle} type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
            </label>
            <label style={labelStyle}>
              Nouveau mot de passe
              <input style={inputStyle} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
            </label>
            <label style={labelStyle}>
              Confirmer
              <input style={inputStyle} type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
            </label>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px' }}>
            {getPasswordChecks(newPassword).map((check) => (
              <span key={check.id} style={{ fontSize: '10.5px', color: check.ok ? 'var(--semantic-green)' : 'var(--text-dim)' }}>
                {check.ok ? '✓' : '✕'} {check.label}
              </span>
            ))}
          </div>
          <div>
            <button type="submit" style={secondaryButton} disabled={busy === 'password'}>
              {busy === 'password' ? 'Modification…' : 'Modifier le mot de passe'}
            </button>
          </div>
        </form>

        <section style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
            <img src="/favicon.svg" alt="" width={18} height={18} style={{ width: '18px', height: '18px', borderRadius: '5px' }} /> ScoutRaider
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '9px', background: 'var(--bg-hover)' }}>
            <code style={{ fontSize: '11.5px', color: 'var(--text-primary)', overflowWrap: 'anywhere', flex: '1 1 260px' }}>
              {mcpApi.endpoint()}
            </code>
            <button type="button" style={secondaryButton} onClick={() => copyText(mcpApi.endpoint(), 'endpoint')}>
              <Copy size={13} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              {copied === 'endpoint' ? 'Copié' : 'Copier l’adresse'}
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'flex-end' }}>
            <label style={{ ...labelStyle, flex: '1 1 220px' }}>
              Nom de la nouvelle clé
              <input style={inputStyle} value={keyName} onChange={(e) => setKeyName(e.target.value)} maxLength={100} />
            </label>
            <button type="button" style={primaryButton} onClick={handleCreateKey} disabled={mcpBusy === 'create'}>
              <Plus size={13} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              {mcpBusy === 'create' ? 'Préparation…' : 'Ajouter une clé API'}
            </button>
            <button type="button" style={secondaryButton} onClick={handleGuestSession} disabled={mcpBusy === 'guest'}>
              <Sparkles size={13} style={{ verticalAlign: '-2px', marginRight: '5px' }} />
              {mcpBusy === 'guest' ? 'Ouverture…' : 'Session temporaire sans clé'}
            </button>
          </div>

          {createdKey && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', borderRadius: '9px', background: 'var(--semantic-success-bg)' }}>
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--semantic-green)' }}>
                Clé créée — copiez-la maintenant, elle ne sera plus jamais affichée.
              </div>
              <code style={{ fontSize: '11.5px', color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>{createdKey}</code>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" style={secondaryButton} onClick={() => copyText(createdKey, 'key')}>
                  {copied === 'key' ? 'Clé copiée' : 'Copier la clé'}
                </button>
                <button type="button" style={secondaryButton} onClick={() => copyText(mcpApi.configSnippet(createdKey), 'config')}>
                  {copied === 'config' ? 'Configuration copiée' : 'Copier la configuration'}
                </button>
                <button type="button" style={secondaryButton} onClick={() => setCreatedKey(null)}>Masquer</button>
              </div>
            </div>
          )}

          {guestSession && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', borderRadius: '9px', background: 'var(--semantic-orange-bg)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 700, color: 'var(--semantic-orange)' }}>
                <Clock size={13} /> Session invitée temporaire — expire le {new Date(guestSession.expires_at).toLocaleString('fr-FR')}
              </div>
              <code style={{ fontSize: '11.5px', color: 'var(--text-primary)', overflowWrap: 'anywhere' }}>{guestSession.access_token}</code>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" style={secondaryButton} onClick={() => copyText(guestSession.access_token, 'guest')}>
                  {copied === 'guest' ? 'Jeton copié' : 'Copier le jeton invité'}
                </button>
                <button type="button" style={secondaryButton} onClick={() => copyText(mcpApi.configSnippet(guestSession.access_token), 'guest-config')}>
                  {copied === 'guest-config' ? 'Configuration copiée' : 'Copier la configuration'}
                </button>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                Les documents invités sont temporaires : exportez-les avant l’expiration.
              </span>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>Clés actives</div>
            {apiKeys.length === 0 ? (
              <span style={{ fontSize: '11.5px', color: 'var(--text-dim)' }}>Aucune clé pour le moment.</span>
            ) : (
              apiKeys.map((key) => (
                <div key={key.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', padding: '9px 10px', borderRadius: '8px', background: 'var(--bg-hover)' }}>
                  <KeyRound size={13} style={{ color: 'var(--text-dim)' }} />
                  <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                    <div style={{ fontSize: '12px', fontWeight: 650, color: 'var(--text-primary)' }}>{key.name}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-dim)', overflowWrap: 'anywhere' }}>
                      {key.prefix}… · {key.scopes.join(', ')}
                      {key.expires_at ? ` · expire le ${new Date(key.expires_at).toLocaleDateString('fr-FR')}` : ' · sans expiration'}
                    </div>
                  </div>
                  <button type="button" style={secondaryButton} onClick={() => handleRevokeKey(key.id)} disabled={mcpBusy === 'keys'}>
                    <Trash2 size={12} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                    Révoquer
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        <section style={{ ...cardStyle, display: 'flex', flexDirection: 'row', alignItems: 'flex-start', gap: '10px' }}>
          <ShieldCheck size={17} color="var(--accent-default)" style={{ flexShrink: 0, marginTop: '1px' }} />
          <div>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)' }}>Sécurité du compte</div>
            <p style={{ margin: '3px 0 0', fontSize: '12px', lineHeight: 1.55, color: 'var(--text-dim)' }}>
              Utilisez un mot de passe unique d’au moins 8 caractères. Les changements d’email et de mot de passe déclenchent une notification de sécurité.
            </p>
          </div>
        </section>
      </main>

      <AppFooter />
    </div>
  );
}
