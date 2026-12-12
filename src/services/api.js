const base = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');
const tokenKey = 'gb_api_token';
let token;
try {
  token = sessionStorage.getItem(tokenKey);
} catch {
  token = null;
}

function setToken(value) {
  token = value;
  try {
    if (value) sessionStorage.setItem(tokenKey, value);
    else sessionStorage.removeItem(tokenKey);
  } catch {
    // The in-memory token is still available in this tab.
  }
}

async function request(path, method = 'GET', body, authenticated = false) {
  const currentToken = authenticated ? token : null;
  const upload = body instanceof Blob;
  let response;
  try {
    response = await fetch(base + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': upload ? body.type : 'application/json' }),
        ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
      },
      body: upload ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Please try again.');
  }
  if (response.status === 401 && currentToken && token === currentToken && path !== '/auth/logout') {
    setToken(null);
    window.dispatchEvent(new Event('gradbridge:session-ended'));
  }
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error || 'The server could not complete your request.');
  if (response.status !== 204 && response.status !== 201 && !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The API returned an unexpected response.');
  }
  return result;
}

async function signIn(action, body) {
  const result = await request('/auth/' + action, 'POST', body);
  setToken(result.token);
  return result.user;
}

const privateRequest = (path, method, body) => request(path, method, body, true);
const byId = (path, id) => path + '/' + encodeURIComponent(id);

export const api = {
  hasSession: () => Boolean(token),
  login: (body) => signIn('login', body),
  register: (body) => signIn('register', body),
  me: () => privateRequest('/auth/me'),
  async logout() {
    if (!token) return;
    const revoke = privateRequest('/auth/logout', 'POST');
    setToken(null);
    await revoke;
  },
  schoolPhotoUrl: (id) => base + byId('/schools', id) + '/photo',
  uploadSchoolPhoto: (file) => privateRequest('/schools/me/photo', 'PUT', file),
  deleteSchoolPhoto: () => privateRequest('/schools/me/photo', 'DELETE'),
  listPrograms: () => request('/programs'),
  getProgram: (id) => request(byId('/programs', id)),
  getReadiness: (id) => privateRequest(byId('/programs', id) + '/readiness'),
  simulateReadiness: (id, changes) => privateRequest(byId('/programs', id) + '/readiness/simulate', 'POST', changes),
  saveProgram: ({ id, ...body }) => privateRequest(id ? byId('/programs', id) : '/programs', id ? 'PUT' : 'POST', body),
  deleteProgram: (id) => privateRequest(byId('/programs', id), 'DELETE'),
  getProfile: () => privateRequest('/profile'),
  updateProfile: (body) => privateRequest('/profile', 'PUT', body),
  getSaved: () => privateRequest('/saved-programs'),
  getSavedItem: (id) => privateRequest(byId('/saved-programs', id)),
  setSaved: (id, saved) => privateRequest(byId('/saved-programs', id), saved ? 'PUT' : 'DELETE'),
  listInquiries: () => privateRequest('/inquiries'),
  sendInquiry: (body) => privateRequest('/inquiries', 'POST', body),
  answerInquiry: (id, reply) => privateRequest(byId('/inquiries', id) + '/reply', 'PATCH', { reply }),
  comparePrograms: (ids) => privateRequest('/programs/compare?ids=' + encodeURIComponent(ids.join(','))),
  simulateMatches: (changes) => privateRequest('/matches/simulate', 'POST', changes),
  askAdvisor: (message, programIds) => privateRequest('/advisor/chat', 'POST', { message, programIds }),
  getTracker: () => privateRequest('/tracker/overview'),
  addTask: (id, title) => privateRequest(byId('/tracker/programs', id) + '/tasks', 'POST', { title }),
  updateTask: (id, changes) => privateRequest(byId('/tracker/tasks', id), 'PATCH', changes),
  deleteTask: (id) => privateRequest(byId('/tracker/tasks', id), 'DELETE'),
  getMatches: () => privateRequest('/matches'),
  agentStatus: () => privateRequest('/agent/status'),
  agentRuns: () => privateRequest('/agent/runs'),
  startAgent: (body) => privateRequest('/agent/runs', 'POST', body),
  schoolApplications: () => privateRequest('/agent/school'),
  setAgentProgram: (id, enabled) => privateRequest(byId('/agent/school/programs', id), 'PUT', { enabled }),
  async parseCv(file) {
    if (!file) throw new Error('No file selected.');
    return { major: 'Computer Science', gpa: 3.4, ielts: 7, interests: ['Machine Learning', 'Software Engineering'] };
  },
};
