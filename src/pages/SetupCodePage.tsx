import type { InputHTMLAttributes } from 'react';
import { AccessCard } from '../components/AccessCard';
import { Button, Field } from '../components/ui';
import { getConfiguredOrigin } from '../lib/apiService';
import { t } from '../lib/i18n';

const SHOW_CODE_COMMAND = import.meta.env.DEV
  ? 'cat Linux-Monitor-API/bin/Debug/net11.0/data/setup-code' // API lancée avec « dotnet run »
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
  const title = createAccount ? t('setupCode.createYourPassword') : t('setupCode.setupCode');
  const subtitle = createAccount ? t('setupCode.loggingInToThePanel') : t('setupCode.thisPanelDoesNotHave');

  // Le code ouvre l'assistant avec un cookie, valable uniquement à l'adresse de l'API
  const origin = getConfiguredOrigin();
  if (origin) {
    return (
      <AccessCard title={title} subtitle={subtitle}>
        <p>{t('setupCode.finishTheSetupDirectlyOn')}</p>
        <a href={origin} className="btn btn-primary mt-4 h-auto min-h-10 w-full whitespace-normal break-all py-2">
          {t('setupCode.open', { origin })}
        </a>
      </AccessCard>
    );
  }

  return (
    <AccessCard title={title} subtitle={subtitle}>
      <p>{t('setupCode.runThisCommandOnThe')}</p>
      <code className="log mt-2.5 block select-all break-all px-3.5 py-3 text-fg">{SHOW_CODE_COMMAND}</code>

      {/* Formulaire classique : l'API répond par une redirection, ou par sa propre page s'il y a une erreur */}
      <form method="post" action="/api/setup/unlock" className="mt-6 space-y-5">
        <TextField
          label={t('setupCode.setupCode')}
          name="code"
          placeholder="XXXX-XXXX-XXXX"
          autoComplete="off"
          autoFocus
          className="input font-mono"
        />

        {createAccount && (
          <>
            <TextField
              label={t('common.username')}
              name="username"
              defaultValue="admin"
              minLength={2}
              maxLength={64}
              autoComplete="username"
            />
            <TextField
              label={t('common.password')}
              hint={t('common.atLeast8Characters')}
              name="password"
              type="password"
              minLength={8}
              autoComplete="new-password"
            />
            <TextField
              label={t('setupCode.confirmThePassword')}
              name="passwordConfirm"
              type="password"
              minLength={8}
              autoComplete="new-password"
            />
          </>
        )}

        <Button type="submit" variant="primary" className="h-10 w-full">
          {createAccount ? t('setupCode.createThePassword') : t('setupCode.openTheAssistant')}
        </Button>
      </form>
    </AccessCard>
  );
}

function TextField({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} hint={hint}>
      <input required className="input" {...input} />
    </Field>
  );
}
