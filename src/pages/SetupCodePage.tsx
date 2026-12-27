import { AccessCard } from '../components/AccessCard';
import { getConfiguredOrigin } from '../lib/apiService';

const SHOW_CODE_COMMAND = import.meta.env.DEV
  ? 'cat Linux-Monitor-API/bin/Debug/net8.0/data/setup-code' // API lancée avec « dotnet run »
  : 'sudo cat /opt/linux-monitor/data/setup-code';

interface SetupCodePageProps {
  /** Panel déjà configuré mais sans mot de passe : on crée le compte sans repasser par l'assistant. */
  createAccount: boolean;
}

/**
 * Tant qu'aucun mot de passe n'existe, l'API bloque tout et exige le code d'installation.
 * Sur un serveur installé, elle affiche sa propre page ; celle-ci sert en développement, avec une
 * origine API personnalisée, ou quand l'onglet était déjà ouvert pendant la mise à jour.
 */
export function SetupCodePage({ createAccount }: SetupCodePageProps) {
  const title = createAccount ? 'Créez votre mot de passe' : "Code d'installation";
  const subtitle = createAccount
    ? 'La connexion au panel est maintenant obligatoire. Vos réglages sont conservés.'
    : "Ce panel n'a pas encore de mot de passe.";

  // Le code ouvre l'assistant avec un cookie, valable uniquement à l'adresse de l'API
  const origin = getConfiguredOrigin();
  if (origin) {
    return (
      <AccessCard title={title} subtitle={subtitle}>
        <p className="mt-6 text-sm text-ink-200">Terminez l&apos;installation directement sur ce serveur :</p>
        <a href={origin} className="btn btn-primary mt-4 w-full justify-center break-all py-2.5 text-sm">
          Ouvrir {origin}
        </a>
      </AccessCard>
    );
  }

  return (
    <AccessCard title={title} subtitle={subtitle}>
      <p className="mt-6 text-sm text-ink-200">
        Lancez cette commande sur le serveur et recopiez le code affiché :
      </p>
      <code className="mt-2 block select-all break-all rounded-lg border border-ink-700 bg-ink-950 px-3 py-2.5 font-mono text-xs text-ink-100">
        {SHOW_CODE_COMMAND}
      </code>

      {/* Formulaire classique : l'API répond par une redirection, ou par sa propre page s'il y a une erreur */}
      <form method="post" action="/api/setup/unlock" className="mt-5 space-y-4">
        <Field label="Code d'installation" name="code" placeholder="XXXX-XXXX-XXXX" autoComplete="off" autoFocus />

        {createAccount && (
          <>
            <Field
              label="Nom d'utilisateur"
              name="username"
              defaultValue="admin"
              minLength={2}
              maxLength={64}
              autoComplete="username"
            />
            <Field
              label="Mot de passe (8 caractères minimum)"
              name="password"
              type="password"
              minLength={8}
              autoComplete="new-password"
            />
            <Field
              label="Confirmez le mot de passe"
              name="passwordConfirm"
              type="password"
              minLength={8}
              autoComplete="new-password"
            />
          </>
        )}

        <button type="submit" className="btn btn-primary w-full justify-center py-2.5 text-sm">
          {createAccount ? 'Créer le mot de passe' : "Ouvrir l'assistant"}
        </button>
      </form>
    </AccessCard>
  );
}

function Field({ label, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-xs font-medium text-ink-300">
      {label}
      <input {...input} required className="input mt-1.5" />
    </label>
  );
}
