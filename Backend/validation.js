class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function check(condition, field) {
  if (!condition) throw new HttpError(400, `Invalid ${field}.`);
}

function object(value, field = 'request body') {
  check(value && typeof value === 'object' && !Array.isArray(value), field);
  return value;
}

function text(value, field, min = 1, max = 120) {
  check(typeof value === 'string' && !value.includes('\0'), field);
  const result = value.trim();
  check(result.length >= min && result.length <= max, field);
  return result;
}

function number(value, field, min, max, optional = false, integer = false) {
  if (optional && (value == null || value === '')) return null;
  check(typeof value === 'number' || (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value)), field);
  const result = Number(value);
  check(Number.isFinite(result) && result >= min && result <= max && (!integer || Number.isInteger(result)), field);
  return result;
}

function list(value, field, min = 0) {
  check(Array.isArray(value) && value.length >= min && value.length <= 50, field);
  return [...new Set(value.map((entry) => text(entry, field, 1, 80)))];
}

function credentials(body, registering = false) {
  object(body);
  const email = text(body.email, 'email', 3, 254).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'email');
  const { password } = body;
  check(typeof password === 'string' && password.length > 0 && Buffer.byteLength(password) <= 72, 'password');
  if (!registering) return { email, password };
  check(password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password), 'password');
  check(['student', 'school'].includes(body.role), 'role');
  const name = text(body.name, 'name', 2);
  const schoolName = body.role === 'school' ? text(body.schoolName, 'school name', 3) : null;
  return { email, password, name, role: body.role, schoolName };
}

function program(body) {
  object(body);
  const deadline = text(body.deadline, 'deadline', 10, 10);
  const date = new Date(deadline + 'T00:00:00Z');
  check(/^\d{4}-\d{2}-\d{2}$/.test(deadline) && Number.isFinite(+date)
    && date.toISOString().slice(0, 10) === deadline
    && deadline >= new Date().toISOString().slice(0, 10), 'deadline');
  const language = body.languageReq == null ? null : object(body.languageReq, 'language requirement');
  check(['MSc', 'MA', 'MEng', 'MBA', 'MPH', 'MRes'].includes(body.degreeType), 'degree type');
  return {
    title: text(body.title, 'title', 5, 100),
    field: text(body.field, 'field', 1, 80),
    degreeType: body.degreeType,
    country: text(body.country, 'country', 1, 80),
    city: text(body.city, 'city'),
    tuition: number(body.tuition, 'tuition', 0, 100000),
    minGpa: number(body.minGpa, 'minimum GPA', 0, 4),
    languageReq: language && {
      ielts: number(language.ielts, 'minimum IELTS', 4, 9),
      toefl: number(language.toefl, 'minimum TOEFL', 0, 120, false, true),
    },
    deadline,
    durationMonths: number(body.durationMonths, 'duration', 6, 48, false, true),
    tags: list(body.tags, 'tags'),
    description: text(body.description, 'description', 40, 800),
  };
}

function profile(body) {
  object(body);
  return {
    major: text(body.major, 'major', 1, 80),
    gpa: number(body.gpa, 'GPA', 0, 4),
    ielts: number(body.ielts, 'IELTS', 0, 9, true),
    toefl: number(body.toefl, 'TOEFL', 0, 120, true, true),
    interests: list(body.interests, 'interests', 1),
    preferredCountries: list(body.preferredCountries, 'preferred countries'),
    budget: number(body.budget, 'budget', 0, 200000, true),
  };
}

function inquiry(body) {
  object(body);
  const { topic } = body;
  check(['Admission requirements', 'Scholarships and funding', 'Application deadline', 'Course content', 'Other'].includes(topic), 'topic');
  return { topic, subject: text(body.subject, 'subject', 5, 120), message: text(body.message, 'message', 30, 1000) };
}

function id(value) {
  check(typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value), 'ID');
  return value;
}

module.exports = { HttpError, object, text, credentials, program, profile, inquiry, id };
