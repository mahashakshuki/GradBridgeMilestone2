import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { rankPrograms } from '../utils/matching';
import { useAsync } from '../utils/useAsync';
import { formatMoney } from '../utils/format';
import MatchScore from './MatchScore';
import ScoreRadar from './ScoreRadar';

const FIELDS = ['Computer Science', 'Data Science', 'Business', 'Engineering', 'Economics', 'Public Health', 'Design'];

function Slider({ id, label, value, shown, onChange, ...range }) {
  return (
    <div className="mb-3">
      <label htmlFor={id} className="d-flex justify-content-between small fw-semibold">
        <span>{label}</span><span className="text-primary">{shown}</span>
      </label>
      <input id={id} type="range" className="form-range" value={value} onChange={(e) => onChange(Number(e.target.value))} {...range} />
    </div>
  );
}

/** Try the real scoring function on the live catalog, without an account. */
export default function LiveDemo() {
  const { data: programs, loading, error } = useAsync(() => api.listPrograms(), []);
  const [major, setMajor] = useState('Computer Science');
  const [gpa, setGpa] = useState(3.3);
  const [ielts, setIelts] = useState(6.5);
  const [budget, setBudget] = useState(20000);

  const top = useMemo(
    () => rankPrograms({ major, gpa, ielts, budget }, programs || []).filter((m) => !m.closed).slice(0, 3),
    [programs, major, gpa, ielts, budget],
  );

  // The landing page still works if the catalog cannot be reached.
  if (loading || error || !top.length) return null;
  const best = top[0];

  return (
    <section className="container py-5 reveal" aria-labelledby="demo-heading">
      <div className="text-center mb-4">
        <p className="section-kicker">Live demo · no account needed</p>
        <h2 id="demo-heading" className="display-6 fw-bold">Move a slider. Watch your future re-rank.</h2>
      </div>
      <div className="card demo-shell">
        <div className="row g-0">
          <div className="col-12 col-lg-4 p-4 demo-controls">
            <label htmlFor="demo-major" className="small fw-semibold mb-1">Your major</label>
            <select id="demo-major" className="form-select mb-3" value={major} onChange={(e) => setMajor(e.target.value)}>
              {FIELDS.map((f) => <option key={f}>{f}</option>)}
            </select>
            <Slider id="demo-gpa" label="GPA" min="2" max="4" step="0.1" value={gpa} shown={gpa.toFixed(1)} onChange={setGpa} />
            <Slider id="demo-ielts" label="IELTS" min="5" max="9" step="0.5" value={ielts} shown={ielts.toFixed(1)} onChange={setIelts} />
            <Slider id="demo-budget" label="Yearly budget" min="0" max="60000" step="1000" value={budget} shown={formatMoney(budget)} onChange={setBudget} />
          </div>
          <div className="col-12 col-md-6 col-lg-4 p-4">
            <p className="small fw-semibold text-secondary">Your top matches right now</p>
            <ol className="list-unstyled d-grid gap-2 mb-0">
              {top.map((m) => (
                <li key={m.program.id}>
                  <Link to={`/programs/${m.program.id}`} className="demo-result">
                    <MatchScore score={m.score} size="sm" />
                    <span>
                      <strong className="d-block">{m.program.title}</strong>
                      <span className="small text-secondary">{m.program.school?.name} · {m.program.country}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
          <div className="col-12 col-md-6 col-lg-4 p-4 text-center">
            <p className="small fw-semibold text-secondary mb-1">Why #1 scores {best.score}</p>
            <ScoreRadar breakdown={best.breakdown} />
            <p className="small text-secondary mb-0">{best.gaps[0] ?? 'You meet every listed requirement.'}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
