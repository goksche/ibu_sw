import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { authService } from '../services/authService';
import { resolveFeedbackAppId } from '../config/feedbackApp';
import FeedbackForm from '../components/FeedbackForm';
import { Button } from '../components/ui';
import { useIsKickoffLayout } from '../hooks/useLayoutPreset';
import { KickoffPageHeader, StateBanner } from '../components/kickoff';

export default function FeedbackPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, loading } = useAuth();
  const isKickoff = useIsKickoffLayout();
  const [appId, setAppId] = useState<number | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const pageUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${location.pathname}${location.search}` : '';

  useEffect(() => {
    if (loading) return;
    if (!authService.isAuthenticated()) {
      navigate('/login');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const id = await resolveFeedbackAppId();
        if (!cancelled) setAppId(id);
      } catch {
        if (!cancelled) {
          setResolveError(t('feedback.appResolveError'));
          setAppId(1);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, navigate, t]);

  if (loading || !isAuthenticated || appId === null) {
    return (
      <div className="p-8">
        <StateBanner kind="loading">{t('common.loading')}</StateBanner>
      </div>
    );
  }

  if (sent) {
    return (
      <div className="mx-auto max-w-2xl">
        <StateBanner
          kind="success"
          action={
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="primary"
                className={isKickoff ? 'kickoff-btn-skew kickoff-btn-sm min-h-[38px] h-[38px]' : undefined}
                onClick={() => setSent(false)}
              >
                {t('feedback.sendAnother')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className={isKickoff ? 'kickoff-btn-skew kickoff-btn-sm min-h-[38px] h-[38px]' : undefined}
                onClick={() => navigate('/dashboard')}
              >
                {t('common.back')}
              </Button>
            </div>
          }
        >
          {t('feedback.success')}
        </StateBanner>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      {isKickoff && (
        <KickoffPageHeader title="Feedback" subtitle="Fehler und Verbesserungsvorschläge" />
      )}
      {resolveError && (
        <StateBanner kind="error" className="mb-4">
          {resolveError}
        </StateBanner>
      )}
      <FeedbackForm appId={appId} pageUrl={pageUrl} onSubmitted={() => setSent(true)} />
    </div>
  );
}
