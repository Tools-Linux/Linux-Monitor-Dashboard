import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { getServerNote, saveServerNote } from '../lib/apiService';
import { locale, t } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { Button, IconButton, Loading } from './ui';

interface ServerNotePopoverProps {
  onClose?: () => void;
  onHasNoteChange?: (hasNote: boolean) => void;
}

export function ServerNoteCard({ onClose, onHasNoteChange }: ServerNotePopoverProps) {
  const { activeNodeId, activeNode, cpu } = useMonitor();
  const [content, setContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setStatusMsg(null);
    getServerNote(controller.signal)
      .then((res) => {
        const text = res.content ?? '';
        setContent(text);
        setSavedContent(text);
        setUpdatedAt(res.updatedAt ?? '');
        onHasNoteChange?.(text.trim().length > 0);
      })
      .catch(() => {
        setContent('');
        setSavedContent('');
        setUpdatedAt('');
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [activeNodeId, onHasNoteChange]);

  const dirty = content !== savedContent;

  async function handleSave() {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await saveServerNote(content);
      if (res.ok) {
        setSavedContent(content);
        if (res.note?.updatedAt) setUpdatedAt(res.note.updatedAt);
        onHasNoteChange?.(content.trim().length > 0);
        setStatusMsg({ ok: true, text: t('note.saved') });
        window.setTimeout(() => setStatusMsg(null), 2200);
      } else {
        setStatusMsg({ ok: false, text: res.message });
      }
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : t('common.errorWhileSaving'),
      });
    } finally {
      setSaving(false);
    }
  }

  const serverLabel = activeNode?.name || cpu?.host || t('note.localServer');

  return (
    <div>
      <div className="flex items-start justify-between gap-3 border-b border-line-strong py-2.5 pl-4 pr-2">
        <div className="min-w-0 py-0.5">
          <p className="truncate font-semibold">{t('note.notesFor', { serverLabel })}</p>
          <p className="text-xs text-fg-2">
            {updatedAt
              ? t('note.editedOn', { updatedAt: new Date(updatedAt).toLocaleString(locale()) })
              : t('note.noNoteSaved')}
          </p>
        </div>
        {onClose && <IconButton icon={X} label={t('common.close')} small onClick={onClose} />}
      </div>

      {loading ? (
        <Loading />
      ) : (
        <div className="p-3">
          <textarea
            rows={7}
            maxLength={4000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            aria-label={t('note.noteContent')}
            placeholder={t('note.whatToKnowAboutThis')}
            className="input resize-y"
          />
          <div className="mt-3 flex items-center justify-between gap-3 pl-1">
            <span className="min-w-0 text-sm" role="status">
              {statusMsg ? (
                <span className={`flex items-center gap-1.5 ${statusMsg.ok ? 'text-ok-ink' : 'text-crit-ink'}`}>
                  {statusMsg.ok && <Check size={14} className="shrink-0" />}
                  {statusMsg.text}
                </span>
              ) : (
                <span className="text-fg-3">{content.length} / 4000</span>
              )}
            </span>
            <Button variant="primary" small loading={saving} disabled={!dirty} onClick={() => void handleSave()}>
              {t('common.save')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
