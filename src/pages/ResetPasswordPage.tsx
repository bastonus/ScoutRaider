/**
 * ResetPasswordPage.tsx — Choix d'un nouveau mot de passe depuis un lien email.
 * Route: /reset-password?token=...
 */

import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, X, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { CloudAuthService } from '../logic/CloudAuthService';
import { getPasswordChecks, isStrongPassword } from '../logic/passwordPolicy';
import FleurDeLysLogo from '../components/layout/FleurDeLysLogo';
import AppFooter from '../components/layout/AppFooter';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const checks = getPasswordChecks(password);
  const strong = isStrongPassword(password);
  const mismatch = confirmation.length > 0 && confirmation !== password;
  const canSubmit = !!token && strong && password === confirmation && !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!strong) {
      setError('Le mot de passe ne respecte pas les critères de sécurité.');
      return;
    }
    if (password !== confirmation) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setSubmitting(true);
    try {
      await CloudAuthService.resetPassword(token, password);
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'Impossible de réinitialiser le mot de passe.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.page}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .sr-input:focus { border-color: var(--accent-primary) !important; box-shadow: 0 0 0 2px rgba(171,241,186,0.18) !important; }
        .sr-submit:hover:not(:disabled) { background: var(--accent-primary-hover) !important; }
        .sr-guest:hover { border-color: #3F3F46 !important; color: #FAFAFA !important; }
      `}</style>

      <div style={styles.card}>
        <div style={styles.wordmark}>
          <FleurDeLysLogo size={48} color="var(--accent-primary)" />
          <div style={styles.wordmarkText}>
            <span style={styles.wordScout}>Scout</span>
            <span style={styles.wordRaider}>Raider</span>
          </div>
        </div>

        {!token ? (
          <div style={styles.centered}>
            <AlertCircle size={30} color="#fca5a5" />
            <h1 style={styles.title}>Lien incomplet</h1>
            <p style={styles.muted}>
              Ce lien de réinitialisation ne contient pas de jeton valide.
              Demandez un nouveau lien depuis la page de connexion.
            </p>
            <button type="button" className="sr-submit" style={styles.submitBtn} onClick={() => navigate('/login?forgot=1', { replace: true })}>
              Demander un nouveau lien
            </button>
          </div>
        ) : done ? (
          <div style={styles.centered}>
            <div style={styles.iconOk}><CheckCircle2 size={28} /></div>
            <h1 style={styles.title}>Mot de passe réinitialisé</h1>
            <p style={styles.muted}>
              Votre mot de passe a été modifié avec succès. Un email de confirmation
              vient de vous être envoyé.
            </p>
            <button type="button" className="sr-submit" style={styles.submitBtn} onClick={() => navigate('/login', { replace: true })}>
              Se connecter
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={styles.form} noValidate>
            <div>
              <h1 style={styles.title}>Nouveau mot de passe</h1>
              <p style={styles.muted}>
                Choisissez un mot de passe solide. Il remplacera immédiatement votre ancien mot de passe.
              </p>
            </div>

            <div style={styles.fieldGroup}>
              <label htmlFor="reset-password" style={styles.label}>Nouveau mot de passe</label>
              <input
                id="reset-password"
                name="new-password"
                className="sr-input"
                style={styles.input}
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
                autoFocus
              />
              <div style={styles.passwordRules} aria-label="Exigences du mot de passe">
                {checks.map(check => (
                  <span key={check.id} style={{ ...styles.passwordRule, ...(check.ok ? styles.passwordRuleOk : null) }}>
                    {check.ok ? <Check size={11} /> : <X size={11} />} {check.label}
                  </span>
                ))}
              </div>
            </div>

            <div style={styles.fieldGroup}>
              <label htmlFor="reset-confirmation" style={styles.label}>Confirmer le mot de passe</label>
              <input
                id="reset-confirmation"
                name="confirm-password"
                className="sr-input"
                style={{ ...styles.input, ...(mismatch ? styles.inputError : {}) }}
                type="password"
                value={confirmation}
                onChange={e => setConfirmation(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
                aria-invalid={mismatch}
              />
              {mismatch && <span style={styles.fieldError}>Les deux mots de passe ne correspondent pas.</span>}
            </div>

            {error && <div role="alert" style={styles.errorBox}>{error}</div>}

            <button
              className="sr-submit"
              style={{ ...styles.submitBtn, opacity: canSubmit ? 1 : 0.55 }}
              type="submit"
              disabled={!canSubmit}
            >
              {submitting ? <span style={styles.btnRow}><Loader2 size={14} className="spin" /> Enregistrement…</span> : 'Enregistrer le nouveau mot de passe'}
            </button>
          </form>
        )}
      </div>
      <AppFooter style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} />
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    position: 'relative',
    minHeight: '100vh',
    background: '#09090B',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px 16px 72px',
    fontFamily: "'Goudy Bookletter 1911', Georgia, 'Times New Roman', serif",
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
    marginBottom: '30px',
  },
  wordmarkText: {
    display: 'flex',
    alignItems: 'baseline',
    lineHeight: 1,
  },
  wordScout: {
    fontSize: '40px',
    fontWeight: 800,
    letterSpacing: '-2px',
    color: '#52525B',
  },
  wordRaider: {
    fontSize: '40px',
    fontWeight: 800,
    letterSpacing: '-2px',
    color: 'var(--accent-hover)',
  },
  centered: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    gap: '14px',
    padding: '4px 0',
  },
  title: {
    margin: 0,
    fontSize: '20px',
    fontWeight: 700,
    color: '#FAFAFA',
  },
  muted: {
    margin: 0,
    fontSize: '13px',
    lineHeight: 1.6,
    color: '#A1A1AA',
    maxWidth: '320px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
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
  inputError: {
    borderColor: 'rgba(239,68,68,0.6)',
    background: 'rgba(239,68,68,0.05)',
  },
  fieldError: {
    fontSize: '11px',
    color: '#fca5a5',
    marginTop: '-2px',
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
  errorBox: {
    background: 'rgba(239,68,68,0.08)',
    border: '1px solid rgba(239,68,68,0.25)',
    borderRadius: '10px',
    padding: '10px 12px',
    color: '#FCA5A5',
    fontSize: '13px',
  },
  submitBtn: {
    width: '100%',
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
  btnRow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
  },
  iconOk: {
    width: '52px',
    height: '52px',
    borderRadius: '50%',
    display: 'grid',
    placeItems: 'center',
    background: 'var(--semantic-success-bg)',
    color: 'var(--semantic-green)',
  },
};
