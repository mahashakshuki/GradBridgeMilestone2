import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../context/CompareContext';

export function CompareButton({ program }) {
  const { user } = useAuth();
  const { selection, toggle } = useCompare();
  if (user?.role !== 'student') return null;
  const selected = selection.some((item) => item.id === program.id);
  return (
    <button type="button" className="btn btn-sm btn-outline-secondary" aria-pressed={selected}
      disabled={!selected && selection.length === 3}
      onClick={() => toggle(program)}>
      {selected ? 'Selected' : 'Compare'}<span className="visually-hidden"> {program.title}</span>
    </button>
  );
}

export function CompareSelection() {
  const { selection, toggle } = useCompare();
  if (!selection.length) return null;
  const ids = selection.map((item) => item.id).join(',');
  return (
    <section className="sticky-top bg-white border rounded p-3 mb-3 d-flex flex-wrap align-items-center gap-2"
      aria-label="Programs selected for comparison">
      <span aria-live="polite">{selection.length} of 3 selected</span>
      {selection.map((item) => (
        <button key={item.id} type="button" className="btn btn-sm btn-outline-secondary"
          aria-label={'Remove ' + item.title + ' from comparison'} onClick={() => toggle(item)}>{item.title} ×</button>
      ))}
      {selection.length >= 2 && <Link className="btn btn-sm btn-primary" to={'/compare?ids=' + ids}>Compare programs</Link>}
    </section>
  );
}
