import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MailCheck, ShieldCheck, UserRound, KeyRound, AlertCircle } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { useApp } from '../AppContext';
import { CloudAuthService } from '../logic/CloudAuthService';
import { getPasswordChecks, isStrongPassword } from '../logic/passwordPolicy';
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

  useEffect(() => {
    if (user) {
      setUsername(user.username);
      setEmail(user.email || '');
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

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-base)', color: 'var(--text-default)', fontFamily: FONT, display: 'flex', flexDirection: 'column' }}>
      <header style={{ height: '52px', flexShrink: 0, background: 'var(--bg-dark)', display: 'flex', alignItems: 'center' }}>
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
              title="Retour aux projets"
              aria-label="Retour aux projets"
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
