import { WEIGHTS, daysUntil } from '../src/utils/matching.js';

// Readiness uses the existing weights except location (a preference), with binary
// checks. Unknown evidence contributes neither earned nor possible points.
export function evaluateEligibility(profile = {}, program = {}, today = new Date()) {
  profile = profile || {};
  program = program || {};
  const numeric = (value, min, max, integer = false) => {
    if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value.trim()))) return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
  };
  const field = (value) => typeof value === 'string' && value.trim() ? value.trim() : null;
  const amount = (n) => Number(n.toFixed(2)).toString();
  const money = (n) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const criteria = [];
  const add = (key, label, kind, status, reason, action = null, current = null, required = null) => {
    criteria.push({ key, label, kind, status, reason, action, current, required, weight: WEIGHTS[key] });
  };

  const gpa = numeric(profile.gpa, 0, 4);
  const minimum = numeric(program.minGpa, 0, 4);
  if (minimum === null) add('gpa', 'GPA', 'admission', 'unknown', 'Minimum GPA is unavailable or invalid.', 'Confirm the minimum GPA with the school.', gpa);
  else if (gpa === null) add('gpa', 'GPA', 'admission', 'unknown', `Minimum GPA: ${minimum}/4. Your valid GPA is not listed.`, 'Add your GPA on the 4.0 scale.', null, minimum);
  else if (gpa >= minimum) add('gpa', 'GPA', 'admission', 'met', `Your GPA ${gpa} meets the minimum of ${minimum}/4.`, null, gpa, minimum);
  else add('gpa', 'GPA', 'admission', 'not_met', `GPA requirement: ${minimum}; current GPA: ${gpa}.`, `Improve your GPA by ${amount(minimum - gpa)} or ask about alternative entry routes.`, gpa, minimum);

  const req = program.languageReq;
  const scores = { IELTS: numeric(profile.ielts, 0, 9), TOEFL: numeric(profile.toefl, 0, 120, true) };
  if (req === null) {
    add('language', 'English-language test', 'admission', 'met', 'The listing explicitly states that an English test is not required.', null, scores);
  } else {
    const limits = { IELTS: numeric(req?.ielts, 4, 9), TOEFL: numeric(req?.toefl, 0, 120, true) };
    const listed = Object.keys(limits).filter((test) => limits[test] !== null);
    const submitted = listed.filter((test) => scores[test] !== null);
    const passed = submitted.find((test) => scores[test] >= limits[test]);
    const requirements = listed.map((test) => `${test} ${limits[test]}`).join(' or ');
    if (!listed.length) add('language', 'English-language test', 'admission', 'unknown', 'English test requirements are unavailable or invalid.', 'Confirm accepted tests and scores with the school.', scores, limits);
    else if (passed) add('language', 'English-language test', 'admission', 'met', `Your ${passed} score of ${scores[passed]} meets the listed minimum of ${limits[passed]}.`, null, scores, limits);
    else if (!submitted.length) add('language', 'English-language test', 'admission', 'unknown', `Listed requirement: ${requirements}. No valid accepted test score is recorded.`, `Add a valid score or arrange an accepted test (${requirements}).`, scores, limits);
    else if (listed.length !== Object.keys(limits).length) add('language', 'English-language test', 'admission', 'unknown', `Your submitted score is below the known requirement (${requirements}); other accepted-test information is incomplete.`, 'Confirm the full English-language requirements with the school.', scores, limits);
    else {
      const actions = submitted.map((test) => `${test} requirement: ${limits[test]}; current score: ${scores[test]}; improve by ${amount(limits[test] - scores[test])}.`);
      add('language', 'English-language test', 'admission', 'not_met', `No recorded accepted test meets ${requirements}.`, actions.join(' ') + ' An alternative accepted test or waiver may also be possible.', scores, limits);
    }
  }

  const budget = numeric(profile.budget, 0, 200000);
  const tuition = numeric(program.tuition, 0, 100000);
  if (tuition === null) add('budget', 'Budget', 'planning', 'unknown', 'Annual tuition is unavailable or invalid.', 'Confirm annual tuition and funding options with the school.', budget);
  else if (budget === null) add('budget', 'Budget', 'planning', 'unknown', `Annual tuition is ${money(tuition)}; your annual budget is not listed.`, 'Add your annual tuition budget in USD.', null, tuition);
  else if (budget >= tuition) add('budget', 'Budget', 'planning', 'met', `Annual tuition of ${money(tuition)} is within your ${money(budget)} budget.`, null, budget, tuition);
  else add('budget', 'Budget', 'planning', 'not_met', `Annual tuition is ${money(tuition)}; your budget is ${money(budget)}.`, `Find at least ${money(tuition - budget)} per year in additional funding or scholarships.`, budget, tuition);

  const major = field(profile.major);
  const programField = field(program.field);
  if (!major || !programField) add('field', 'Field fit', 'planning', 'unknown', 'Your major or the program field is missing.', 'Complete your major and confirm the program field.', major, programField);
  else if (major.toLowerCase() === programField.toLowerCase()) add('field', 'Field fit', 'planning', 'met', `Your major (${major}) matches the program field.`, null, major, programField);
  else add('field', 'Field fit', 'planning', 'not_met', `Your major (${major}) differs from the program field (${programField}); this is a fit indicator, not a formal rejection.`, 'Ask the school whether related degrees, prerequisites or bridging courses are accepted.', major, programField);

  const days = daysUntil(program.deadline, today);
  if (!Number.isFinite(days)) add('deadline', 'Application timing', 'admission', 'unknown', 'The application deadline is unavailable or invalid.', 'Confirm the deadline and intake with the school.');
  else if (days < 0) add('deadline', 'Application timing', 'admission', 'not_met', `The listed deadline (${program.deadline}) has passed.`, 'Ask about the next intake or late applications.', days, program.deadline);
  else add('deadline', 'Application timing', 'admission', 'met', days === 0 ? 'The listed application deadline is today (UTC date).' : `${days} days remain until the listed deadline.`, days < 30 ? 'Prepare and submit the application promptly; verify the exact closing time with the school.' : null, days, program.deadline);

  const known = criteria.filter((c) => c.status !== 'unknown');
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const knownWeight = known.reduce((sum, c) => sum + c.weight, 0);
  const metWeight = known.filter((c) => c.status === 'met').reduce((sum, c) => sum + c.weight, 0);
  const order = ['deadline', 'language', 'gpa', 'field', 'budget'];
  const priority = (c) => c.status === 'not_met' ? 0 : c.status === 'unknown' ? 1 : 2;
  const actions = criteria.filter((c) => c.action).sort((a, b) => priority(a) - priority(b) || order.indexOf(a.key) - order.indexOf(b.key))
    .map(({ key, status, action }) => ({ criterion: key, status, text: action }));
  return {
    score: knownWeight ? Math.round(100 * metWeight / knownWeight) : null,
    coverage: Math.round(100 * knownWeight / totalWeight),
    criteria,
    gaps: criteria.filter((c) => c.status === 'not_met'),
    explanations: criteria.map((c) => c.reason),
    actions,
    evaluatedOn: today.toISOString().slice(0, 10),
    disclaimer: 'Readiness is a weighted decision aid based on listed evidence, not an admission probability or guarantee. Field fit and budget are planning checks; verify formal requirements with the school.',
  };
}
