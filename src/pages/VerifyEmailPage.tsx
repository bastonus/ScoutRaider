import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { CloudAuthService } from '../logic/CloudAuthService';
import { useAuth } from '../AuthContext';
import MarketplaceLogoIcon from '../components/marketplace/MarketplaceLogoIcon';
import AppFooter from '../components/layout/AppFooter';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, refreshUser } = useAuth();
  const token = params.get('token') || '';
  const statusParam = params.get('status') || '';
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Vérification de votre adresse email…');

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (statusParam === 'success') {
        setState('success');
        setMessage('Votre adresse email est vérifiée.');
        if (isAuthenticated) await refreshUser();
        return;
      }
      if (statusParam === 'invalid') {
        if (isAuthenticated) {
          const me = await refreshUser();
          if (me?.email_verified) {
            setState('success');
            setMessage('Votre adresse email est vérifiée.');
            return;
          }
        }
        setState('error');
        setMessage('Lien de vérification invalide ou expiré. Demandez un nouvel email depuis votre compte.');
        return;
      }
      if (!token) {
        setState('error');
        setMessage('Lien de vérification incomplet.');
        return;
      }
      try {
        const res = await CloudAuthService.verifyEmail(token);
        if (!active) return;
        setState('success');
        setMessage(res.message || 'Adresse email vérifiée.');
        if (isAuthenticated) await refreshUser();
      } catch (err: any) {
        if (!active) return;
        if (isAuthenticated) {
          const me = await refreshUser();
          if (me?.email_verified) {
            setState('success');
            setMessage('Votre adresse email est vérifiée.');
            return;
          }
        }
        setState('error');
        setMessage(err.message || 'Lien de vérification invalide ou expiré.');
      }
    };
    void run();
    return () => { active = false; };
  }, [token, statusParam, isAuthenticated, refreshUser]);

  useEffect(() => {
    if (state !== 'success') return;
    const timer = window.setTimeout(() => navigate('/projects', { replace: true }), 1200);
    return () => window.clearTimeout(timer);
  }, [state, navigate]);

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-base)', color: 'var(--text-default)', fontFamily: 'var(--font-ui)', display: 'flex', flexDirection: 'column' }}>
      <main style={{ flex: 1, display: 'grid', placeItems: 'center', padding: '24px 16px 64px' }}>
        <div style={{ width: '100%', maxWidth: '460px', padding: '32px', borderRadius: '16px', background: 'var(--bg-elevated)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', textAlign: 'center' }}>
          <MarketplaceLogoIcon size={44} />
          {state === 'loading' && <Loader2 size={26} className="spin" color="var(--accent-default)" />}
          {state === 'success' && <CheckCircle2 size={30} color="var(--semantic-green)" />}
          {state === 'error' && <AlertCircle size={30} color="var(--semantic-red)" />}
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            {state === 'success' ? 'Email vérifié' : state === 'error' ? 'Vérification impossible' : 'Vérification…'}
          </h1>
          <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.55, color: 'var(--text-secondary)' }}>{message}</p>
          <button
            type="button"
            onClick={() => navigate(state === 'success' ? '/projects' : (isAuthenticated ? '/account' : '/login'))}
            style={{ marginTop: '4px', height: '32px', padding: '0 14px', borderRadius: '8px', border: 'none', background: 'var(--accent-default)', color: 'var(--accent-primary-text)', fontWeight: 600, fontSize: '12px', cursor: 'pointer' }}
          >
            {state === 'success' ? 'Aller aux projets' : (isAuthenticated ? 'Mon compte' : 'Se connecter')}
          </button>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
