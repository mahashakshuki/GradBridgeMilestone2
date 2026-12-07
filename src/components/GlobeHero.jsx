import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CITIES, locate } from '../data/cities';
import { api } from '../services/api';
import { rankPrograms, scoreLabel } from '../utils/matching';
import { useAsync } from '../utils/useAsync';
import { formatMoney } from '../utils/format';

// Loaded on demand so other pages do not download the 3D libraries.
const Globe3D = lazy(() => import('./Globe3D'));
const FIELDS = ['Computer Science', 'Data Science', 'Business', 'Engineering', 'Economics', 'Public Health', 'Design'];
const COLORS = { success: '#4dffa6', warning: '#ffd66b', secondary: '#9aa3c7' };
const canDraw3D = (() => {
  try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch { return false; }
})();

function Slider({ id, label, shown, onChange, ...range }) {
  return (
    <div className="col-4">
      <label htmlFor={id} className="d-block small">{label} <strong>{shown}</strong></label>
      <input id={id} type="range" className="form-range" onChange={(e) => onChange(Number(e.target.value))} {...range} />
    </div>
  );
}

/** Landing hero: the real scoring function drawn as flight paths on a globe. */
export default function GlobeHero({ cta, profile }) {
  const navigate = useNavigate();
  const { data: programs } = useAsync(() => api.listPrograms(), []);
  const [major, setMajor] = useState(profile?.major || 'Computer Science');
  const [gpa, setGpa] = useState(Number(profile?.gpa) || 3.3);
  const [ielts, setIelts] = useState(Number(profile?.ielts) || 6.5);
  const [budget, setBudget] = useState(Number(profile?.budget) || 20000);
  const [city, setCity] = useState('Cairo');
  const [focus, setFocus] = useState(null);

  const ranked = useMemo(
    () => rankPrograms({ ...profile, major, gpa, ielts, budget }, programs || []).filter((m) => !m.closed),
    [programs, profile, major, gpa, ielts, budget],
  );

  const home = useMemo(() => ({ lat: CITIES[city][0], lng: CITIES[city][1] }), [city]);
  const { top, pins, arcs } = useMemo(() => {
    const placed = ranked.map((m) => ({ ...m, place: locate(m.program) })).filter((m) => m.place);
    const best = placed.slice(0, 5);
    const byCity = new Map();
    // Ranked order means the first program seen in a city is its best one.
    placed.forEach((m, i) => {
      const key = `${m.place.lat},${m.place.lng}`;
      if (!byCity.has(key)) {
        byCity.set(key, {
          ...m.place, id: m.program.id, best: i === 0, label: `${m.place.city || m.program.country} ${m.score}`,
          title: `${m.program.title}, ${m.program.school?.name}`,
        });
      }
    });
    return {
      top: best.slice(0, 3),
      pins: [...byCity.values()],
      arcs: best.map((m, i) => ({
        startLat: home.lat, startLng: home.lng, endLat: m.place.lat, endLng: m.place.lng,
        color: COLORS[scoreLabel(m.score).variant], stroke: i === 0 ? 1.1 : 0.45,
      })),
    };
  }, [ranked, home]);

  return (
    <section className="hero globe-hero py-4 py-lg-5" aria-labelledby="hero-heading">
      <div className="container">
        <div className="row align-items-center g-4">
          <div className="col-12 col-lg-6">
            <p className="hero-eyebrow text-uppercase small fw-semibold mb-3">For undergraduates planning a master’s</p>
            <h1 id="hero-heading" className="fw-bold mb-3">Your master’s is out there. <span className="hero-highlight">Fly to it.</span></h1>
            <p className="lead hero-lead">Move a slider and watch your flight paths change. Every score is explained.</p>

            <div className="glass p-3 mb-3">
              <div className="row g-2 mb-2">
                <div className="col-6">
                  <label htmlFor="globe-city" className="d-block small">Flying from</label>
                  <select id="globe-city" className="form-select form-select-sm" value={city} onChange={(e) => setCity(e.target.value)}>
                    {Object.keys(CITIES).map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="col-6">
                  <label htmlFor="globe-major" className="d-block small">Major</label>
                  <select id="globe-major" className="form-select form-select-sm" value={major} onChange={(e) => setMajor(e.target.value)}>
                    {FIELDS.map((f) => <option key={f}>{f}</option>)}
                  </select>
                </div>
              </div>
              <div className="row g-3">
                <Slider id="globe-gpa" label="GPA" min="2" max="4" step="0.1" value={gpa} shown={gpa.toFixed(1)} onChange={setGpa} />
                <Slider id="globe-ielts" label="IELTS" min="5" max="9" step="0.5" value={ielts} shown={ielts.toFixed(1)} onChange={setIelts} />
                <Slider id="globe-budget" label="Budget" min="0" max="60000" step="1000" value={budget} shown={formatMoney(budget)} onChange={setBudget} />
              </div>
            </div>

            <ol className="list-unstyled d-grid gap-2 mb-3" aria-label="Your top matches">
              {top.map((m) => (
                <li key={m.program.id}>
                  <Link to={`/programs/${m.program.id}`} className="glass flight"
                    onMouseEnter={() => setFocus(m.place)} onMouseLeave={() => setFocus(null)}
                    onFocus={() => setFocus(m.place)} onBlur={() => setFocus(null)}>
                    <strong className="flight-score" style={{ color: COLORS[scoreLabel(m.score).variant] }}>{m.score}</strong>
                    <span className="flex-grow-1">
                      <span className="d-block fw-semibold">{m.program.title}</span>
                      <span className="small">{m.program.school?.name} · {m.program.country}</span>
                    </span>
                    <span aria-hidden="true">✈</span>
                  </Link>
                </li>
              ))}
            </ol>

            <div className="d-flex flex-column flex-sm-row gap-2">
              <Link to={cta.to} className="btn btn-primary btn-lg">{cta.label}</Link>
              <Link to="/programs" className="btn btn-outline-light btn-lg">Browse programs</Link>
            </div>
          </div>
          <div className="col-12 col-lg-6">
            {canDraw3D && (
              <Suspense fallback={<div className="globe-box" role="status">Loading the globe…</div>}>
                <Globe3D home={home} pins={pins} arcs={arcs} focus={focus} onSelect={(id) => navigate(`/programs/${id}`)} />
              </Suspense>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
