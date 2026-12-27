import { useState } from 'react';
import { Lock } from 'lucide-react';
import { AccessCard } from '../components/AccessCard';
import { Button, Field, Notice, PasswordInput } from '../components/ui';
import { login } from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';

export function LoginPage() {
  const { refreshAuth } = useMonitor();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await login(username, password);
      if (res.ok) {
        await refreshAuth();
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion au serveur.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AccessCard title="Linux-Monitor" subtitle="Connectez-vous pour superviser ce serveur.">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <Field label="Nom d'utilisateur">
          <input
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="admin"
            className="input"
          />
        </Field>
        <Field label="Mot de passe">
          <PasswordInput
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            visible={showPassword}
            onVisibleChange={setShowPassword}
          />
        </Field>
        {error && <Notice tone="crit">{error}</Notice>}
        <Button type="submit" variant="primary" icon={Lock} loading={submitting} className="h-10 w-full">
          Se connecter
        </Button>
      </form>
    </AccessCard>
  );
}
