import { LANGUAGES, setLanguage, t, useLanguage } from '../lib/i18n';
import { Select } from './ui';

interface LanguageSelectProps {
  /** Par défaut, le choix change la langue du panel. */
  value?: string;
  onChange?: (language: string) => void;
  label?: string;
  className?: string;
}

export function LanguageSelect({ value, onChange = setLanguage, label, className }: LanguageSelectProps) {
  const current = useLanguage();

  return (
    <Select
      className={className}
      value={value ?? current}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label ?? t('common.language')}
    >
      {LANGUAGES.map((language) => (
        <option key={language.id} value={language.id}>
          {language.name}
        </option>
      ))}
    </Select>
  );
}
