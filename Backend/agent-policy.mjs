import { scoreProgram } from '../src/utils/matching.js';
import { evaluateEligibility } from './readiness.mjs';

export function eligible(profile, program, constraints, today = new Date()) {
  if (!profile || !program || program.optedIn !== true || program.demoCatalog || program.catalog) return false;
  if (typeof profile.budget !== 'number' || !Number.isFinite(profile.budget)) return false;
  if (typeof program.tuition !== 'number' || !Number.isFinite(program.tuition) || program.tuition < 0 ||
      program.tuition > Math.min(profile.budget, constraints.budget)) return false;
  if (profile.preferredCountries?.length && !profile.preferredCountries.includes(program.country)) return false;
  const readiness = evaluateEligibility(profile, program, today);
  return readiness.coverage === 100 && readiness.criteria.every(c => c.status === 'met') &&
    scoreProgram(profile, program, today).score >= constraints.minimum;
}

export function candidateList(profile, programs, constraints, today = new Date()) {
  return programs.filter(p => eligible(profile, p, constraints, today))
    .map(p => ({ id: p.id, score: scoreProgram(profile, p, today).score, tuition: p.tuition }))
    .sort((a,b) => b.score-a.score || a.tuition-b.tuition || a.id.localeCompare(b.id)).slice(0, 12);
}
