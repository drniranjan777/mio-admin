import { useState, type FormEvent } from 'react';

import { api } from '../api/client';
import { useConfirm } from '../components/ConfirmDialog';
import { Badge, Button, Card, Field, Loadable, Modal, Pager, Select, Table } from '../components/ui';
import { fmtDate } from '../lib/format';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';
import { useDebounced } from '../lib/useDebounced';

interface NameRow {
  id: string;
  name: string;
  status: 'active' | 'inactive';
  updatedAt: string;
}

/** What differs between the admin-maintained name lists. */
interface ListKind {
  title: string;
  endpoint: string;
  singular: string;
  plural: string;
  intro: string;
  example: string;
}

const COMPANIES: ListKind = {
  title: 'Companies',
  endpoint: '/admin/companies',
  singular: 'company',
  plural: 'companies',
  intro:
    "The app's Company lists (MR registration and booking an MR visit) show the active companies, and users can search them by typing. Hide a company to stop offering it; profiles that already use it keep the name.",
  example: 'e.g. Sun Pharma Laboratories Ltd.',
};

const DIVISIONS: ListKind = {
  title: 'Divisions',
  endpoint: '/admin/divisions',
  singular: 'division',
  plural: 'divisions',
  intro:
    "MR registration's Division Name list shows the active divisions, searchable by typing (MRs can still type one that is not listed). Hide a division to stop offering it; MRs who already chose it keep the name.",
  example: 'e.g. SUN ONCO A',
};

const HQ_NAMES: ListKind = {
  title: 'HQ Names',
  endpoint: '/admin/hq-names',
  singular: 'HQ name',
  plural: 'HQ names',
  intro:
    "The MR profile's HQ Name list shows the active HQ names, searchable by typing (MRs can still type one that is not listed). Hide an HQ name to stop offering it; MRs who already chose it keep it.",
  example: 'e.g. Hyderabad',
};

const SPECIALTIES: ListKind = {
  title: 'Specialties',
  endpoint: '/admin/specialties',
  singular: 'specialty',
  plural: 'specialties',
  intro:
    "The doctor profile's Practicing Specialty dropdown and banner targeting show the active specialties. Hide a specialty to stop offering it; doctors who already chose it keep it on their profile.",
  example: 'e.g. Cardiology (Clinical / Non-Invasive)',
};

/** Company master list: the app's Company pickers (MR registration, booking an MR visit). */
export const Companies = () => <NameList kind={COMPANIES} />;

/** MR division list: MR registration's Division Name picker. */
export const Divisions = () => <NameList kind={DIVISIONS} />;

/** MR headquarters list: the MR profile's HQ Name picker. */
export const HqNames = () => <NameList kind={HQ_NAMES} />;

/** Doctors' practicing specialties: the doctor profile dropdown and banner targeting. */
export const Specialties = () => <NameList kind={SPECIALTIES} />;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function NameList({ kind }: { kind: ListKind }) {
  const [q, setQ] = useState('');
  const query = useDebounced(q, 300);
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<NameRow | 'new' | null>(null);
  const state = useApi(() => api.get<NameRow[]>(kind.endpoint, { q: query, status, page, limit: 50 }), [kind.endpoint, query, status, page]);

  return (
    <>
      <div className="row between page-head">
        <h1 className="page-title">{kind.title}</h1>
        <Button onClick={() => setEditing('new')}>+ Add {kind.singular}</Button>
      </div>
      <p className="muted page-sub">{kind.intro}</p>
      <Card
        title={state.meta ? `${state.meta.total} ${state.meta.total === 1 ? kind.singular : kind.plural}` : kind.title}
        actions={
          <>
            <input className="search" placeholder={`Search ${kind.singular}`} value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} aria-label={`Search ${kind.plural}`} />
            <Select
              value={status}
              onChange={(v) => (setStatus(v), setPage(1))}
              options={[
                { value: 'active', label: 'Shown in app' },
                { value: 'inactive', label: 'Hidden' },
              ]}
              placeholder="All"
            />
          </>
        }
      >
        <Loadable state={state}>
          {(rows) => (
            <>
              <Table
                rows={rows}
                onRowClick={setEditing}
                empty={query ? `No ${kind.singular} matches this search.` : `No ${kind.plural} yet.`}
                columns={[
                  { key: 'name', header: cap(kind.singular), render: (c) => <strong>{c.name}</strong> },
                  { key: 'status', header: 'Status', render: (c) => <Badge value={c.status} label={c.status === 'active' ? 'Shown' : 'Hidden'} /> },
                  { key: 'updated', header: 'Last changed', render: (c) => fmtDate(c.updatedAt) },
                ]}
              />
              <Pager meta={state.meta} page={page} onPage={setPage} />
            </>
          )}
        </Loadable>
      </Card>
      {editing && (
        <NameForm
          kind={kind}
          row={editing === 'new' ? null : editing}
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

function NameForm({ kind, row: company, onClose, onSaved }: { kind: ListKind; row: NameRow | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(company?.name ?? '');
  const [status, setStatus] = useState<'active' | 'inactive'>(company?.status ?? 'active');
  const { run, busy, fields } = useAction();
  const confirm = useConfirm();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { name: name.trim(), status };
    const ok = company
      ? await run(() => api.patch(`${kind.endpoint}/${company.id}`, body), `${cap(kind.singular)} saved`)
      : await run(() => api.post(kind.endpoint, body), `${cap(kind.singular)} added`);
    if (ok) onSaved();
  }

  async function remove() {
    if (!company) return;
    const ok = await confirm({
      title: `Delete ${kind.singular}?`,
      tone: 'danger',
      confirmLabel: 'Delete',
      message: (
        <>
          <strong>{company.name}</strong> is removed from the app's list. MRs and visits that already use this name keep it. To bring it back later, add it again — or choose <em>Hidden</em> instead of deleting.
        </>
      ),
    });
    if (ok && (await run(() => api.delete(`${kind.endpoint}/${company.id}`).then(() => true), `${cap(kind.singular)} deleted`)) === true) onSaved();
  }

  return (
    <Modal
      title={company ? `Edit ${company.name}` : `Add ${kind.singular}`}
      onClose={onClose}
      footer={
        <>
          {company && (
            <Button variant="danger" busy={busy} onClick={remove}>
              Delete
            </Button>
          )}
          <div className="spacer" />
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button form="name-form" type="submit" busy={busy}>
            Save
          </Button>
        </>
      }
    >
      <form id="name-form" className="stack" onSubmit={submit}>
        <Field label={`${cap(kind.singular)} name *`} error={fields.name}>
          <input required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder={kind.example} autoFocus />
        </Field>
        <Field label="Status">
          <select value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
            <option value="active">Shown in the app</option>
            <option value="inactive">Hidden</option>
          </select>
        </Field>
      </form>
    </Modal>
  );
}
