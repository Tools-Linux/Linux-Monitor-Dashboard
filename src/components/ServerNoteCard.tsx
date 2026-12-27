import { useEffect, useState } from 'react';
import { Check, Loader2, Save, StickyNote, X } from 'lucide-react';
import { getServerNote, saveServerNote } from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';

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
        setStatusMsg({ ok: true, text: 'Enregistré' });
        window.setTimeout(() => setStatusMsg(null), 2200);
      } else {
        setStatusMsg({ ok: false, text: res.message });
      }
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.',
      });
    } finally {
      setSaving(false);
    }
  }

  const serverLabel = activeNode?.name || cpu?.host || 'Serveur local';

  return (
    <div className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <StickyNote size={15} className="shrink-0 text-brand-300" />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">Bloc-notes — {serverLabel}</p>
            {updatedAt && (
              <p className="font-mono text-[10px] text-ink-500">
                {new Date(updatedAt).toLocaleString('fr-FR')}
              </p>
            )}
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ink-400 hover:bg-ink-800 hover:text-white"
            title="Fermer"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-6 text-xs text-ink-400">
          <Loader2 size={14} className="animate-spin text-brand-300" />
          Chargement…
        </div>
      ) : (
        <>
          <textarea
            rows={5}
            maxLength={4000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Notes privées pour ce serveur (ex : Héberge Nextcloud + DB prod — maintenance le dimanche…)"
            className="input w-full resize-y text-xs leading-relaxed"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              {statusMsg ? (
                <span
                  className={`flex items-center gap-1 text-[11px] ${
                    statusMsg.ok ? 'text-brand-300' : 'text-err-300'
                  }`}
                >
                  {statusMsg.ok && <Check size={12} />}
                  <span className="truncate">{statusMsg.text}</span>
                </span>
              ) : (
                <span className="font-mono text-[10px] text-ink-500">{content.length}/4000</span>
              )}
            </div>

            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void handleSave()}
              className="btn btn-primary py-1.5 text-xs disabled:opacity-40"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Enregistrer
            </button>
          </div>
        </>
      )}
    </div>
  );
}
