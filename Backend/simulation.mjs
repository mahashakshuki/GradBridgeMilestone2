import { rankPrograms } from '../src/utils/matching.js';
import { evaluateEligibility } from './readiness.mjs';

function admissionStatus(result) {
  const checks = result.criteria.filter((criterion) => criterion.kind === 'admission');
  if (checks.some((criterion) => criterion.status === 'not_met')) return 'not_met';
  return checks.every((criterion) => criterion.status === 'met') ? 'met' : 'unknown';
}

export function simulateMatches(profile, changes, programs, today = new Date()) {
  const scenario = { ...profile, ...changes };
  const before = new Map(rankPrograms(profile, programs, today).map((match, index) => [
    match.program.id,
    { score: match.score, rank: index + 1 },
  ]));
  return rankPrograms(scenario, programs, today).map((match, index) => {
    const baseline = evaluateEligibility(profile, match.program, today);
    const simulated = evaluateEligibility(scenario, match.program, today);
    const changedCriteria = simulated.criteria.filter((criterion, i) => (
      criterion.status !== baseline.criteria[i].status
    )).map((criterion) => ({
      ...criterion,
      previousStatus: baseline.criteria.find(({ key }) => key === criterion.key).status,
    }));
    return {
      ...match,
      oldScore: before.get(match.program.id).score,
      oldRank: before.get(match.program.id).rank,
      newRank: index + 1,
      changedCriteria,
      admissionBefore: admissionStatus(baseline),
      admissionAfter: admissionStatus(simulated),
      readiness: { baseline, simulated },
    };
  });
}
