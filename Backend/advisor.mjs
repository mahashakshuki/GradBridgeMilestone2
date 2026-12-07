import { daysUntil, rankPrograms, scoreProgram } from '../src/utils/matching.js';
import { evaluateEligibility } from './readiness.mjs';

export function answerQuestion(message, ids, programs, profile, today = new Date()) {
  const question = message.toLowerCase();
  const reply = (answer, items = []) => ({ answer, items });
  const named = programs.filter((p) => p.title && question.includes(p.title.toLowerCase()));
  const chosen = ids.length ? ids.map((id) => programs.find((p) => p.id === id)) : named;
  if (chosen.some((program) => !program)) return reply('A selected program is no longer available.');
  const compare = /compar|difference/.test(question);
  const timing = /deadline|closing|due date/.test(question);
  const improve = /improv|requirement|missing|eligible|readiness/.test(question);
  const budget = /budget|afford|tuition|cost/.test(question);
  const explain = /why|explain|score|fit/.test(question);
  const scoreMention = /\b(?:gpa|ielts)\s*(?:of|is|=|:)?\s*-?\d|-?\d+(?:\.\d+)?\s*(?:gpa|ielts)\b/;
  const askScenario = scoreMention.test(question) || /\bwhat if\b/.test(question);
  const recommend = /recommend|which|best|match/.test(question) || askScenario;
  if (!compare && !timing && !improve && !budget && !explain && !recommend) {
    return reply('I can help with recommendations, match scores, requirements, tuition and deadlines. Select a program or ask for your top matches.');
  }
  if (compare && chosen.length < 2) return reply('Select two or three programs to compare.');
  if ((explain || improve) && !chosen.length && !recommend && !timing && !budget) {
    return reply('Select a listed program so I can look up its score and requirements.');
  }
  if (/\bwhy (?:did|does|is)\b/.test(question) && !chosen.length) {
    return reply('I could not identify that program in GradBridge. Select a listed program to explain.');
  }
  const scenario = profile ? { ...profile } : null;
  for (const [key, max] of [['gpa', 4], ['ielts', 9]]) {
    const value = question.match(new RegExp('\\b' + key + '\\s*(?:of|is|=|:)?\\s*(-?\\d+(?:\\.\\d+)?)')) ??
      question.match(new RegExp('(-?\\d+(?:\\.\\d+)?)\\s*' + key + '\\b'));
    if (!value) continue;
    if (+value[1] < 0 || +value[1] > max) return reply(`Enter a ${key.toUpperCase()} between 0 and ${max}.`);
    if (scenario) scenario[key] = +value[1];
  }
  if (askScenario && !scenario) return reply('Save your student profile before asking about a hypothetical score.');
  if (askScenario && !scoreMention.test(question)) return reply('Include a hypothetical GPA or IELTS score, such as “What if IELTS is 7.0?”');

  const tuition = (p) => typeof p.tuition === 'number' && Number.isFinite(p.tuition) && p.tuition >= 0;
  const date = (p) => daysUntil(p.deadline, today);
  const money = (n) => '$' + n.toLocaleString('en-US');
  const limit = scenario?.budget ?? null;
  let list = chosen;
  if (!list.length) {
    if (timing) list = programs.filter((p) => date(p) >= 0).sort((a, b) => date(a) - date(b));
    else if (budget) {
      if (limit === null) return reply('Set an annual tuition budget in your profile, or select a program to check its listed tuition.');
      list = programs.filter((p) => tuition(p) && p.tuition <= limit).sort((a, b) => a.tuition - b.tuition);
    } else {
      if (!scenario) return reply('Save your student profile to get personalized matches.');
      list = rankPrograms(scenario, programs, today).map((match) => match.program);
    }
  }
  if (!list.length) return reply('No active listings have the data needed for this question.');
  const items = list.slice(0, 3).map((p) => {
    const match = scenario ? scoreProgram(scenario, p, today) : null;
    const readiness = evaluateEligibility(scenario, p, today);
    const facts = [];
    if (compare || budget) facts.push(tuition(p) ? `Annual tuition: ${money(p.tuition)} USD.` : 'Annual tuition is unavailable.');
    if (compare || timing) facts.push(Number.isFinite(date(p)) ? `Listed deadline: ${p.deadline}.` : 'Application deadline is unavailable.');
    if (improve || compare) facts.push(...readiness.criteria.filter((c) => c.kind === 'admission').map((c) => c.reason));
    if (improve) facts.push(...readiness.actions.slice(0, 2).map((action) => action.text));
    if (!facts.length || explain) {
      if (match) facts.push(...match.reasons.slice(0, 2), ...match.gaps.slice(0, 2));
      else facts.push('Save a student profile to see your personal match breakdown.');
    }
    return { id: p.id, title: p.title, match, facts };
  });
  return reply(askScenario ? 'Here are the listings using your hypothetical scores.' : 'Here’s what the current GradBridge listings show.', items);
}
