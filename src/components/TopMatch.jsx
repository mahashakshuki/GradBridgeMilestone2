import { Link } from 'react-router-dom';
import CampusPhoto from './CampusPhoto';
import MatchScore from './MatchScore';
import ScoreRadar from './ScoreRadar';

/** Spotlight for the highest-ranked program. */
export default function TopMatch({ match }) {
  const { program } = match;
  return (
    <section className="top-match mb-4" aria-labelledby="top-match-title">
      <div className="top-match-photo"><CampusPhoto school={program.school} campus={program.catalog?.campus} /></div>
      <div className="row g-3 align-items-center p-4">
        <div className="col-12 col-lg-5">
          <p className="top-match-kicker">🏆 Your best match</p>
          <h2 id="top-match-title" className="display-6 fw-bold mb-1">{program.title}</h2>
          <p className="mb-3">{program.school?.name} · {program.city}, {program.country}</p>
          <Link to={`/programs/${program.id}`} className="btn btn-light">Explore this program</Link>
        </div>
        <div className="col-4 col-lg-2 top-match-score"><MatchScore score={match.score} size="lg" /></div>
        <div className="col-8 col-lg-5"><ScoreRadar breakdown={match.breakdown} /></div>
      </div>
    </section>
  );
}
