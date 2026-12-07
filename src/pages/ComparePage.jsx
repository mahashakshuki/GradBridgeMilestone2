import { Link, useSearchParams } from 'react-router-dom';
import DeadlineText from '../components/DeadlineText';
import PageHeader from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/StatusViews';
import { api } from '../services/api';
import { daysUntil } from '../utils/matching';
import { formatMoney } from '../utils/format';
import { useAsync } from '../utils/useAsync';

const criteria = { field: 'Field', gpa: 'GPA', language: 'English', location: 'Location', budget: 'Budget', deadline: 'Deadline' };
const number = (value, format = (n) => n) => Number.isFinite(value) ? format(value) : 'Unknown';

function language(requirements) {
  if (requirements === null) return 'No test required';
  const tests = [['IELTS', requirements?.ielts], ['TOEFL', requirements?.toefl]];
  return tests.filter(([, value]) => Number.isFinite(value)).map(([name, value]) => name + ' ' + value).join(' or ') || 'Unknown';
}

export default function ComparePage() {
  const [params] = useSearchParams();
  const ids = params.get('ids') || '';
  const { data, loading, error, reload } = useAsync(() => ids ? api.comparePrograms(ids.split(',')) : Promise.resolve(null), [ids]);
  function highlight(item, pick, best, label) {
    const values = data.items.map(pick).filter(Number.isFinite);
    return values.length > 1 && new Set(values).size > 1 && pick(item) === best(...values) ? (
      <span className="badge text-bg-light border ms-2">{label}</span>
    ) : null;
  }
  const cost = (item) => item.program.tuition;
  const deadline = (item) => {
    const days = daysUntil(item.program.deadline);
    return days >= 0 ? days : NaN;
  };
  const fit = (item) => item.match?.score;
  const rows = [
    ['University', ({ program }) => program.school?.name],
    ['Country', ({ program }) => program.country],
    ['Field', ({ program }) => program.field],
    ['Listed tuition', (item) => item.program.catalog?.tuitionNote ?? <>{number(cost(item), (value) => formatMoney(value) + ' USD/year')}{highlight(item, cost, Math.min, 'Lowest annual USD tuition')}</>],
    ['Duration', ({ program }) => number(program.durationMonths, (n) => n + ' months')],
    ['Minimum GPA', ({ program }) => number(program.minGpa)],
    ['English requirement', ({ program }) => language(program.languageReq)],
    ['Deadline', (item) => <><DeadlineText deadline={item.program.deadline} />{highlight(item, deadline, Math.min, 'Soonest upcoming')}</>],
    ['Compatibility', (item) => item.match ? <>{fit(item)}/100{highlight(item, fit, Math.max, 'Highest fit')}</> : 'Profile needed'],
    ...Object.entries(criteria).map(([key, label]) => [
      label + ' points', ({ match }) => match ? match.breakdown[key] + '/' + data.weights[key] : '—',
    ]),
    ['Strengths', ({ match }) => match?.reasons.slice(0, 2).join(' ') || '—'],
    ['Trade-offs', ({ match }) => match?.gaps.slice(0, 2).join(' ') || '—'],
  ];
  return (
    <>
      <PageHeader title="Compare programs" />
      <div className="container">
        {loading ? <LoadingState label="Loading comparison…" /> : error ? <ErrorState error={error} onRetry={reload} /> :
          !data ? <EmptyState title="Choose programs to compare" message="Select two or three programs from Programs or Saved." actionTo="/programs" actionLabel="Browse programs" /> :
            <>
              <div className="table-responsive" tabIndex={0} role="region" aria-label="Program comparison">
                <table className="table table-striped align-middle">
                  <caption className="visually-hidden">Program facts and compatibility points</caption>
                  <thead><tr><th scope="col">Criterion</th>
                    {data.items.map(({ program }) => (
                      <th scope="col" key={program.id} className="comparison-column"><Link to={'/programs/' + program.id}>{program.title}</Link></th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {rows.map(([label, render]) => (
                      <tr key={label}>
                        <th scope="row">{label}</th>
                        {data.items.map((item) => <td key={item.program.id}>{render(item) ?? 'Unknown'}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Link className="btn btn-outline-primary me-2" to="/programs">Change selection</Link>
              <Link className="btn btn-outline-primary" to={'/advisor?ids=' + ids}>Ask about these programs</Link>
            </>}
      </div>
    </>
  );
}
