import { useCallback, useEffect, useState } from 'react';
import { BellRing, Check, Send, Trash2, X } from 'lucide-react';
import {
  addOpsLogEntry,
  deleteOpsLogEntry,
  getOpsLogEntries,
  type OpsLogCategory,
  type OpsLogEntry,
  type PanelRole,
} from '../lib/apiService';
import { locale, t, type MessageKey } from '../lib/i18n';
import { useMonitor } from '../lib/MonitorContext';
import { Button, IconButton, Loading, Tag } from './ui';

interface ServerNotePopoverProps {
  onClose?: () => void;
  onHasNoteChange?: (hasNote: boolean) => void;
}

const CATEGORY_META: Record<OpsLogCategory, { label: MessageKey; tone: 'neutral' | 'warn' | 'crit' | 'ok' }> = {
  note: { label: 'note.categoryNote', tone: 'neutral' },
  maintenance: { label: 'common.maintenance', tone: 'warn' },
  incident: { label: 'note.categoryIncident', tone: 'crit' },
  deployment: { label: 'note.categoryDeployment', tone: 'ok' },
};

const ROLE_LABEL: Record<PanelRole, MessageKey> = {
  admin: 'note.roleAdmin',
  operator: 'note.roleOperator',
  viewer: 'note.roleViewer',
};

function fmtEntryTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(locale(), {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ServerNoteCard({ onClose, onHasNoteChange }: ServerNotePopoverProps) {
  const { activeNodeId, activeNode, cpu, auth } = useMonitor();
  const [entries, setEntries] = useState<OpsLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<OpsLogCategory>('note');
  const [notifyDiscord, setNotifyDiscord] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const canWrite = auth.role === 'admin' || auth.role === 'operator';

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const res = await getOpsLogEntries(40, signal);
        const list = res.entries ?? [];
        setEntries(list);
        onHasNoteChange?.(list.length > 0 || Boolean(res.pinned?.content?.trim()));
      } catch {
        setEntries([]);
      } finally {
        setLoading(false);
      }
    },
    [onHasNoteChange]
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setStatusMsg(null);
    void load(controller.signal);
    return () => controller.abort();
  }, [activeNodeId, load]);

  async function handlePublish() {
    const clean = message.trim();
    if (!clean) return;
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await addOpsLogEntry({ message: clean, category, notifyDiscord });
      if (res.ok && res.entry) {
        setEntries((prev) => [res.entry!, ...prev]);
        setMessage('');
        onHasNoteChange?.(true);
        setStatusMsg({ ok: true, text: res.message });
        window.setTimeout(() => setStatusMsg(null), 2600);
      } else {
        setStatusMsg({ ok: false, text: res.message });
      }
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : t('common.errorWhileSaving'),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const res = await deleteOpsLogEntry(id);
    if (res.ok) {
      setEntries((prev) => {
        const next = prev.filter((e) => e.id !== id);
        onHasNoteChange?.(next.length > 0);
        return next;
      });
    } else {
      setStatusMsg({ ok: false, text: res.message });
    }
  }

  const serverLabel = activeNode?.name || cpu?.host || t('note.localServer');

  return (
    <div>
      <div className="flex items-start justify-between gap-3 border-b border-line-strong py-2.5 pl-4 pr-2">
        <div className="min-w-0 py-0.5">
          <p className="truncate font-semibold">{t('note.opsLogFor', { serverLabel })}</p>
          <p className="text-xs text-fg-2">
            {entries.length > 0
              ? t('note.timestampedNotes', { count: entries.length })
              : t('note.noEntry')}
          </p>
        </div>
        {onClose && <IconButton icon={X} label={t('common.close')} small onClick={onClose} />}
      </div>

      {loading ? (
        <Loading />
      ) : (
        <div className="flex flex-col">
          {canWrite && (
            <div className="border-b border-line p-3">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                {(Object.keys(CATEGORY_META) as OpsLogCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${
                      category === cat
                        ? 'bg-fg text-plane'
                        : 'bg-fg/[0.06] text-fg-2 hover:bg-fg/[0.12] hover:text-fg'
                    }`}
                  >
                    {t(CATEGORY_META[cat].label)}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                maxLength={1500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                aria-label={t('note.newEntry')}
                placeholder={t('note.placeholder')}
                className="input resize-none text-sm"
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-fg-2">
                  <input
                    type="checkbox"
                    checked={notifyDiscord}
                    onChange={(e) => setNotifyDiscord(e.target.checked)}
                    className="h-3.5 w-3.5 accent-cpu"
                  />
                  <BellRing size={12} />
                  {t('note.discordEmbed')}
                </label>
                <Button
                  variant="primary"
                  small
                  icon={Send}
                  loading={submitting}
                  disabled={!message.trim()}
                  onClick={() => void handlePublish()}
                >
                  {t('note.publish')}
                </Button>
              </div>
              {statusMsg && (
                <p
                  className={`mt-2 flex items-center gap-1.5 text-xs ${
                    statusMsg.ok ? 'text-ok-ink' : 'text-crit-ink'
                  }`}
                  role="status"
                >
                  {statusMsg.ok && <Check size={13} className="shrink-0" />}
                  {statusMsg.text}
                </p>
              )}
            </div>
          )}

          <div className="max-h-72 overflow-y-auto divide-y divide-line">
            {entries.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-fg-2">
                {t('note.emptyHint')}
              </p>
            ) : (
              entries.map((entry) => {
                const meta = CATEGORY_META[entry.category] ?? CATEGORY_META.note;
                const canDelete =
                  auth.role === 'admin' ||
                  (auth.role === 'operator' &&
                    auth.username &&
                    entry.author.toLowerCase() === auth.username.toLowerCase());
                return (
                  <div key={entry.id} className="px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-mono text-fg-3">{fmtEntryTime(entry.timestamp)}</span>
                        <span className="font-semibold text-fg">{entry.author}</span>
                        <span className="text-fg-3">
                          ({ROLE_LABEL[entry.authorRole] ? t(ROLE_LABEL[entry.authorRole]) : entry.authorRole})
                        </span>
                        <Tag tone={meta.tone}>{t(meta.label)}</Tag>
                        {entry.syncedDiscord && <Tag tone="ok">Discord</Tag>}
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(entry.id)}
                          title={t('note.deleteEntry')}
                          className="shrink-0 rounded p-1 text-fg-3 hover:bg-fg/[0.08] hover:text-crit-ink"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-fg-2">{entry.message}</p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
