import { Link, useParams } from 'react-router-dom';
import { isDemoSchool } from '../data/campuses';
import CampusPhoto from '../components/CampusPhoto';
import DeadlineText from '../components/DeadlineText';
import FitDetails from '../components/FitDetails';
import ReadinessPanel from '../components/ReadinessPanel';
import MatchScore from '../components/MatchScore';
import SaveButton from '../components/SaveButton';
import { EmptyState, ErrorState, LoadingState } from '../components/StatusViews';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { buildExplanation, scoreProgram } from '../utils/matching';
import { formatDate, formatMoney } from '../utils/format';
import { useAsync } from '../utils/useAsync';

export default function ProgramDetailsPage() {
  const { id } = useParams();
  const { user, profile } = useAuth();
  const { data: program, loading, error, reload } = useAsync(() => api.getProgram(id), [id]);

  if (loading) return <div className="container"><LoadingState label="Loading program…" /></div>;
  if (error?.message === 'NOT_FOUND') {
    return (
      <div className="container py-5">
        <EmptyState icon="🗂️" title="Program not found" message="It may have been removed by the school." actionLabel="Back to programs" actionTo="/programs" />
      </div>
    );
  }
  if (error) return <div className="container py-5"><ErrorState error={error} onRetry={reload} /></div>;

  const match = user?.role === 'student' && profile ? scoreProgram(profile, program) : null;
  const req = program.languageReq;
  const catalog = program.catalog;

  return (
    <div className="container py-4">
      <nav aria-label="Breadcrumb">
        <ol className="breadcrumb small">
          <li className="breadcrumb-item"><Link to="/programs">Programs</Link></li>
          <li className="breadcrumb-item active" aria-current="page">{program.title}</li>
        </ol>
      </nav>

      <div className="row g-4">
        <div className="col-12 col-lg-8">
          <div className="mb-3">
            <CampusPhoto school={program.school} campus={catalog?.campus} variant="detail" />
          </div>
          <p className="text-secondary mb-1">{program.school?.name}</p>
          {catalog ? <span className="badge text-bg-light border mb-1">Official university source</span> :
            isDemoSchool(program.school?.name) && <span className="badge text-bg-light border mb-1">Demo listing</span>}
          <h1 className="h2">{program.title}</h1>
          <p className="text-secondary">
            {program.degreeType} · {program.city}, {program.country}
            {Number.isFinite(program.durationMonths) && <> · {program.durationMonths} months</>}
          </p>
          <div className="d-flex flex-wrap gap-1 mb-3">
            {(program.tags || []).map((t) => <span key={t} className="badge rounded-pill text-bg-light border">{t}</span>)}
          </div>
          <p>{program.description}</p>
          {catalog && <p className="small text-secondary">
            {catalog.intake} intake · Source checked {formatDate(catalog.checkedOn)}
          </p>}

          <h2 className="h5 mt-4">Entry requirements</h2>
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <tbody>
                <tr><th scope="row" className="w-50">Minimum GPA (4.0 scale)</th><td>{Number.isFinite(program.minGpa) ? program.minGpa.toFixed(1) : 'Unknown'}</td></tr>
                <tr><th scope="row">English test</th><td>{req ? [req.ielts != null && `IELTS ${req.ielts}`, req.toefl != null && `TOEFL iBT ${req.toefl}`].filter(Boolean).join(' or ') || 'Unknown' : req === null ? 'Not required' : catalog ? 'See official requirements' : 'Unknown'}</td></tr>
                <tr><th scope="row">{catalog ? 'Published tuition' : 'Tuition per year'}</th><td>
                  {catalog?.tuitionNote ?? (Number.isFinite(program.tuition) ? formatMoney(program.tuition) : 'Unknown')}
                  {catalog?.tuitionUrl && <> <a href={catalog.tuitionUrl}>Tuition source</a></>}
                </td></tr>
                <tr><th scope="row">Application deadline</th><td>
                  <DeadlineText deadline={program.deadline} />
                  {catalog?.deadlineNote && <div className="small text-secondary">{catalog.deadlineNote}</div>}
                </td></tr>
              </tbody>
            </table>
          </div>

          {catalog?.requirements && <p className="small">{catalog.requirements}</p>}
          {user?.role === 'student' && <ReadinessPanel key={user.id + ':' + program.id} programId={program.id} profile={profile} />}

          {match && (
            <section className="card mt-4" aria-labelledby="fit-heading">
              <div className="card-body">
                <h2 id="fit-heading" className="h5">Your fit</h2>
                <p className="small fst-italic text-secondary">
                  {buildExplanation({ program, ...match })}

                </p>
                <FitDetails reasons={match.reasons} gaps={match.gaps} />
              </div>
            </section>
          )}
        </div>

        <aside className="col-12 col-lg-4">
          <div className="card shadow-sm sticky-panel">
            <div className="card-body">
              {match ? (
                <div className="d-flex justify-content-center mb-3"><MatchScore score={match.score} size="lg" /></div>
              ) : user?.role !== 'school' && (
                <p className="small text-secondary">
                  {user ? <><Link to="/profile">Complete your profile</Link> to see your match score.</> : <><Link to="/login" state={{ from: `/programs/${id}` }}>Log in</Link> to see your match score.</>}
                </p>
              )}
              <div className="d-grid gap-2">
                {program.demoCatalog && user?.role !== 'school' && (
                  <p className="small text-secondary mb-0">This is a demo listing with no admissions team, so it can’t receive inquiries.</p>
                )}
                {catalog ? <a href={catalog.url} className="btn btn-primary">Official program page</a> : !program.demoCatalog && user?.role !== 'school' && (
                  <Link to={`/programs/${program.id}/inquire`} className="btn btn-primary">Contact the school</Link>
                )}
                <SaveButton program={program} size="md" />
                {user?.role === 'student' && (
                  <>
                    <Link to={`/what-if?program=${program.id}`} className="btn btn-outline-primary">Try “what if” for this program</Link>
                    <Link to={`/advisor?ids=${program.id}`} className="btn btn-outline-primary">Ask the advisor</Link>
                  </>
                )}
              </div>

            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
