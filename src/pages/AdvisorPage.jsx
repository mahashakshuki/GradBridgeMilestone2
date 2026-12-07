import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { ErrorState, LoadingState } from '../components/StatusViews';
import { api } from '../services/api';
import { useAsync } from '../utils/useAsync';

const prompts = ['Which programs match my profile?', 'Which programs are within my budget?', 'Which deadlines are coming up?', 'What should I improve?'];

export default function AdvisorPage() {
  const [params] = useSearchParams();
  const [ids, setIds] = useState(() => (params.get('ids') || '').split(',').filter(Boolean).slice(0, 3));
  const catalog = useAsync(() => api.listPrograms(), []);
  const [turns, setTurns] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function ask(question) {
    if (!question.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await api.askAdvisor(question, ids);
      setTurns((history) => [...history, { question, ...response }]);
      setMessage('');
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="University advisor" subtitle="Ask about your matches, admission requirements, tuition or deadlines." />
      <div className="container">
        <section className="card card-body mb-4 mx-auto" style={{ maxWidth: '48rem' }} aria-label="Advisor chat">
          {catalog.error && <ErrorState error={catalog.error} onRetry={catalog.reload} />}
          <label className="form-label" htmlFor="advisor-program">Add program context (up to three)</label>
          <select id="advisor-program" className="form-select mb-2" value=""
            disabled={busy || ids.length >= 3 || catalog.loading} onChange={(event) => setIds([...ids, event.target.value])}>
            <option value="">Choose a program</option>
            {catalog.data?.filter((program) => !ids.includes(program.id)).map((program) => (
              <option key={program.id} value={program.id}>{program.title} · {program.school?.name}</option>
            ))}
          </select>
          {ids.length > 0 && <div className="d-flex flex-wrap gap-2 mb-3">
            {ids.map((id) => (
              <button key={id} type="button" disabled={busy} className="btn btn-sm btn-outline-secondary"
                onClick={() => setIds(ids.filter((item) => item !== id))}>
                Remove {catalog.data?.find((p) => p.id === id)?.title || 'selected program'} ×
              </button>
            ))}
          </div>}
          <div className="d-flex flex-wrap gap-2 mb-3">
            {prompts.map((prompt) => <button key={prompt} type="button" disabled={busy}
              className="btn btn-sm btn-outline-primary" onClick={() => { setMessage(prompt); void ask(prompt); }}>{prompt}</button>)}
          </div>
          <div role="log" aria-label="Conversation" aria-live="polite">
            {turns.map((turn, index) => (
              <article key={index} className="border-top py-3">
                <p className="fw-semibold">{turn.question}</p>
                <p>{turn.answer}</p>
                {turn.items.map((item) => (
                  <div key={item.id} className="mb-2">
                    <Link to={'/programs/' + item.id}>{item.title}</Link>
                    {item.match && <span className="ms-2 small text-secondary">Compatibility {item.match.score}/100</span>}
                    <ul className="small mb-0">{item.facts.map((fact, i) => <li key={i}>{fact}</li>)}</ul>
                  </div>
                ))}
              </article>
            ))}
          </div>
          {busy && <LoadingState label="Checking GradBridge listings…" />}
          {error && <ErrorState error={error} />}
          <form onSubmit={(event) => { event.preventDefault(); void ask(message); }}>
            <label className="form-label" htmlFor="advisor-message">Your question</label>
            <textarea id="advisor-message" className="form-control mb-2" rows={2} maxLength={500}
              value={message} onChange={(event) => setMessage(event.target.value)} disabled={busy} required />
            <button className="btn btn-primary" disabled={busy || !message.trim()}>Ask advisor</button>
          </form>
        </section>
      </div>
    </>
  );
}
