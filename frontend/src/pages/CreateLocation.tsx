import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { locationService } from '../services/locationService';
import { ArrowLeft } from 'phosphor-react';
import { useIsKickoffLayout } from '../hooks/useLayoutPreset';
import { KickoffPageHeader, StateBanner } from '../components/kickoff';
import { cn } from '@/lib/utils';

export default function CreateLocation() {
  const navigate = useNavigate();
  const isKickoff = useIsKickoffLayout();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Bitte Namen angeben.');
      return;
    }
    setLoading(true);
    try {
      const loc = await locationService.create({ name: name.trim() });
      navigate(`/locations/${loc.id}`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Spielort konnte nicht erstellt werden.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={cn('bg-background min-h-screen text-foreground', isKickoff ? 'p-0' : 'p-8')}>
      {isKickoff ? (
        <KickoffPageHeader
          title="Neuer Spielort"
          actions={
            <Button
              variant="secondary"
              className="kickoff-btn-skew kickoff-btn-sm min-h-[38px] h-[38px]"
              onClick={() => navigate('/locations')}
            >
              <ArrowLeft size={18} className="mr-1" />
              Zurück
            </Button>
          }
        />
      ) : (
        <div className="mb-6">
          <Button variant="secondary" onClick={() => navigate('/locations')}>
            <ArrowLeft size={18} className="mr-2 align-middle" />
            Zurück
          </Button>
        </div>
      )}
      <Card className="max-w-[400px]">
        <CardContent className="p-6">
          {!isKickoff && <h2 className="mt-0 text-foreground">Neuer Spielort</h2>}
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block mb-2 text-muted-foreground">Name</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z.B. Halle A"
                required
                className="w-full"
              />
            </div>
            {error && (
              <StateBanner kind="error" className="mb-4">
                {error}
              </StateBanner>
            )}
            <Button
              type="submit"
              disabled={loading}
              className={cn(isKickoff && 'kickoff-btn-skew')}
            >
              {loading ? 'Wird erstellt...' : 'Erstellen'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
