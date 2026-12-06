import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAsync } from '../utils/useAsync';
import { ErrorState, LoadingState } from './StatusViews';

const statuses = {
  met: ['Met', 'success'],
  not_met: ['Not met', 'danger'],
  unknown: ['Unknown', 'secondary'],
};

export function ReadinessResults({ result, baseline }) {
  const { score, coverage, criteria, actions, disclaimer } = result;
  return (
    <>
      <div className="d-flex flex-wrap align-items-baseline gap-3 mb-2" aria-live="polite">
        <strong className="display-6">{score === null ? '—' : score + '/100'}</strong>
        <span className="text-secondary">Evidence coverage: {coverage}%</span>
        {baseline && <span className="small">Before: {baseline.score === null ? '—' : baseline.score + '/100'}</span>}
      </div>
      {coverage < 100 && <p className="small text-secondary">Unknown checks are excluded from the score. A high score with limited evidence does not mean you meet every requirement.</p>}
      <ul className="list-group list-group-flush mb-3">
        {criteria.map((criterion) => {
          const [label, variant] = statuses[criterion.status];
          const previous = baseline?.criteria.find((item) => item.key === criterion.key);
          return (
            <li className="list-group-item px-0" key={criterion.key}>
              <div className="d-flex justify-content-between align-items-center gap-2">
                <strong>{criterion.label} {criterion.kind === 'planning' && <small className="text-secondary fw-normal">(planning)</small>}</strong>
                <span className={'badge text-bg-' + variant}>{label}</span>
              </div>
              <div className="small mt-1">{criterion.reason}</div>
              {previous && previous.status !== criterion.status && <div className="small fw-semibold mt-1">Before: {statuses[previous.status][0]} → {label}</div>}
            </li>
          );
        })}
      </ul>
      <h3 className="h6">How to improve</h3>
      {actions.length ? <ol className="small ps-3">{actions.map((action) => <li key={action.criterion} className="mb-2">{action.text}</li>)}</ol> :
        <p className="small">No gaps identified in the listed checks. Confirm any additional conditions with the school.</p>}
      <p className="small text-secondary mb-0">{disclaimer}</p>
    </>
  );
}

export default function ReadinessPanel({ programId, profile }) {
  const { data, loading, error, reload } = useAsync(() => api.getReadiness(programId), [programId, profile]);
  return (
    <section className="card mt-4" aria-label="Admission readiness analyzer">
      <div className="card-body">
        <h2 className="h5">Admission readiness analyzer</h2>
        <p className="text-secondary small">What stands between me and this program?</p>
        {loading ? <LoadingState label="Checking requirements…" /> : error ? <ErrorState error={error} onRetry={reload} /> : data && (
          <>
            {!data.hasProfile && <p className="alert alert-light border small"><Link to="/profile">Complete your profile</Link> to assess your personal readiness.</p>}
            <ReadinessResults result={data} />
            {data.hasProfile && <Link to={'/what-if?program=' + encodeURIComponent(programId)} className="btn btn-outline-primary btn-sm mt-3">Simulate improvements</Link>}
          </>
        )}
      </div>
    </section>
  );
}
