import { useRef, useState, type FormEvent } from 'react';

import { api, ApiError } from '../api/client';
import { readSize } from '../components/ImageUpload';
import { Badge, Button, Card, Field, Loadable, Modal, Pager, Select, Table } from '../components/ui';
import { fmtDate, todayIso } from '../lib/format';
import type { Conference } from '../lib/types';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';

type When = 'upcoming' | 'past' | 'all';

export function Conferences() {
  const [when, setWhen] = useState<When>('upcoming');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Conference | 'new' | null>(null);
  const state = useApi(() => api.get<Conference[]>('/conferences', { when, page, limit: 20 }), [when, page]);
  const { run, busy } = useAction();
  // Conference Participation Plan (15 Nov 2026): doctors' plans with their details.
  const downloadPlan = (conferenceId?: string) =>
    run(
      () =>
        api.download(
          '/admin/exports/conference-participation',
          { format: 'xlsx', ...(conferenceId ? { conferenceId } : { when: when === 'all' || when === 'past' ? 'all' : 'upcoming' }) },
          `conference-participation_${todayIso()}.xlsx`,
        ),
      'Excel file downloaded',
    );

  return (
    <>
      <h1 className="page-title">Conferences</h1>
      <Card
        actions={
          <>
            <Select
              value={when}
              onChange={(v) => {
                setWhen((v || 'all') as When);
                setPage(1);
              }}
              options={[
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'past', label: 'Past' },
                { value: 'all', label: 'All' },
              ]}
            />
            <Button variant="success" busy={busy} onClick={() => downloadPlan()} title="Doctors' participation plans for the conferences listed">
              ⬇ Participation Excel
            </Button>
            <Button onClick={() => setEditing('new')}>+ New conference</Button>
          </>
        }
      >
        <Loadable state={state}>
          {(rows) => (
            <>
              <Table
                rows={rows}
                onRowClick={(c) => setEditing(c)}
                empty="No conferences."
                columns={[
                  { key: 'title', header: 'Title', render: (c) => <strong>{c.title}</strong> },
                  { key: 'dates', header: 'Dates', render: (c) => `${fmtDate(c.startDate)} – ${fmtDate(c.endDate)}` },
                  { key: 'where', header: 'Venue', render: (c) => [c.venue, c.city].filter(Boolean).join(', ') || '—' },
                  { key: 'spec', header: 'Specialty', render: (c) => c.specialty ?? 'All' },
                  { key: 'status', header: 'Status', render: (c) => <Badge value={c.status} /> },
                  {
                    key: 'part',
                    header: 'Planning / Registered / Info',
                    render: (c) => (c.participants ? `${c.participants.planning} / ${c.participants.registered} / ${c.participants.more_info}` : '—'),
                  },
                  {
                    key: 'excel',
                    header: '',
                    render: (c) => (
                      <Button
                        variant="ghost"
                        size="sm"
                        busy={busy}
                        title="Download this conference's participation plan"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadPlan(c.id);
                        }}
                      >
                        ⬇ Excel
                      </Button>
                    ),
                  },
                ]}
              />
              <Pager meta={state.meta} page={page} onPage={setPage} />
            </>
          )}
        </Loadable>
      </Card>
      {editing && (
        <ConferenceForm
          conference={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            state.reload();
          }}
        />
      )}
    </>
  );
}

const EMPTY = { title: '', organizer: '', startDate: '', endDate: '', venue: '', city: '', specialty: '', website: '', description: '', status: 'published' };

/** The conference logo: an uploaded file, a pasted link, the bundled demo logo, or none. */
export type Logo = { kind: 'none' } | { kind: 'upload'; key: string; url: string } | { kind: 'link'; url: string } | { kind: 'asset'; path: string };

export function logoOf(c: Conference | null): Logo {
  if (c?.logoKey && c.logoUrl) return { kind: 'upload', key: c.logoKey, url: c.logoUrl };
  if (c?.logoUrl?.startsWith('assets/')) return { kind: 'asset', path: c.logoUrl };
  if (c?.logoUrl) return { kind: 'link', url: c.logoUrl };
  return { kind: 'none' };
}

/** What to send for the logo: the upload's key, the link, `null` to remove it, or nothing. */
export function logoBody(logo: Logo, had: boolean): { logoKey?: string; logoUrl?: string | null } {
  if (logo.kind === 'upload') return { logoKey: logo.key };
  if (logo.kind === 'link' && logo.url.trim()) return { logoUrl: logo.url.trim() };
  if (logo.kind === 'asset') return {};
  return had ? { logoUrl: null } : {};
}

