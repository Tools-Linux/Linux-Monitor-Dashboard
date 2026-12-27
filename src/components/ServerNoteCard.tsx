import { useEffect, useState } from 'react';
import { Check, Loader2, Save, StickyNote } from 'lucide-react';
import { getServerNote, saveServerNote } from '../lib/apiService';
import { useMonitor } from '../lib/MonitorContext';

export function ServerNoteCard() {
  const { activeNodeId, activeNode, cpu } = useMonitor();
  const [content, setContent] = useState('');
  const [savedContent, setSavedContent] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setStatusMsg(null);
    getServerNote(controller.signal)
      .then((res) => {
        setContent(res.content ?? '');
        setSavedContent(res.content ?? '');
        setUpdatedAt(res.updatedAt ?? '');
      })
      .catch(() => {
        setContent('');
        setSavedContent('');
        setUpdatedAt('');
      });
    return () => controller.abort();
  }, [activeNodeId]);

  const dirty = content !== savedContent;

  async function handleSave() {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await saveServerNote(content);
      if (res.ok) {
        setSavedContent(content);
        if (res.note?.updatedAt) setUpdatedAt(res.note.updatedAt);
        setStatusMsg({ ok: true, text: 'Note enregistrée.' });
        window.setTimeout(() => setStatusMsg(null), 2500);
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

  const serverLabel = activeNode?.name || cpu?.host || 'ce serveur';

  return (
    <section className="card card-pad space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StickyNote size={16} className="text-brand-300" />
          <h2 className="text-sm font-semibold text-white">Bloc-notes — {serverLabel}</h2>
          {updatedAt && (
            <span className="font-mono text-[10px] text-ink-500">
              Modifié le {new Date(updatedAt).toLocaleString('fr-FR')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {statusMsg && (
            <span
              className={`flex items-center gap-1 text-[11px] ${
                statusMsg.ok ? 'text-brand-300' : 'text-err-300'
              }`}
            >
              {statusMsg.ok && <Check size={12} />}
              {statusMsg.text}
            </span>
          )}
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
      </div>

      <textarea
        rows={3}
        maxLength={4000}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Notes privées pour ce serveur (ex : Héberge Nextcloud + DB prod — ne pas redémarrer avant 23h, maintenance le dimanche…)"
        className="input w-full resize-y text-xs leading-relaxed"
      />
    </section>
  );
}
