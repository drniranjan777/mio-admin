import { useState, type FormEvent } from 'react';

import { api } from '../api/client';
import { useConfirm } from '../components/ConfirmDialog';
import { Badge, Button, Card, Field, Loadable, Modal, Pager, Select, Table } from '../components/ui';
import { fmtDate } from '../lib/format';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';
import { useDebounced } from '../lib/useDebounced';

interface CompanyRow {
  id: string;
  name: string;
  status: 'active' | 'inactive';
  updatedAt: string;
}

/**
 * Company master list: what the app offers (searchable) in the Company
 * pickers — MR registration and booking an MR visit.
 */
export function Companies() {
  const [q, setQ] = useState('');
  const query = useDebounced(q, 300);
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CompanyRow | 'new' | null>(null);
  const state = useApi(() => api.get<CompanyRow[]>('/admin/companies', { q: query, status, page, limit: 50 }), [query, status, page]);

  return (
    <>
      <div className="row between page-head">
        <h1 className="page-title">Companies</h1>
        <Button onClick={() => setEditing('new')}>+ Add company</Button>
      </div>
      <p className="muted page-sub">
        The app's Company lists (MR registration and booking an MR visit) show the active companies, and users can search them by typing. Hide a company to stop offering it; profiles that already use it keep the name.
      </p>
      <Card
        title={state.meta ? `${state.meta.total} ${state.meta.total === 1 ? 'company' : 'companies'}` : 'Companies'}
        actions={
          <>
            <input className="search" placeholder="Search company" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} aria-label="Search companies" />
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
                empty={query ? 'No company matches this search.' : 'No companies yet.'}
                columns={[
                  { key: 'name', header: 'Company', render: (c) => <strong>{c.name}</strong> },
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
        <CompanyForm
          company={editing === 'new' ? null : editing}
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

function CompanyForm({ company, onClose, onSaved }: { company: CompanyRow | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(company?.name ?? '');
  const [status, setStatus] = useState<'active' | 'inactive'>(company?.status ?? 'active');
  const { run, busy, fields } = useAction();
  const confirm = useConfirm();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = { name: name.trim(), status };
    const ok = company
      ? await run(() => api.patch(`/admin/companies/${company.id}`, body), 'Company saved')
      : await run(() => api.post('/admin/companies', body), 'Company added');
    if (ok) onSaved();
  }

  async function remove() {
    if (!company) return;
    const ok = await confirm({
      title: 'Delete company?',
      tone: 'danger',
      confirmLabel: 'Delete',
      message: (
        <>
          <strong>{company.name}</strong> is removed from the app's lists. MRs and visits that already use this name keep it. To bring it back later, add it again — or choose <em>Hidden</em> instead of deleting.
        </>
      ),
    });
    if (ok && (await run(() => api.delete(`/admin/companies/${company.id}`).then(() => true), 'Company deleted')) === true) onSaved();
  }

  return (
    <Modal
      title={company ? `Edit ${company.name}` : 'Add company'}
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
          <Button form="company-form" type="submit" busy={busy}>
            Save
          </Button>
        </>
      }
    >
      <form id="company-form" className="stack" onSubmit={submit}>
        <Field label="Company name *" error={fields.name}>
          <input required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sun Pharma Laboratories Ltd." autoFocus />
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
