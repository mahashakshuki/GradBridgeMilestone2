import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FormAlert } from '../components/StatusViews';
import GlobeHero from '../components/GlobeHero';
import PhotoMarquee from '../components/PhotoMarquee';

const STEPS = [
  { icon: '📝', title: 'Build your profile once', text: 'Enter your major, GPA, English score, interests, countries and budget, or upload your CV to pre-fill them.' },
  { icon: '🎯', title: 'See ranked, explained matches', text: 'Every program gets a score out of 100 with the reasons it fits and the gaps you still need to close.' },
  { icon: '🔁', title: 'Try “what if”', text: 'Change your GPA or add an IELTS score and watch the ranking update instantly.' },
  { icon: '✉️', title: 'Save and contact schools', text: 'Keep a shortlist with deadlines and send an inquiry to the school without leaving the platform.' },
];

export default function LandingPage() {
  const { user, profile } = useAuth();
  const { state } = useLocation();

  const primaryCta = !user
    ? { to: '/register', label: 'Create a free student profile' }
    : user.role === 'student'
      ? { to: '/matches', label: 'See my matches' }
      : { to: '/school', label: 'Go to school dashboard' };

  return (
    <>
      <div className="container">{state?.message && <FormAlert type="info">{state.message}</FormAlert>}</div>
      <GlobeHero key={profile ? 'mine' : 'sample'} cta={primaryCta} profile={profile} />

      <PhotoMarquee />

      <section className="container py-5 reveal" aria-labelledby="how-heading">
        <h2 id="how-heading" className="h3 text-center mb-4">How it works</h2>
        <div className="row g-4">
          {STEPS.map((s, i) => (
            <div className="col-12 col-sm-6 col-lg-3" key={s.title}>
              <div className="card h-100 border-0 step-card">
                <div className="card-body">
                  <span className="step-number" aria-hidden="true">{i + 1}</span>
                  <div className="step-icon mb-3" aria-hidden="true">{s.icon}</div>
                  <h3 className="h6">{s.title}</h3>
                  <p className="small text-secondary mb-0">{s.text}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container pb-4 reveal" aria-labelledby="schools-heading">
        <div className="p-4 p-md-5 rounded-4 school-cta d-flex flex-column flex-md-row gap-3 align-items-md-center justify-content-between">
          <div>
            <h2 id="schools-heading" className="h4">Are you a graduate school?</h2>
            <p className="mb-0">List your programs, keep requirements up to date and answer inquiries from students who already fit.</p>
          </div>
          <Link to="/register?role=school" className="btn btn-light flex-shrink-0">Register your school</Link>
        </div>
      </section>
    </>
  );
}