function ConferenceForm({ conference, onClose, onSaved }: { conference: Conference | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...Object.fromEntries(Object.entries(conference ?? {}).filter(([k, v]) => k in EMPTY && typeof v === 'string')),
  }));
  const [logo, setLogo] = useState<Logo>(() => logoOf(conference));
  const { run, busy, fields } = useAction();
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    // Empty optional fields are left out rather than sent as "".
    const body = {
      ...Object.fromEntries(Object.entries(form).filter(([k, v]) => k in EMPTY && v !== '')),
      ...logoBody(logo, Boolean(conference?.logoUrl)),
    };
    const ok = conference
      ? await run(() => api.patch(`/conferences/${conference.id}`, body), 'Conference updated')
      : await run(() => api.post('/conferences', body), form.status === 'published' ? 'Conference published — matching doctors notified' : 'Draft saved');
    if (ok) onSaved();
  }

  return (
    <Modal
      title={conference ? 'Edit conference' : 'New conference'}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button form="conf-form" type="submit" busy={busy}>
            Save
          </Button>
        </>
      }
    >
      <form id="conf-form" className="form-grid" onSubmit={submit}>
        <Field label="Title *" error={fields.title}>
          <input required value={form.title} onChange={set('title')} />
        </Field>
        <Field label="Organizer" error={fields.organizer}>
          <input value={form.organizer} onChange={set('organizer')} />
        </Field>
        <Field label="Start date *" error={fields.startDate}>
          <input type="date" required value={form.startDate} onChange={set('startDate')} />
        </Field>
        <Field label="End date *" error={fields.endDate}>
          <input type="date" required value={form.endDate} onChange={set('endDate')} />
        </Field>
        <Field label="Venue" error={fields.venue}>
          <input value={form.venue} onChange={set('venue')} />
        </Field>
        <Field label="City" error={fields.city}>
          <input value={form.city} onChange={set('city')} />
        </Field>
        <Field label="Specialty" hint="Doctors of this specialty are notified. Leave empty for all." error={fields.specialty}>
          <input value={form.specialty} onChange={set('specialty')} />
        </Field>
        <Field label="Status" error={fields.status}>
          <select value={form.status} onChange={set('status')}>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </Field>
        <LogoField logo={logo} onChange={setLogo} error={fields.logoUrl ?? fields.logoKey} />
        <Field label="Website" hint="https:// link" error={fields.website}>
          <input type="url" value={form.website} onChange={set('website')} />
        </Field>
        <Field label="Description" error={fields.description}>
          <textarea rows={3} value={form.description} onChange={set('description')} />
        </Field>
      </form>
    </Modal>
  );
}

const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Why a pasted link may not show in the app, before anyone saves it. */
export function logoLinkProblem(url: string): string | null {
  const u = url.trim();
  if (!u) return null;
  if (!u.startsWith('https://')) return 'Use an https:// link.';
  if (/\.svg(\?|#|$)/i.test(u)) return 'SVG logos do not show in the app — use a PNG, JPG or WEBP image.';
  if (/drive\.google\.com|photos\.app\.goo\.gl|photos\.google\.com/i.test(u)) {
    return 'Google Drive / Photos share links are web pages, not images — download the logo and upload it here.';
  }
  return null;
}

/**
 * Conference logo (Corrections of 15 Nov 2026: "pasted the logo url link but
 * logo is not reflecting"). Upload the file, or paste a direct image link; the
 * preview shows exactly what the app will load, and warns when it can't.
 */
function LogoField({ logo, onChange, error }: { logo: Logo; onChange: (l: Logo) => void; error?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const link = logo.kind === 'link' ? logo.url : '';
  const src = logo.kind === 'upload' || logo.kind === 'link' ? logo.url.trim() : '';
  const warning = logo.kind === 'link' ? (logoLinkProblem(link) ?? (broken ? "This link doesn't open as an image — upload the file or use a direct image link (.png, .jpg or .webp)." : null)) : null;

  async function choose(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    if (!LOGO_TYPES.includes(file.type)) return setProblem('Use a JPG, PNG or WEBP image');
    if (file.size > 1024 * 1024) return setProblem('Logo is larger than 1 MB');
    try {
      const { width, height } = await readSize(file);
      if (width < 64 || height < 64) return setProblem(`Logo is ${width}×${height}px; at least 64×64px is needed`);
    } catch (e) {
      return setProblem((e as Error).message);
    }
    setBusy(true);
    try {
      const res = await api.postFile<{ key: string; url: string }>('/admin/uploads/images', file, { purpose: 'logo' });
      setBroken(false);
      onChange({ kind: 'upload', key: res.data.key, url: res.data.url });
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : 'Upload failed — check your connection and try again');
    } finally {
      setBusy(false);
    }
  }

  const shown = problem ?? error;
  return (
    <div className={`field logo-field ${shown ? 'has-error' : ''}`}>
      <span className="field-label">Logo</span>
      <div className="row gap logo-row">
        <div className="logo-box">
          {logo.kind === 'asset' ? (
            <span className="muted small">Built-in demo logo</span>
          ) : src && !broken ? (
            <img key={src} src={src} alt="Logo preview" onError={() => setBroken(true)} onLoad={() => setBroken(false)} />
          ) : (
            <span className="muted small">{src ? 'Not an image' : 'No logo'}</span>
          )}
        </div>
        <div className="stack logo-actions">
          <input
            type="url"
            value={link}
            placeholder={logo.kind === 'upload' ? 'Uploaded file' : 'Paste a direct https:// image link'}
            onChange={(e) => {
              setBroken(false);
              setProblem(null);
              onChange(e.target.value ? { kind: 'link', url: e.target.value } : { kind: 'none' });
            }}
          />
          <div className="row gap">
            <input ref={input} type="file" accept={LOGO_TYPES.join(',')} hidden onChange={(e) => choose(e.target.files?.[0])} />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              busy={busy}
              onClick={() => {
                if (input.current) {
                  input.current.value = '';
                  input.current.click();
                }
              }}
            >
              {logo.kind === 'upload' ? 'Replace logo' : 'Upload logo'}
            </Button>
            {logo.kind !== 'none' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setBroken(false);
                  onChange({ kind: 'none' });
                }}
              >
                Remove logo
              </Button>
            )}
            <span className="muted small">JPG, PNG or WEBP · max 1 MB</span>
          </div>
        </div>
      </div>
      {warning && <span className="field-warning">{warning}</span>}
      {shown && <span className="field-error">{shown}</span>}
    </div>
  );
}
