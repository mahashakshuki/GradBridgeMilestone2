import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/StatusViews';
import { api } from '../services/api';
import { formatDate } from '../utils/format';
import { useAsync } from '../utils/useAsync';

const labels = { urgent: 'Closing soon', upcoming: 'Upcoming', overdue: 'Overdue', unknown: 'Deadline unknown', completed: 'Checklist complete' };
const variants = { urgent: 'warning', upcoming: 'primary', overdue: 'danger', unknown: 'secondary', completed: 'success' };
const filters = { all: 'All programs', upcoming: 'Upcoming', overdue: 'Overdue', completed: 'Checklist complete', unknown: 'Deadline unknown' };

function ApplicationCard({ item, reload }) {
  const [title, setTitle] = useState('');
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function change(action, onSuccess) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onSuccess?.();
      reload();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="card card-body mb-3">
      <div className="d-flex flex-wrap align-items-baseline justify-content-between gap-2">
        <h2 className="h5"><Link to={'/programs/' + item.id}>{item.title}</Link></h2>
        <span className={'badge text-bg-' + variants[item.status]}>{labels[item.status]}</span>
      </div>
      <p className="small text-secondary">
        {item.days === null ? 'No application deadline is listed.' : (
          <>{formatDate(item.deadline)} · {item.days === 0 ? 'Due today' : item.days < 0 ? `${-item.days} days past deadline` : `${item.days} days left`}</>
        )}
      </p>
      {error && <ErrorState error={error} />}
      <ul className="list-group list-group-flush mb-3">
        {item.tasks.map((task) => (
          <li key={task.id} className="list-group-item px-0 d-flex flex-wrap align-items-center gap-2">
            {editing?.id === task.id ? (
              <form className="d-flex flex-wrap gap-2" onSubmit={(event) => {
                event.preventDefault();
                void change(() => api.updateTask(task.id, { title: editing.title }), () => setEditing(null));
              }}>
                <input className="form-control form-control-sm w-auto" aria-label="Edit task title"
                  maxLength={120} value={editing.title} onChange={(event) => setEditing({ ...editing, title: event.target.value })} required />
                <button className="btn btn-sm btn-primary" disabled={busy || !editing.title.trim()}>Save</button>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setEditing(null)}>Cancel</button>
              </form>
            ) : (
              <>
                <label className="form-check-label me-auto">
                  <input className="form-check-input me-2" type="checkbox" checked={task.completed} disabled={busy}
                    onChange={() => change(() => api.updateTask(task.id, { completed: !task.completed }))} />
                  {task.title}
                </label>
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy}
                  aria-label={'Edit ' + task.title} onClick={() => setEditing(task)}>Edit</button>
                <button type="button" className="btn btn-sm btn-outline-danger" disabled={busy}
                  aria-label={'Remove ' + task.title} onClick={() => change(() => api.deleteTask(task.id))}>Remove</button>
              </>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={(event) => {
        event.preventDefault();
        void change(() => api.addTask(item.id, title), () => setTitle(''));
      }}>
        <label htmlFor={'task-' + item.id} className="form-label">New task</label>
        <div className="d-flex flex-wrap gap-2">
          <input id={'task-' + item.id} className="form-control w-auto" value={title}
            onChange={(event) => setTitle(event.target.value)} maxLength={120} required />
          <button className="btn btn-primary" disabled={!title.trim() || busy}>Add task</button>
        </div>
      </form>
      <div className="d-flex flex-wrap gap-2 mt-3">
        {item.suggestions.filter((suggestion) => !item.tasks.some((task) => task.title === suggestion)).map((suggestion) => (
          <button type="button" key={suggestion} className="btn btn-sm btn-outline-primary" disabled={busy}
            onClick={() => change(() => api.addTask(item.id, suggestion))}>+ {suggestion}</button>
        ))}
      </div>
    </article>
  );
}

export default function TrackerPage() {
  const [filter, setFilter] = useState('all');
  const { data, loading, error, reload } = useAsync(() => api.getTracker(), []);
  const items = data?.items ?? [];
  const visible = items.filter(({ status }) => filter === 'all' || status === filter || (filter === 'upcoming' && status === 'urgent'));
  return (
    <>
      <PageHeader title="Application tracker" subtitle="Track deadlines and checklist progress for your saved programs." />
      <div className="container">
        {loading && !data && <LoadingState label="Loading your tracker…" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && (!items.length ?
          <EmptyState title="No programs to track" message="Save a program to add it to your tracker." actionTo="/programs" actionLabel="Browse programs" /> :
          <>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <label className="form-label mb-0" htmlFor="tracker-filter">Show</label>
              <select id="tracker-filter" className="form-select w-auto" value={filter} onChange={(event) => setFilter(event.target.value)}>
                {Object.entries(filters).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
              <span className="small text-secondary">Dates are evaluated in UTC.</span>
            </div>
            {visible.map((item) => <ApplicationCard key={item.id} item={item} reload={reload} />)}
            {!visible.length && <EmptyState title="No programs in this view" message="Choose another filter to see your tracked programs." />}
          </>)}
      </div>
    </>
  );
}
