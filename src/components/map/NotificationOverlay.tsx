import React, { useEffect, useState } from 'react';
import { AlertTriangle, AlertOctagon, Info, CheckCircle2 } from 'lucide-react';
import { useUI } from '../../hooks';

export default function NotificationOverlay() {
  const { notifications, dispatch } = useUI();
  const [currentTime, setCurrentTime] = useState(Date.now());
  const lastProcessedId = React.useRef<string | null>(null);

  // Timer to Auto-clear notifications visually
  useEffect(() => {
      const interval = setInterval(() => setCurrentTime(Date.now()), 1000);
      return () => clearInterval(interval);
  }, []);

  useEffect(() => {
      if (notifications.length === 0) return;
      const latest = notifications[notifications.length - 1];
      if (latest.id !== lastProcessedId.current) {
          lastProcessedId.current = latest.id;
          if (document.visibilityState === 'hidden' && Notification.permission === 'granted') {
              new Notification('ScoutRaider', { body: latest.message });
          } else if (document.visibilityState === 'hidden' && Notification.permission !== 'denied') {
              Notification.requestPermission().then(permission => {
                  if (permission === 'granted') {
                      new Notification('ScoutRaider', { body: latest.message });
                  }
              });
          }
      }
  }, [notifications]);

  const activeNotifs = notifications.filter(n => n.expiresAt > currentTime);

  return (
    <div style={{
      position: 'absolute',
      top: '56px', // below menubar
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 10000000,
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
      alignItems: 'center',
      pointerEvents: 'none',
      maxWidth: 'calc(100vw - 32px)',
      width: 'max-content'
    }}>
      {activeNotifs.map(notif => {
        const isError = notif.type === 'error';
        const isWarn = notif.type === 'warning';
        const isSuccess = notif.type === 'success';
        const isInfo = notif.type === 'info';

        return (
          <div key={notif.id} className={isError || isWarn ? "panel-glass" : "notification-pill"} style={{
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            maxWidth: 'calc(100vw - 32px)',
            width: 'clamp(260px, 90vw, 360px)',
            pointerEvents: 'all',
            background: isError ? 'rgba(50, 15, 15, 0.92)' : isWarn ? 'rgba(30, 20, 10, 0.92)' : 'var(--glass-bg)',
            borderColor: isError ? 'var(--semantic-red)' : isWarn ? 'var(--semantic-orange-bg)' : isSuccess ? 'var(--semantic-green)' : 'rgba(110, 201, 126, 0.08)',
            backdropFilter: 'blur(16px)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
            color: '#fff',
            animation: 'slideDown 0.3s ease-out'
          }}>
            <div style={{ 
                padding: '6px', 
                borderRadius: '10px', 
                background: isError ? 'rgba(239, 68, 68, 0.2)' : isWarn ? 'var(--semantic-orange-bg)' : 'transparent', 
                flexShrink: 0 
            }}>
              {isError ? <AlertOctagon size={16} color="var(--semantic-red)" /> : 
               isWarn ? <AlertTriangle size={16} color="var(--semantic-orange)" strokeWidth={2.5} /> : 
               isSuccess ? <CheckCircle2 size={16} color="var(--semantic-green)" /> :
               <Info size={16} color="var(--semantic-green)" />}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: '13px', color: '#fff', marginBottom: '2px' }}>
                {isError ? "Erreur" : isWarn ? "Vigilance" : isSuccess ? "Succès" : "Information"}
              </div>
              <div style={{ fontSize: '11.5px', lineHeight: '1.4', color: 'var(--text-default)', opacity: 0.9 }}>
                {notif.message}
              </div>
              {notif.actionLabel && notif.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    notif.onAction?.();
                    dispatch({ type: 'REMOVE_NOTIFICATION', id: notif.id });
                  }}
                  className="sr-btn-ghost"
                  style={{
                    marginTop: '8px',
                    height: '24px',
                    padding: '0 8px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--text-bright)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: '6px',
                    background: 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  {notif.actionLabel}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  );
}
