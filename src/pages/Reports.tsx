import { useState } from 'react';

import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, Loadable, Select, Table } from '../components/ui';
import { todayIso } from '../lib/format';
import type { ExportReport, ReportDef, ReportFilters, ReportResult } from '../lib/types';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';

const shiftDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** The app's report lists (15 Nov 2026), then the earlier ones the panel keeps. */
const REPORT_GROUPS: { label: string; match: (r: ReportDef) => boolean }[] = [
  { label: 'Doctor & receptionist app', match: (r) => r.audience === 'doctor' && !r.panelOnly },
  { label: 'MR app — My MCL', match: (r) => r.audience === 'mr' && !r.panelOnly },
  { label: 'Earlier reports (panel only)', match: (r) => Boolean(r.panelOnly) },
];

export function Reports() {
  const filters = useApi(() => api.get<ReportFilters>('/reports/filters'), []);
  const [type, setType] = useState('');
  const [from, setFrom] = useState(shiftDays(-30));
  const [to, setTo] = useState(shiftDays(30));
  const [doctorId, setDoctorId] = useState('');
  const [mrId, setMrId] = useState('');
  const [company, setCompany] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const query = { from, to, doctorId, mrId, company, specialty, city, state };
  const [shown, setShown] = useState<{ type: string; query: typeof query } | null>(null);
  const { run, busy } = useAction();

  // Reports download as Excel or PDF only; doctor columns are limited to
  // name, specialty, clinic/hospital and city (no mobile numbers or dates of birth).
  const exportAs = (format: 'xlsx' | 'pdf', reportType = type) =>
    run(() => api.download(`/reports/${reportType}`, { ...query, format }, `${reportType}_${todayIso()}.${format}`), format === 'xlsx' ? 'Excel file downloaded' : 'PDF downloaded');

  return (
    <>
      <h1 className="page-title">Reports</h1>
      <Loadable state={filters}>
        {(f) => {
          const effectiveType = type || f.reports[0]?.type || '';
          const grouped = REPORT_GROUPS.map((g) => ({ ...g, reports: f.reports.filter(g.match) })).filter((g) => g.reports.length);
          return (
            <>
              <Card title="Build a report">
                <div className="form-grid report-filters">
                  <label className="field">
                    <span className="field-label">Report</span>
                    <select value={effectiveType} onChange={(e) => setType(e.target.value)}>
                      {grouped.map((g) => (
                        <optgroup key={g.label} label={g.label}>
                          {g.reports.map((r) => (
                            <option key={r.type} value={r.type}>
                              {r.title}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">From</span>
                    <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                  </label>
                  <label className="field">
                    <span className="field-label">To</span>
                    <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
                  </label>
                  <label className="field">
                    <span className="field-label">Doctor</span>
                    <Select value={doctorId} onChange={setDoctorId} options={f.doctors.map((d) => ({ value: d.id, label: d.name }))} placeholder="All doctors" />
                  </label>
                  <label className="field">
                    <span className="field-label">MR</span>
                    <Select value={mrId} onChange={setMrId} options={f.mrs.map((m) => ({ value: m.id, label: m.name }))} placeholder="All MRs" />
                  </label>
                  <label className="field">
                    <span className="field-label">Company</span>
                    <Select value={company} onChange={setCompany} options={f.companies.map((c) => ({ value: c, label: c }))} placeholder="All companies" />
                  </label>
                  <label className="field">
                    <span className="field-label">Specialty</span>
                    <Select value={specialty} onChange={setSpecialty} options={f.specialties.map((s) => ({ value: s, label: s }))} placeholder="All specialties" />
                  </label>
                  <label className="field">
                    <span className="field-label">State</span>
                    <Select value={state} onChange={setState} options={(f.states ?? []).map((s) => ({ value: s, label: s }))} placeholder="All states" />
                  </label>
                  <label className="field">
                    <span className="field-label">City</span>
                    <Select value={city} onChange={setCity} options={f.cities.map((c) => ({ value: c, label: c }))} placeholder="All cities" />
                  </label>
                </div>
                <div className="row gap" style={{ marginTop: 14 }}>
                  <Button onClick={() => setShown({ type: effectiveType, query })}>Show report</Button>
                  <Button variant="success" busy={busy} onClick={() => exportAs('xlsx', effectiveType)}>
                    ⬇ Export Excel
                  </Button>
                  <Button variant="ghost" busy={busy} onClick={() => exportAs('pdf', effectiveType)}>
                    ⬇ Export PDF
                  </Button>
                </div>
              </Card>
              {shown && <ReportView key={JSON.stringify(shown)} type={shown.type} query={shown.query} />}
              <Downloads states={f.states ?? []} />
            </>
          );
        }}
      </Loadable>
    </>
  );
}

function ReportView({ type, query }: { type: string; query: Record<string, string> }) {
  const state = useApi(() => api.get<ReportResult>(`/reports/${type}`, query), [type]);
  return (
    <Loadable state={state}>
      {(r) => (
        <Card title={r.title} actions={<span className="muted small">{`${r.from} → ${r.to} · ${r.rows.length} rows`}</span>}>
          <ReportTable columns={r.columns} rows={r.rows} />
          {r.truncated && <p className="muted small">Only the first {r.rows.length} rows are shown. Narrow the dates for the rest.</p>}
        </Card>
      )}
    </Loadable>
  );
}

function ReportTable({ columns, rows }: { columns: ReportResult['columns']; rows: ReportResult['rows'] }) {
  return (
    <Table<Record<string, string | number | null> & { id: string }>
      rows={rows.map((row, i) => ({ ...row, id: String(i) }))}
      empty="No data for this period and filters."
      columns={columns.map((c) => ({ key: c.key, header: c.label, render: (row) => String(row[c.key] ?? '—') }))}
    />
  );
}

/**
 * Registration & profile downloads (Corrections of 15 Nov 2026). The SM
 * summary is for every admin with Reports; complete profiles, the SM detail
 * and the consultation report are Super Admin only (the API checks too).
 */
function Downloads({ states }: { states: string[] }) {
  const { access } = useAuth();
  const isSuper = Boolean(access?.isSuper);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [state, setState] = useState('');
  const [status, setStatus] = useState('');
  const [sm, setSm] = useState('');
  const [preview, setPreview] = useState<{ path: string; query: Record<string, string> } | null>(null);
  const { run, busy } = useAction();
  const query = { from, to, state, status };

  const download = (path: string, name: string, format: 'xlsx' | 'pdf', extra: Record<string, string> = {}) =>
    run(() => api.download(path, { ...query, ...extra, format }, `${name}_${todayIso()}.${format}`), format === 'xlsx' ? 'Excel file downloaded' : 'PDF downloaded');
  const smValid = sm === '' || /^[5-9]\d{9}$/.test(sm);

  return (
    <>
      <Card title="Registration & profile downloads">
        <p className="muted small m0">Filters apply to every download below: registration date, clinic / HQ state and account status. Leave them empty for everyone.</p>
        <div className="form-grid report-filters" style={{ marginTop: 10 }}>
          <label className="field">
            <span className="field-label">Registered from</span>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Registered to</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">State</span>
            <input list="download-states" value={state} placeholder="All states" maxLength={80} onChange={(e) => setState(e.target.value)} />
            <datalist id="download-states">
              {states.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span className="field-label">Account status</span>
            <Select
              value={status}
              onChange={setStatus}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
              placeholder="Active & inactive"
            />
          </label>
        </div>

        <div className="download-list">
          <DownloadRow title="Doctor registrations by SM mobile no" note="How many doctors each SM (referral) mobile number enrolled.">
            <Button variant="ghost" size="sm" onClick={() => setPreview({ path: '/admin/exports/sm-referrals', query })}>
              Show
            </Button>
            <Button variant="success" size="sm" busy={busy} onClick={() => download('/admin/exports/sm-referrals', 'sm-referrals', 'xlsx')}>
              ⬇ Excel
            </Button>
            <Button variant="ghost" size="sm" busy={busy} onClick={() => download('/admin/exports/sm-referrals', 'sm-referrals', 'pdf')}>
              ⬇ PDF
            </Button>
          </DownloadRow>
        </div>
      </Card>

      {isSuper && (
        <Card title="Super Admin downloads">
          <p className="muted small m0">These files include mobile numbers and dates of birth. Every download is recorded in the audit log.</p>
          <div className="download-list">
            <DownloadRow title="Complete profiles" note="Every registration field, one row per person.">
              <Button variant="success" size="sm" busy={busy} onClick={() => download('/admin/exports/profiles/doctor', 'doctor-profiles', 'xlsx')}>
                ⬇ Doctors
              </Button>
              <Button variant="success" size="sm" busy={busy} onClick={() => download('/admin/exports/profiles/mr', 'mr-profiles', 'xlsx')}>
                ⬇ MRs
              </Button>
              <Button variant="success" size="sm" busy={busy} onClick={() => download('/admin/exports/profiles/receptionist', 'receptionist-profiles', 'xlsx')}>
                ⬇ Receptionists
              </Button>
            </DownloadRow>
            <DownloadRow title="Doctor profiles with SM mobile no" note="Each doctor's complete profile with the SM number that enrolled them.">
              <input
                className={`sm-input ${smValid ? '' : 'invalid'}`}
                value={sm}
                inputMode="numeric"
                maxLength={10}
                placeholder="One SM mobile (optional)"
                aria-label="SM mobile number"
                onChange={(e) => setSm(e.target.value.replace(/\D/g, ''))}
              />
              <Button
                variant="success"
                size="sm"
                busy={busy}
                disabled={!smValid}
                onClick={() => download('/admin/exports/sm-referrals/doctors', 'sm-referral-doctors', 'xlsx', sm ? { sm } : {})}
              >
                ⬇ Excel
              </Button>
            </DownloadRow>
            <DownloadRow title="Consultation fee & average patient flow" note="Per doctor, with counts per fee range and per patient-flow band.">
              <Button variant="ghost" size="sm" onClick={() => setPreview({ path: '/admin/exports/consultation', query })}>
                Show
              </Button>
              <Button variant="success" size="sm" busy={busy} onClick={() => download('/admin/exports/consultation', 'consultation-fee-patient-flow', 'xlsx')}>
                ⬇ Excel
              </Button>
              <Button variant="ghost" size="sm" busy={busy} onClick={() => download('/admin/exports/consultation', 'consultation-fee-patient-flow', 'pdf')}>
                ⬇ PDF
              </Button>
            </DownloadRow>
          </div>
        </Card>
      )}

      {preview && <ExportPreview key={JSON.stringify(preview)} path={preview.path} query={preview.query} onClose={() => setPreview(null)} />}
    </>
  );
}

function DownloadRow({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <div className="download-row">
      <div>
        <strong>{title}</strong>
        <div className="muted small">{note}</div>
      </div>
      <div className="row gap wrap">{children}</div>
    </div>
  );
}

function ExportPreview({ path, query, onClose }: { path: string; query: Record<string, string>; onClose: () => void }) {
  const state = useApi(() => api.get<ExportReport>(path, { ...query, format: 'json' }), [path]);
  return (
    <Loadable state={state}>
      {(r) => (
        <>
          <Card
            title={r.title}
            actions={
              <span className="row gap">
                <span className="muted small">{`${r.period} · ${r.rows.length} rows${r.total !== undefined ? ` · ${r.total} doctors` : ''}`}</span>
                <Button variant="ghost" size="sm" onClick={onClose}>
                  Close
                </Button>
              </span>
            }
          >
            <ReportTable columns={r.columns} rows={r.rows} />
          </Card>
          {r.sheets?.map((s) => (
            <Card key={s.title} title={s.title}>
              <ReportTable columns={s.columns} rows={s.rows} />
            </Card>
          ))}
        </>
      )}
    </Loadable>
  );
}
