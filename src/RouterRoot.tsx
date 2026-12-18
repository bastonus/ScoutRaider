/**
 * RouterRoot.tsx — Gestionnaire de routes SPA ScoutRaider.
 * Utilise HashRouter pour compatibilité Electron (file://) + Web.
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useVisualViewport } from './hooks';
import LoginPage from './pages/LoginPage';
import ProjectsHomePage, { TEMPLATE_CARDS } from './pages/ProjectsHomePage';
import PublicLandingPage from './pages/PublicLandingPage';
import EditorPage from './pages/EditorPage';
import AccessRequestPage from './pages/AccessRequestPage';
import MarketplacePage from './pages/MarketplacePage';
import AccountPage from './pages/AccountPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import ResetPasswordPage from './pages/ResetPasswordPage';

export default function RouterRoot() {
    const { isAuthenticated, isLoading } = useAuth();
    useVisualViewport();

    // Show nothing while auth state is resolving
    if (isLoading) {
        return (
            <div
                role="status"
                aria-label="Chargement de la session"
                style={{
                    minHeight: '100dvh',
                    background: 'var(--bg-base)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <div style={{
                    width: '36px',
                    height: '36px',
                    border: '3px solid rgba(171, 241, 186, 0.2)',
                    borderTopColor: 'var(--accent-primary)',
                    borderRadius: '50%',
                    animation: 'spin 0.8s linear infinite',
                }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    return (
        <Routes>
            {/* Root: vitrine publique accessible connecté ou non */}
            <Route path="/" element={<PublicLandingPage templates={TEMPLATE_CARDS} />} />

            {/* Login / Register page */}
            <Route path="/login" element={<LoginPage />} />

            {/* Projects home — accessible to both authenticated and guests */}
            <Route path="/projects" element={<ProjectsHomePage />} />
            <Route path="/projets" element={<ProjectsHomePage />} />

            {/* Marketplace — standalone community modules page */}
            <Route path="/marketplace" element={<MarketplacePage />} />

            {/* Compte & vérification email */}
            <Route path="/account" element={<AccountPage />} />
            <Route path="/compte" element={<AccountPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/verifier-email" element={<VerifyEmailPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} />

            {/* Document editor — unique URL per document */}
            <Route path="/d/:identifier" element={<EditorPage />} />

            {/* Accès refusé — demande d'autorisation au propriétaire */}
            <Route path="/access/:projectId" element={<AccessRequestPage />} />
            <Route path="/acces/:projectId" element={<AccessRequestPage />} />

            {/* Fallback: redirect unknown routes */}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
