import { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { AccessCard } from '../components/AccessCard';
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
    <AccessCard title="Linux-Monitor" subtitle="Connectez-vous pour accéder à la supervision du serveur">
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-300">
            Nom d&apos;utilisateur
          </label>
          <input
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="admin"
            className="input"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-300">
            Mot de passe
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-200"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-err-500/30 bg-err-500/10 px-3 py-2 text-xs text-err-300">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="btn btn-primary w-full justify-center py-2.5 text-sm disabled:opacity-50"
        >
          {submitting ? <Loader2 size={16} className="animate-spin" /> : <Lock size={15} />}
          Se connecter
        </button>
      </form>
    </AccessCard>
  );
}
