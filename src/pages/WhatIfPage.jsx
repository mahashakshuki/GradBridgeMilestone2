import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { ReadinessResults } from '../components/ReadinessPanel';
import { EmptyState, ErrorState, LoadingState } from '../components/StatusViews';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { scoreLabel } from '../utils/matching';
import { formatMoney } from '../utils/format';
import { useAsync } from '../utils/useAsync';

function RangeControl({ id, label, min, max, step, value, onChange, format = (v) => v, enabled, onToggle, toggleLabel }) {
  return (
    <div className="mb-4">
      <div className="d-flex justify-content-between align-items-center mb-1">
        <label htmlFor={id} className="form-label mb-0 fw-semibold">{label}</label>
        <output htmlFor={id} className="badge text-bg-primary fs-6">{enabled ? format(value) : 'Not set'}</output>
      </div>
      {onToggle && (
        <div className="form-check form-switch small mb-1">
          <input className="form-check-input" type="checkbox" role="switch" id={`${id}-on`} checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
          <label className="form-check-label" htmlFor={`${id}-on`}>{toggleLabel}</label>
        </div>
      )}
      <input type="range" className="form-range" id={id} min={min} max={max} step={step} value={value}
        disabled={!enabled} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/** Change profile values and compare the new ranking with the current one. Nothing is saved. */
export default function WhatIfPage() {
  const { profile, profileReady, profileError } = useAuth();
  if (!profileReady) return <div className="container"><LoadingState label="Loading your profile…" /></div>;
  if (profileError) return <div className="container"><ErrorState error={profileError} /></div>;
  if (!profile) {
    return (
      <>
        <PageHeader title="What-if simulator" />
        <div className="container">
          <EmptyState icon="🔁" title="Your profile is empty" message="Save a profile first so we have a starting point to compare against."
            actionLabel="Complete my profile" actionTo="/profile" />
        </div>
      </>
    );
  }
  return <WhatIfSimulator profile={profile} />;
}

function WhatIfSimulator({ profile }) {
  const [params] = useSearchParams();
  const focusId = params.get('program');

  const base = useMemo(() => ({
    gpa: Number(profile.gpa),
    ielts: profile?.ielts === '' || profile?.ielts == null ? null : Number(profile.ielts),
    budget: profile?.budget === '' || profile?.budget == null ? null : Number(profile.budget),
  }), [profile]);

  const [gpa, setGpa] = useState(base.gpa);
  const [ieltsOn, setIeltsOn] = useState(base.ielts !== null);
  const [ielts, setIelts] = useState(base.ielts ?? 6.5);
  const [budgetOn, setBudgetOn] = useState(base.budget !== null);
  const [budget, setBudget] = useState(base.budget ?? 20000);

  const [scenario, setScenario] = useState({});
  const { data, loading, error, reload } = useAsync(() => api.simulateMatches(scenario), [scenario]);
  const comparison = data ?? [];
  const focused = comparison.find((match) => match.program.id === focusId);

  const reset = () => {
    setGpa(base.gpa);
    setIeltsOn(base.ielts !== null);
    setIelts(base.ielts ?? 6.5);
    setBudgetOn(base.budget !== null);
    setBudget(base.budget ?? 20000);
    setScenario({});
  };

  const newlyEligible = comparison.filter((c) => c.admissionAfter === 'met' && c.admissionBefore !== 'met').length;
  const improved = comparison.filter((c) => c.score > c.oldScore).length;

  return (
    <>
      <PageHeader title="What-if simulator" subtitle="Adjust your scores or budget and apply the scenario to compare it with your saved profile." />
      <div className="container">
        <div className="row g-4">
          <div className="col-12 col-lg-4">
            <section className="card shadow-sm sticky-panel" aria-labelledby="whatif-controls">
              <div className="card-body">
                <h2 id="whatif-controls" className="h5 mb-3">Change your profile</h2>
                <RangeControl id="wi-gpa" label="GPA" min={0} max={4} step={0.05} value={gpa} onChange={setGpa}
                  format={(v) => v.toFixed(2)} enabled />
                <RangeControl id="wi-ielts" label="IELTS score" min={0} max={9} step={0.5} value={ielts} onChange={setIelts}
                  enabled={ieltsOn} onToggle={setIeltsOn} toggleLabel="I have an IELTS score" />
                <RangeControl id="wi-budget" label="Budget" min={0} max={200000} step={1000} value={budget} onChange={setBudget}
                  format={(v) => `${formatMoney(v)}/yr`} enabled={budgetOn} onToggle={setBudgetOn} toggleLabel="Set a budget limit" />
                <div className="d-grid gap-2">
                  <button type="button" className="btn btn-primary" onClick={() => setScenario({
                    gpa, ielts: ieltsOn ? ielts : null, budget: budgetOn ? budget : null,
                  })}>Apply scenario</button>
                  <button type="button" className="btn btn-outline-secondary" onClick={reset}>Reset to my profile</button>
                  <Link to="/profile" className="btn btn-link btn-sm">Update my real profile</Link>
                </div>
              </div>
            </section>
          </div>

          <div className="col-12 col-lg-8">
            {loading && <LoadingState label="Evaluating scenario…" />}
            {error && <ErrorState error={error} onRetry={reload} />}
            {!loading && !error && !comparison.length && <EmptyState title="No programs available" message="Check back when more programs are listed." />}
            {!loading && !error && comparison.length > 0 && (
              <>
                <p className="alert alert-light border" aria-live="polite">
                  {improved > 0
                    ? <>With these changes, <strong>{improved}</strong> program{improved > 1 ? 's' : ''} would score higher for you.</>
                    : 'No programs gained compatibility points in this scenario.'}
                </p>
                {newlyEligible > 0 && <p className="alert alert-success">{newlyEligible} program{newlyEligible === 1 ? ' now passes' : 's now pass'} every listed admission check.</p>}
                {focused && (
                  <section className="card card-body mb-4" aria-label="Simulated admission readiness">
                    <h2 className="h5">{focused.program.title} admission readiness</h2>
                    <ReadinessResults result={focused.readiness.simulated} baseline={focused.readiness.baseline} />
                  </section>
                )}
                <div className="table-responsive">
                  <table className="table align-middle whatif-table">
                    <caption className="visually-hidden">Ranking before and after your changes</caption>
                    <thead>
                      <tr>
                        <th scope="col">Rank</th>
                        <th scope="col">Program</th>
                        <th scope="col" className="text-end">Current fit</th>
                        <th scope="col" className="text-end">What-if</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.map((c) => {
                        const diff = c.score - c.oldScore;
                        const moved = c.oldRank - c.newRank;
                        return (
                          <tr key={c.program.id} className={c.program.id === focusId ? 'table-primary' : undefined}>
                            <td className="text-nowrap">
                              {c.newRank}
                              {moved !== 0 && (
                                <span className={`small ms-1 ${moved > 0 ? 'text-success' : 'text-danger'}`}>
                                  {moved > 0 ? `▲${moved}` : `▼${-moved}`}
                                  <span className="visually-hidden">{moved > 0 ? ' places up' : ' places down'}</span>
                                </span>
                              )}
                            </td>
                            <td>
                              <Link to={`/programs/${c.program.id}`} className="fw-semibold">{c.program.title}</Link>
                              <div className="small text-secondary">{c.program.school?.name}</div>
                              {c.gaps[0] && <div className="small text-secondary">{c.gaps[0]}</div>}
                              {c.admissionAfter === 'met' && c.admissionBefore !== 'met' && (
                                <div className="small fw-semibold text-success">Newly meets listed admission checks</div>
                              )}
                              {c.changedCriteria.length > 0 && (
                                <ul className="small mb-0 ps-3">
                                  {c.changedCriteria.map((criterion) => (
                                    <li key={criterion.key}>{criterion.label} changed from {criterion.previousStatus.replace('_', ' ')} to {criterion.status.replace('_', ' ')}. {criterion.reason}</li>
                                  ))}
                                </ul>
                              )}
                            </td>
                            <td className="text-end text-secondary">{c.oldScore}</td>
                            <td className="text-end text-nowrap">
                              <span className={`badge text-bg-${scoreLabel(c.score).variant}`}>{c.score}</span>
                              {diff !== 0 && (
                                <span className={`small ms-1 ${diff > 0 ? 'text-success' : 'text-danger'}`}>
                                  {diff > 0 ? `+${diff}` : diff}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
