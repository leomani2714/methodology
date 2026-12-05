// Flowboard Pro — local-first project workspace
const $ = id => document.getElementById(id);
const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const ord = { H: 0, M: 1, L: 2 };
const dateNow = new Date();
const today = new Date(dateNow.getTime() - dateNow.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const formatDate = date => new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'long', day: 'numeric' }).format(dateNow);
const say = message => { $('msg').textContent = message || '' };
const B = (n, h, cols, options = {}) => ({ t: 'b', n, h, cols, ...options });
const G = (n, h, ph, loop) => ({ t: 'g', n, h, ph, loop });
const C = {
  kanban: B('Kanban', 'Continuous flow. Pull work to the right and respect the WIP limit.', ['To do', 'In progress', 'Done'], { wip: { 1: 3 } }),
  scrum: B('Scrum', 'Timeboxed sprints. Pull stories from the backlog, then complete the sprint to log velocity.', ['To do', 'Doing', 'Done'], { sprint: 1, pts: 1 }),
  scrumban: B('Scrumban', 'Kanban flow with a ready queue and a review step.', ['Backlog', 'Ready', 'In progress', 'Review', 'Done'], { wip: { 2: 3, 3: 2 } }),
  lean: B('Lean Startup', 'Build, measure, learn. Keep experiments small.', ['Ideas', 'Build', 'Measure', 'Learn'], { wip: { 1: 2 } }),
  xp: B('Extreme Programming', 'Small releases, pair programming and test-first development.', ['Stories', 'Pairing', 'Testing', 'Released'], { pts: 1 }),
  devops: B('DevOps', 'Plan-to-operate loop. Keep every change flowing to production.', ['Plan', 'Code', 'Build & test', 'Release', 'Operate'], { wip: { 1: 4 } }),
  waterfall: G('Waterfall', 'Strict sequence. A phase unlocks when the previous one is complete.', ['Requirements', 'Design', 'Implementation', 'Testing', 'Deployment']),
  vmodel: G('V-Model', 'Every build phase is paired with a matching test phase.', ['Requirements', 'System design', 'Architecture', 'Module design', 'Coding', 'Unit testing', 'Integration testing', 'Acceptance testing']),
  prince2: G('PRINCE2', 'Stage-gated governance with a clear closure.', ['Starting up', 'Initiating', 'Controlling a stage', 'Managing delivery', 'Stage boundary', 'Closing']),
  rad: G('RAD', 'Rapid prototyping with heavy user involvement.', ['Requirements planning', 'User design', 'Construction', 'Cutover']),
  spiral: G('Spiral', 'Risk-driven loops. Finish a cycle, then start the next.', ['Planning', 'Risk analysis', 'Engineering', 'Evaluation'], 1),
  dmaic: G('Six Sigma DMAIC', 'Data-driven improvement. Repeat the cycle to keep improving.', ['Define', 'Measure', 'Analyze', 'Improve', 'Control'], 1)
};
const symbols = { ov: '⌂', kanban: '▦', scrum: '◷', scrumban: '▤', lean: '✳', xp: '⌘', devops: '⇄', waterfall: '▥', vmodel: '⌑', prince2: '◈', rad: '◉', spiral: '⟳', dmaic: '⌁' };
function seedK(key) {
  const config = C[key], gated = config.t === 'g';
  return {
    n: 1, vel: [], tasks: [
      { id: uid(), t: gated ? 'Kick-off checklist' : 'Define scope', st: 0, pr: 'H', p: 3, d: false },
      { id: uid(), t: gated ? 'Review deliverables' : 'Prototype first feature', st: gated ? 1 : (config.sprint ? -1 : 0), pr: 'M', p: 5, d: false }
    ]
  };
}
function isValidTask(task, config) {
  return task && typeof task === 'object' && typeof task.id === 'string' && task.id.length < 100 && typeof task.t === 'string' && task.t.trim().length > 0 && task.t.length <= 80 && ['H', 'M', 'L'].includes(task.pr) && Number.isInteger(task.st) && (config.t === 'g' ? task.st >= 0 && task.st < config.ph.length : task.st >= -1 && task.st < config.cols.length) && Number.isFinite(Number(task.p)) && Number(task.p) >= 0 && typeof task.d === 'boolean' && (task.assignee === undefined || (typeof task.assignee === 'string' && task.assignee.length <= 120)) && (task.due === undefined || (typeof task.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.due)));
}
function normalizeState(value) {
  const state = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const data = state.d && typeof state.d === 'object' && !Array.isArray(state.d) ? state.d : {};
  const units = Array.isArray(state.units) ? state.units.filter(unit => unit && typeof unit.id === 'string' && typeof unit.name === 'string').map(unit => ({
    id: unit.id, name: unit.name.slice(0, 80), leader: typeof unit.leader === 'string' ? unit.leader.slice(0, 120) : ''
  })) : [];
  const teams = Array.isArray(state.teams) ? state.teams.filter(team => team && typeof team.id === 'string' && typeof team.name === 'string').map(team => ({
    id: team.id, name: team.name.slice(0, 80), unitId: typeof team.unitId === 'string' ? team.unitId : '', lead: typeof team.lead === 'string' ? team.lead.slice(0, 120) : ''
  })) : [];
  const members = Array.isArray(state.members) ? state.members.filter(member => member && typeof member.id === 'string' && typeof member.name === 'string').map(member => ({
    id: member.id,
    name: member.name.slice(0, 120),
    email: typeof member.email === 'string' ? member.email.slice(0, 160) : '',
    role: ['admin', 'manager', 'member', 'viewer'].includes(member.role) ? member.role : 'member',
    manager: typeof member.manager === 'string' ? member.manager.slice(0, 120) : '',
    unitId: typeof member.unitId === 'string' ? member.unitId : '',
    teamId: typeof member.teamId === 'string' ? member.teamId : '',
    capacity: Number.isFinite(Number(member.capacity)) && Number(member.capacity) > 0 ? Number(member.capacity) : 40
  })) : [];
  Object.keys(C).forEach(key => {
    const config = C[key], saved = data[key];
    if (!saved || typeof saved !== 'object' || !Array.isArray(saved.tasks)) { data[key] = seedK(key); return; }
    saved.tasks = saved.tasks.filter(task => isValidTask(task, config));
    saved.n = Number.isInteger(saved.n) && saved.n > 0 ? saved.n : 1;
    saved.vel = Array.isArray(saved.vel) ? saved.vel.filter(value => Number.isFinite(value) && value >= 0) : [];
    data[key] = saved;
  });
  let projects = Array.isArray(state.projects) ? state.projects.filter(project => project && typeof project.id === 'string' && typeof project.name === 'string' && Object.prototype.hasOwnProperty.call(C, project.method)).map(project => ({
    id: project.id,
    name: project.name.slice(0, 60),
    method: project.method,
    unitId: typeof project.unitId === 'string' ? project.unitId : '',
    teamId: typeof project.teamId === 'string' ? project.teamId : '',
    owner: typeof project.owner === 'string' ? project.owner.slice(0, 120) : '',
    d: normalizeProjectData(project.d)
  })) : [];
  if (!projects.length) {
    projects = [{ id: uid(), name: 'My first project', method: 'kanban', unitId: '', teamId: '', owner: '', d: data }];
  }
  const activeProject = projects.some(project => project.id === state.activeProject) ? state.activeProject : projects[0].id;
  const mode = ['projects', 'project', 'ov', 'organization', 'capacity'].includes(state.m) || Object.prototype.hasOwnProperty.call(C, state.m) ? state.m : 'projects';
  return { m: mode, d: data, projects, activeProject, units, teams, members };
}
function normalizeProjectData(value, selectedMethod) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const result = {};
  Object.keys(C).forEach(key => {
    const config = C[key], saved = source[key];
    if (!saved || typeof saved !== 'object' || !Array.isArray(saved.tasks)) { result[key] = selectedMethod === key ? seedK(key) : { n: 1, vel: [], tasks: [] }; return; }
    saved.tasks = saved.tasks.filter(task => isValidTask(task, config));
    saved.n = Number.isInteger(saved.n) && saved.n > 0 ? saved.n : 1;
    saved.vel = Array.isArray(saved.vel) ? saved.vel.filter(number => Number.isFinite(number) && number >= 0) : [];
    result[key] = saved;
  });
  return result;
}
function activeProject() {
  return S.projects.find(project => project.id === S.activeProject) || S.projects[0];
}
function currentRole() {
  const email = $('user-email')?.textContent.trim().toLocaleLowerCase();
  const member = S.members.find(item => item.email.toLocaleLowerCase() === email);
  return member?.role || (S.members.length ? 'viewer' : 'admin');
}
function canManage() {
  return ['admin', 'manager'].includes(currentRole());
}
function unitName(id) {
  return S.units.find(unit => unit.id === id)?.name || 'Unassigned';
}
function teamName(id) {
  return S.teams.find(team => team.id === id)?.name || 'Unassigned';
}
function projectData(key) {
  return activeProject().d[key];
}
function readState() {
  try { return normalizeState(JSON.parse(localStorage.getItem('fbpro') || 'null')); }
  catch { return normalizeState(null); }
}
let S = readState();
function visible(items) {
  const query = $('q').value.trim().toLocaleLowerCase();
  return query ? items.filter(item => item.t.toLocaleLowerCase().includes(query)) : items;
}
function prog(key) {
  const config = C[key], tasks = projectData(key).tasks;
  const done = config.t === 'g' ? tasks.filter(task => task.d).length : tasks.filter(task => task.st === config.cols.length - 1).length;
  return { done, total: tasks.length, percent: tasks.length ? Math.round(done / tasks.length * 100) : 0 };
}
function meta(task, config) {
  const due = task.due ? `<span class="meta-pill ${task.due < today ? 'late' : ''}">${esc(new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${task.due}T00:00:00Z`)))}</span>` : '';
  return `<div class="task-meta">${config.pts && task.p ? `<span class="meta-pill">${Number(task.p)} pts</span>` : ''}${due}</div>`;
}
function form(points, phase) {
  const suffix = phase === undefined ? '' : phase;
  return `<form class="add ${phase === undefined ? '' : 'phase-add'}" data-form="add" data-ph="${phase === undefined ? '' : phase}"><input type="text" id="nt${suffix}" placeholder="${phase === undefined ? 'What needs to get done?' : 'Add a task to this phase'}" aria-label="${phase === undefined ? 'New task title' : 'New phase task title'}" maxlength="80" required><select id="npr${suffix}" aria-label="Task priority"><option value="M" selected>Medium</option><option value="H">High</option><option value="L">Low</option></select>${points ? `<select id="np" aria-label="Story points">${[1, 2, 3, 5, 8, 13].map(number => `<option value="${number}">${number} pts</option>`).join('')}</select>` : ''}<input type="date" id="nd${suffix}" aria-label="Due date"><input type="text" id="na${suffix}" placeholder="Assignee (optional)" aria-label="Assignee" maxlength="120"><button class="btn btn-primary" type="submit">Add task</button></form>`;
}
function card(task, index, config, location) {
  const actions = location === 'backlog'
    ? `<button class="icon-btn" data-a="mv" data-id="${esc(task.id)}" data-d="1" aria-label="Add to sprint" title="Add to sprint">→</button>`
    : `<button class="icon-btn" data-a="mv" data-id="${esc(task.id)}" data-d="-1" aria-label="Move back" title="Move back" ${index === 0 && !config.sprint ? 'disabled' : ''}>←</button><button class="icon-btn" data-a="mv" data-id="${esc(task.id)}" data-d="1" aria-label="Move forward" title="Move forward" ${index === config.cols.length - 1 ? 'disabled' : ''}>→</button>`;
  return `<article class="task-card priority-${task.pr}" draggable="true" data-task-id="${esc(task.id)}"><div class="task-title">${esc(task.t)}</div><div class="priority-pill"><span class="priority-dot"></span>${{ H: 'High', M: 'Medium', L: 'Low' }[task.pr]} priority</div>${task.assignee ? `<div class="task-assignee">👤 ${esc(task.assignee)}</div>` : ''}${meta(task, config)}<div class="task-actions"><button class="icon-btn" data-a="edit" data-id="${esc(task.id)}" aria-label="Edit ${esc(task.t)}" title="Edit task">✎</button>${actions}<button class="icon-btn" data-a="del" data-id="${esc(task.id)}" aria-label="Delete ${esc(task.t)}" title="Delete task">×</button></div></article>`;
}
function boardHeading(title, description) {
  return `<div class="board-heading"><div><h2>${esc(title)}</h2><p>${esc(description)}</p></div></div>`;
}
function vBoard(key) {
  const config = C[key], data = projectData(key), tasks = visible(data.tasks).sort((a, b) => ord[a.pr] - ord[b.pr]);
  const columns = config.cols.map((name, index) => {
    const items = tasks.filter(task => task.st === index), limit = config.wip?.[index], all = data.tasks.filter(task => task.st === index).length;
    return `<section class="column" data-drop-status="${index}" aria-label="${esc(name)}"><div class="column-head"><h3>${esc(name)}</h3><span class="column-count ${limit && all >= limit ? 'over' : ''}">${limit ? `${all} / ${limit} WIP` : all}</span></div><div class="card-list">${items.map(task => card(task, index, config, 'board')).join('') || `<div class="empty-state">${$('q').value ? 'No matching tasks' : 'Nothing here yet'}</div>`}</div></section>`;
  }).join('');
  if (!config.sprint) return `${boardHeading(config.n, config.h)}${form(config.pts)}<div class="board-columns">${columns}</div>`;
  const sprint = data.tasks.filter(task => task.st >= 0), totalPoints = sprint.reduce((sum, task) => sum + Number(task.p || 0), 0), completed = sprint.filter(task => task.st === config.cols.length - 1).reduce((sum, task) => sum + Number(task.p || 0), 0), percent = totalPoints ? Math.round(completed / totalPoints * 100) : 0;
  const backlog = tasks.filter(task => task.st < 0), average = data.vel.length ? Math.round(data.vel.reduce((sum, value) => sum + value, 0) / data.vel.length) : '—';
  return `${boardHeading(config.n, config.h)}${form(true)}<div class="two"><section class="column backlog-column" aria-label="Backlog"><div class="column-head"><h3>Backlog</h3><span class="column-count">${backlog.length}</span></div><div class="card-list">${backlog.map(task => card(task, -1, config, 'backlog')).join('') || '<div class="empty-state">Backlog is clear</div>'}</div></section><div><div class="sprint-stats"><span>Sprint <b>${data.n}</b></span><span>Committed <b>${totalPoints} pts</b></span><span>Done <b>${completed} pts</b></span><span>Avg. velocity <b>${average}</b></span></div><div class="progress-track" role="progressbar" aria-label="Sprint progress" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div><div class="board-columns">${columns}</div><div class="sprint-end"><button class="btn btn-primary" data-a="end" ${sprint.length ? '' : 'disabled'}>Complete sprint</button></div></div></div>`;
}
function vGate(key) {
  const config = C[key], data = projectData(key), phases = config.ph;
  const phaseState = index => { const tasks = data.tasks.filter(task => task.st === index); return { tasks, done: tasks.length > 0 && tasks.every(task => task.d) }; };
  const allDone = phases.every((_, index) => phaseState(index).done), progress = prog(key);
  let html = `${boardHeading(config.n, config.h)}<div class="sprint-stats"><span>${config.loop ? `Iteration <b>${data.n}</b>` : 'Project progress'}</span><span>Signed off <b>${progress.done} / ${progress.total}</b></span><span><b>${progress.percent}%</b> complete</span></div><div class="progress-track" role="progressbar" aria-label="Project progress" aria-valuenow="${progress.percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${progress.percent}%"></i></div>`;
  if (allDone) html += config.loop ? `<div class="sprint-end"><button class="btn btn-primary" data-a="next">Start iteration ${data.n + 1}</button></div>` : '<div class="overview-empty">Project complete. Every phase has been signed off.</div>';
  return html + '<div class="phases">' + phases.map((phase, index) => {
    const { tasks, done } = phaseState(index), open = index === 0 || phaseState(index - 1).done, matching = visible(tasks).sort((a, b) => ord[a.pr] - ord[b.pr]);
    const rows = matching.map(task => `<div class="phase-task"><input type="checkbox" data-a="chk" data-id="${esc(task.id)}" aria-label="Mark ${esc(task.t)} complete" ${task.d ? 'checked' : ''} ${open ? '' : 'disabled'}><span class="phase-task-title ${task.d ? 'is-done' : ''}">${esc(task.t)}</span>${meta(task, config)}<button class="icon-btn" data-a="del" data-id="${esc(task.id)}" aria-label="Delete ${esc(task.t)}">×</button></div>`).join('');
    return `<section class="phase ${done ? 'done' : open ? 'open' : 'lock'}"><div class="phase-head"><h3>${index + 1}. ${esc(phase)}</h3><span class="phase-status">${done ? 'Complete' : open ? 'In progress' : 'Locked'}</span></div>${rows || `<div class="empty-state">${$('q').value ? 'No matching tasks' : 'No tasks in this phase'}</div>`}${form(false, index)}</section>`;
  }).join('') + '</div>';
}
function vOverview() {
  const totals = S.projects.reduce((acc, project) => {
    const config = C[project.method], tasks = project.d[project.method]?.tasks || [];
    acc.tasks += tasks.length;
    acc.done += config.t === 'g' ? tasks.filter(task => task.d).length : tasks.filter(task => task.st === config.cols.length - 1).length;
    return acc;
  }, { tasks: 0, done: 0 });
  const cards = S.projects.map(project => {
    const config = C[project.method], tasks = project.d[project.method]?.tasks || [];
    const done = config.t === 'g' ? tasks.filter(task => task.d).length : tasks.filter(task => task.st === config.cols.length - 1).length;
    const percent = tasks.length ? Math.round(done / tasks.length * 100) : 0;
    return `<article class="project-card"><button class="project-open" data-a="open-project" data-project="${esc(project.id)}"><div class="project-card-top"><span class="project-logo">${esc(project.name.slice(0, 1).toUpperCase())}</span><span class="project-status">Active</span></div><h3>${esc(project.name)}</h3><p>${esc(config.n)}</p><div class="project-org"><span>${esc(teamName(project.teamId))}</span><span>${esc(unitName(project.unitId))}</span></div><div class="progress-track" role="progressbar" aria-label="${esc(project.name)} completion" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div><div class="method-progress"><span>${done} of ${tasks.length} complete</span><span>${percent}%</span></div></button></article>`;
  }).join('');
  return `<div class="stats"><div class="stat-card"><div class="stat-label">Projects</div><div class="stat-value">${S.projects.length}</div></div><div class="stat-card"><div class="stat-label">Tasks across projects</div><div class="stat-value">${totals.tasks}</div></div><div class="stat-card"><div class="stat-label">Completed</div><div class="stat-value">${totals.done}</div></div></div><div class="overview-head"><h2 class="section-title">Company projects</h2><button class="btn btn-primary" data-a="new-project">+ New project</button></div><div class="project-grid">${cards}</div>`;
}
function vOrganization() {
  const manage = canManage();
  const units = S.units.map(unit => {
    const teams = S.teams.filter(team => team.unitId === unit.id);
    const members = S.members.filter(member => member.unitId === unit.id);
    return `<article class="org-unit"><div class="org-unit-head"><div><span class="org-type">BUSINESS UNIT</span><h3>${esc(unit.name)}</h3><p>Leader: ${esc(unit.leader || 'Not assigned')}</p></div></div><div class="org-teams">${teams.map(team => {
      const teamMembers = S.members.filter(member => member.teamId === team.id);
      return `<div class="org-team"><div><b>${esc(team.name)}</b><span>${esc(team.lead || 'Lead not assigned')}</span></div><div class="org-member-count">${teamMembers.length} members</div></div>`;
    }).join('') || '<div class="empty-state">No teams in this unit</div>'}<div class="org-member-count">${members.length} people</div></div></article>`;
  }).join('');
  const unassigned = S.members.filter(member => !member.teamId && !member.unitId).length;
  return `<div class="overview-head"><div><h2 class="section-title">Organization structure</h2><p class="section-subtitle">${S.units.length} business units · ${S.teams.length} teams · ${S.members.length} people</p></div><div class="header-actions">${manage ? '<button class="btn btn-secondary" data-a="new-unit">+ Business unit</button><button class="btn btn-secondary" data-a="new-team">+ Team</button>' : ''}<button class="btn btn-primary" data-a="new-member">+ Team member</button></div></div>${units || '<div class="overview-empty">No business units yet.</div>'}${unassigned ? `<div class="org-unassigned">${unassigned} people are not assigned to a business unit or team.</div>` : ''}`;
}
function vCapacity() {
  const assignments = S.projects.flatMap(project => {
    const config = C[project.method], data = project.d[project.method];
    return (data?.tasks || []).filter(task => {
      if (!task.assignee) return false;
      return config.t === 'g' ? !task.d : task.st !== config.cols.length - 1;
    }).map(task => ({ project, task }));
  });
  const cards = S.members.map(member => {
    const assigned = assignments.filter(item => item.task.assignee.toLocaleLowerCase() === member.email.toLocaleLowerCase() || item.task.assignee.toLocaleLowerCase() === member.name.toLocaleLowerCase());
    const points = assigned.reduce((sum, item) => sum + (Number(item.task.p) || 1), 0);
    const high = assigned.filter(item => item.task.pr === 'H').length;
    const percent = member.capacity ? Math.round(points / member.capacity * 100) : 0;
    const overdue = assigned.filter(item => item.task.due && item.task.due < today).length;
    return `<article class="capacity-card ${percent > 100 ? 'over-capacity' : ''}"><div class="capacity-head"><div><h3>${esc(member.name)}</h3><p>${esc(member.email)}</p></div><span class="role-pill">${esc(member.role)}</span></div><div class="capacity-values"><span><b>${points}</b> assigned points</span><span><b>${member.capacity}</b> weekly capacity</span></div><div class="progress-track" role="progressbar" aria-label="${esc(member.name)} capacity" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="${Math.max(100, percent)}"><i style="width:${Math.min(percent, 100)}%"></i></div><div class="capacity-meta"><span>${assigned.length} open tasks</span><span>${high} high priority</span><span>${overdue} overdue</span></div><p class="capacity-team">${esc(teamName(member.teamId))} · ${esc(unitName(member.unitId))}</p></article>`;
  }).join('');
  return `<div class="overview-head"><div><h2 class="section-title">Cross-project capacity</h2><p class="section-subtitle">Open tasks assigned by name or email across every project</p></div></div><div class="capacity-grid">${cards || '<div class="overview-empty">Add team members to start capacity planning.</div>'}</div>`;
}
let cloud = null, cloudReady = false, cloudTimer = 0, applyingRemote = false;
let cloudChannel = null, authVersion = 0, loadingUserId = null, activeUserId = null;
function saveState() {
  if (!cloudReady || applyingRemote) return false;
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(async () => {
    const { error } = await cloud.from('workspace_state').upsert({ id: 'main', content: S, updated_at: new Date().toISOString() });
    if (error) say('Could not save to the team workspace. Your latest changes are still on screen. ' + error.message);
  }, 350);
  return true;
}
function render() {
  const overview = S.m === 'ov', projectsView = S.m === 'projects', organizationView = S.m === 'organization', capacityView = S.m === 'capacity';
  const project = activeProject();
  $('chips').innerHTML = ['ov', 'projects', 'organization', 'capacity'].map(key => `<button class="chip" type="button" data-a="open" data-m="${key}" aria-current="${S.m === key ? 'page' : 'false'}"><span class="nav-icon" aria-hidden="true">${({ ov: '⌂', projects: '▦', organization: '◎', capacity: '◫' })[key]}</span><span>${({ ov: 'Overview', projects: 'Projects', organization: 'Organization', capacity: 'Capacity' })[key]}</span></button>`).join('') + (projectsView || organizationView || capacityView ? '' : `<div class="nav-project-label">PROJECT</div><button class="chip active-project-chip" type="button" data-a="open-project" data-project="${esc(project.id)}"><span class="project-nav-dot"></span><span>${esc(project.name)}</span></button>`);
  $('project-switcher').innerHTML = S.projects.map(item => `<option value="${esc(item.id)}" ${item.id === S.activeProject ? 'selected' : ''}>${esc(item.name)}</option>`).join('');
  $('project-method').innerHTML = Object.keys(C).map(key => `<option value="${key}">${esc(C[key].n)}</option>`).join('');
  $('project-unit').innerHTML = '<option value="">Unassigned</option>' + S.units.map(unit => `<option value="${esc(unit.id)}">${esc(unit.name)}</option>`).join('');
  $('project-team').innerHTML = '<option value="">Unassigned</option>' + S.teams.map(team => `<option value="${esc(team.id)}">${esc(team.name)}</option>`).join('');
  $('team-unit').innerHTML = S.units.map(unit => `<option value="${esc(unit.id)}">${esc(unit.name)}</option>`).join('') || '<option value="">Create a business unit first</option>';
  $('member-unit').innerHTML = '<option value="">Unassigned</option>' + S.units.map(unit => `<option value="${esc(unit.id)}">${esc(unit.name)}</option>`).join('');
  $('member-team').innerHTML = '<option value="">Unassigned</option>' + S.teams.map(team => `<option value="${esc(team.id)}">${esc(team.name)}</option>`).join('');
  $('crumb-current').textContent = organizationView ? 'Organization' : capacityView ? 'Capacity' : overview || projectsView ? 'Projects' : project.name;
  $('eyebrow').textContent = organizationView ? 'TEAM STRUCTURE' : capacityView ? 'RESOURCE PLANNING' : overview || projectsView ? 'COMPANY WORKSPACE' : 'PROJECT WORKSPACE';
  $('page-title').textContent = organizationView ? 'Build a clear reporting structure.' : capacityView ? 'Balance work across the organization.' : overview || projectsView ? 'Plan work across every project.' : project.name;
  $('hint').textContent = organizationView ? 'Business units, teams, roles and reporting lines.' : capacityView ? 'Review open work, priorities and team availability.' : overview || projectsView ? 'Create projects, switch context, and keep delivery moving.' : C[project.method].h;
  if (S.m === 'organization') $('main').innerHTML = vOrganization();
  else if (S.m === 'capacity') $('main').innerHTML = vCapacity();
  else $('main').innerHTML = S.m === 'projects' || S.m === 'ov' ? vOverview() : C[project.method].t === 'g' ? vGate(project.method) : vBoard(project.method);
  saveState();
}
function addTask(formElement) {
  const phase = formElement.dataset.ph, suffix = phase === '' ? '' : phase;
  const titleInput = $('nt' + suffix), title = titleInput.value.trim();
  if (!title) { say('Enter a task title first.'); titleInput.focus(); return; }
  const project = activeProject(), method = project.method, config = C[method], data = project.d[method], status = phase !== '' ? Number(phase) : config.sprint ? -1 : 0;
  if (data.tasks.some(task => task.t.localeCompare(title, undefined, { sensitivity: 'accent' }) === 0 && task.st === status)) { say('A task with this title already exists in this list.'); titleInput.focus(); return; }
  data.tasks.push({ id: uid(), t: title, pr: $('npr' + suffix).value, due: $('nd' + suffix).value, assignee: $('na' + suffix)?.value.trim() || '', p: $('np') ? Number($('np').value) : 0, st: status, d: false });
  say('Task added.'); render();
  const nextInput = $('nt' + suffix); if (nextInput) nextInput.focus();
}
document.addEventListener('submit', event => {
  if (event.target.id === 'task-form') {
    event.preventDefault();
    const task = activeProject().d[activeProject().method].tasks.find(item => item.id === $('edit-task-id').value);
    if (!task) return;
    task.t = $('edit-task-title').value.trim();
    task.pr = $('edit-task-priority').value;
    task.assignee = $('edit-task-assignee').value.trim();
    task.due = $('edit-task-due').value;
    $('task-dialog').close();
    say('Task updated.');
    render();
    return;
  }
  if (event.target.id === 'project-form') {
    event.preventDefault();
    if (!canManage()) { say('Only admins and managers can create projects.'); $('project-dialog').close(); return; }
    const name = $('project-name').value.trim();
    const method = $('project-method').value;
    if (!name) { $('project-name').focus(); return; }
    if (S.projects.some(project => project.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { say('A project with this name already exists.'); return; }
    const project = { id: uid(), name, method, unitId: $('project-unit').value, teamId: $('project-team').value, owner: $('project-owner').value.trim(), d: normalizeProjectData(null, method) };
    S.projects.push(project);
    S.activeProject = project.id;
    S.m = 'project';
    $('project-dialog').close();
    $('project-form').reset();
    say(`Created “${name}”.`);
    render();
    return;
  }
  if (event.target.id === 'unit-form') {
    event.preventDefault();
    const name = $('unit-name').value.trim();
    if (!name) { $('unit-name').focus(); return; }
    S.units.push({ id: uid(), name, leader: $('unit-leader').value.trim() });
    $('unit-dialog').close(); $('unit-form').reset(); say(`Created business unit “${name}”.`); render(); return;
  }
  if (event.target.id === 'team-form') {
    event.preventDefault();
    const name = $('team-name').value.trim();
    if (!name) { $('team-name').focus(); return; }
    S.teams.push({ id: uid(), name, unitId: $('team-unit').value, lead: $('team-lead').value.trim() });
    $('team-dialog').close(); $('team-form').reset(); say(`Created team “${name}”.`); render(); return;
  }
  if (event.target.id === 'member-form') {
    event.preventDefault();
    const name = $('member-name').value.trim(), email = $('member-email').value.trim();
    if (!name || !email) return;
    if (S.members.some(member => member.email.toLocaleLowerCase() === email.toLocaleLowerCase())) { say('A member with this email already exists.'); return; }
    S.members.push({ id: uid(), name, email, role: $('member-role').value, manager: $('member-manager').value.trim(), unitId: $('member-unit').value, teamId: $('member-team').value, capacity: Number($('member-capacity').value) || 40 });
    $('member-dialog').close(); $('member-form').reset(); say(`Added “${name}” to the team.`); render(); return;
  }
  const formElement = event.target.closest('[data-form="add"]'); if (!formElement) return;
  event.preventDefault(); addTask(formElement);
});
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-a]'); if (!button || button.disabled) return;
  const action = button.dataset.a, id = button.dataset.id;
  if (action === 'edit') {
    const task = activeProject().d[activeProject().method].tasks.find(item => item.id === id);
    if (!task) return;
    $('edit-task-id').value = task.id;
    $('edit-task-title').value = task.t;
    $('edit-task-priority').value = task.pr;
    $('edit-task-assignee').value = task.assignee || '';
    $('edit-task-due').value = task.due || '';
    $('task-dialog').showModal();
    $('edit-task-title').focus();
    return;
  }
  if (action === 'close-task') { $('task-dialog').close(); return; }
  if (action === 'close-unit') { $('unit-dialog').close(); return; }
  if (action === 'close-team') { $('team-dialog').close(); return; }
  if (action === 'close-member') { $('member-dialog').close(); return; }
  if (action === 'signout') {
    try {
      const { error } = await cloud.auth.signOut();
      if (error) say(`Could not sign out. ${error.message}`);
    } catch (error) {
      say(`Could not sign out. ${error.message}`);
    }
    return;
  }
  const project = activeProject();
  const method = project.method;
  const config = C[method];
  const data = project.d[method];
  if (action === 'open') { S.m = button.dataset.m; say(''); render(); return; }
  if (action === 'open-project') { S.activeProject = button.dataset.project; S.m = 'project'; say(''); render(); return; }
  if (action === 'new-project') { if (!canManage()) { say('Only admins and managers can create projects.'); return; } $('project-dialog').showModal(); $('project-name').focus(); return; }
  if (action === 'new-unit') { if (!canManage()) { say('Only admins and managers can change the organization structure.'); return; } $('unit-dialog').showModal(); $('unit-name').focus(); return; }
  if (action === 'new-team') { if (!canManage()) { say('Only admins and managers can change the organization structure.'); return; } if (!S.units.length) { say('Create a business unit before creating a team.'); return; } $('team-dialog').showModal(); $('team-name').focus(); return; }
  if (action === 'new-member') { if (!canManage()) { say('Only admins and managers can add team members.'); return; } $('member-dialog').showModal(); $('member-name').focus(); return; }
  if (action === 'close-project') { $('project-dialog').close(); return; }
  if (action === 'bk') {
    const panel = $('bkp'); panel.hidden = !panel.hidden;
    if (!panel.hidden) { $('bk').value = JSON.stringify(S, null, 2); $('bk').focus(); }
    return;
  }
  if (action === 'cp') {
    const text = $('bk').value;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => say('Backup copied to clipboard.')).catch(() => { $('bk').select(); say('Backup selected. Copy it manually.'); });
    else { $('bk').select(); say('Backup selected. Copy it manually.'); }
    return;
  }
  if (action === 'ld') {
    try {
      const backup = JSON.parse($('bk').value);
      if (!backup || typeof backup !== 'object' || !backup.d || typeof backup.d !== 'object') throw new Error('Invalid backup');
      const restored = normalizeState(backup), taskCount = restored.projects.reduce((total, project) => total + Object.values(project.d).reduce((count, board) => count + board.tasks.length, 0), 0);
      if (!taskCount) throw new Error('Backup contains no valid tasks');
      S = restored; $('bkp').hidden = true; saveState(); say('Backup restored successfully.'); render();
    } catch { say('This backup could not be restored. Check that the JSON is complete and valid.'); }
    return;
  }
  if (action === 'del') {
    const task = data.tasks.find(item => item.id === id); if (!task) return;
    data.tasks = data.tasks.filter(item => item.id !== id); say(`Deleted “${task.t}”.`);
  } else if (action === 'mv') {
    const task = data.tasks.find(item => item.id === id); if (!task) return;
    const next = task.st + Number(button.dataset.d), limit = config.wip?.[next];
    if (next < (config.sprint ? -1 : 0) || next >= config.cols.length) return;
    if (task.st === config.cols.length - 1) { say('Completed work stays in the Done column.'); return; }
    if (limit && data.tasks.filter(item => item.st === next).length >= limit) { say(`WIP limit of ${limit} reached for ${config.cols[next]}. Finish a task first.`); return; }
    task.st = next; say(`Moved “${task.t}” to ${config.cols[next]}.`);
  } else if (action === 'end') {
    const last = config.cols.length - 1, sprintTasks = data.tasks.filter(task => task.st >= 0);
    if (!sprintTasks.length) return;
    data.vel.push(sprintTasks.filter(task => task.st === last).reduce((sum, task) => sum + Number(task.p || 0), 0));
    data.tasks = data.tasks.filter(task => task.st !== last); data.tasks.forEach(task => { task.st = -1; }); data.n++;
    say('Sprint completed. Unfinished stories are back in the backlog.');
  } else if (action === 'next') {
    data.tasks.forEach(task => { task.d = false; }); data.n++; say(`Iteration ${data.n} started.`);
  } else return;
  render();
});
document.addEventListener('dragstart', event => {
  const card = event.target.closest('.task-card');
  if (!card) return;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', card.dataset.taskId);
  card.classList.add('is-dragging');
});
document.addEventListener('dragend', event => event.target.closest('.task-card')?.classList.remove('is-dragging'));
document.addEventListener('dragover', event => {
  const column = event.target.closest('[data-drop-status]');
  if (column) { event.preventDefault(); column.classList.add('is-drop-target'); }
});
document.addEventListener('dragleave', event => event.target.closest('[data-drop-status]')?.classList.remove('is-drop-target'));
document.addEventListener('drop', event => {
  const column = event.target.closest('[data-drop-status]');
  if (!column) return;
  event.preventDefault();
  column.classList.remove('is-drop-target');
  const id = event.dataTransfer.getData('text/plain'), targetStatus = Number(column.dataset.dropStatus);
  const project = activeProject(), config = C[project.method], data = project.d[project.method], task = data.tasks.find(item => item.id === id);
  if (!task || config.t === 'g' || !Number.isInteger(targetStatus)) return;
  const limit = config.wip?.[targetStatus];
  if (limit && data.tasks.filter(item => item.st === targetStatus).length >= limit && task.st !== targetStatus) { say(`WIP limit of ${limit} reached for ${config.cols[targetStatus]}.`); return; }
  task.st = targetStatus;
  say(`Moved “${task.t}” to ${config.cols[targetStatus]}.`);
  render();
});
document.addEventListener('change', event => {
  const target = event.target;
  if (target.id === 'project-switcher') {
    S.activeProject = target.value;
    S.m = 'project';
    say('');
    render();
  }
  if (target.dataset.a === 'chk') {
    const task = activeProject().d[activeProject().method].tasks.find(item => item.id === target.dataset.id);
    if (task) { task.d = target.checked; say(task.d ? 'Task marked complete.' : 'Task reopened.'); render(); }
  }
  if (target.id === 'backup-file' && target.files?.[0]) {
    const file = target.files[0], reader = new FileReader();
    reader.onload = () => { $('bk').value = String(reader.result || ''); say('Backup file ready. Choose “Restore from text” to load it.'); };
    reader.onerror = () => say('Could not read that backup file.');
    reader.readAsText(file); target.value = '';
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !$('bkp').hidden) { $('bkp').hidden = true; say(''); }
});
$('q').addEventListener('input', render);
$('today-label').textContent = formatDate(dateNow);
async function loadSharedState(version) {
  const { data, error } = await cloud.from('workspace_state').select('content').eq('id', 'main').maybeSingle();
  if (error) throw error;
  if (version !== authVersion) return;
  if (data?.content) S = normalizeState(data.content);
  else {
    // If an earlier local-only workspace exists, seed the new shared row with it.
    S = normalizeState(S);
    const { error: saveError } = await cloud.from('workspace_state').upsert({ id: 'main', content: S, updated_at: new Date().toISOString() });
    if (saveError) throw saveError;
    if (version !== authVersion) return;
  }
  if (version !== authVersion) return;
  cloudReady = true;
  render();
  cloudChannel = cloud.channel('shared-workspace').on('postgres_changes', { event: '*', schema: 'public', table: 'workspace_state', filter: 'id=eq.main' }, payload => {
    if (!payload.new?.content || !cloudReady) return;
    applyingRemote = true; S = normalizeState(payload.new.content); render(); applyingRemote = false;
    say('Team workspace updated.');
  }).subscribe();
}
//login screen
function showLogin(message = '') {
  cloudReady = false;
  activeUserId = null;
  loadingUserId = null;
  clearTimeout(cloudTimer);
  if (cloudChannel) { cloud.removeChannel(cloudChannel); cloudChannel = null; }
  $('app-shell').hidden = true;
  $('setup-screen').hidden = true;
  $('login-screen').hidden = false;
  $('login-error').textContent = message;
  $('login-email').focus();
}
async function openWorkspace(session) {
  const userId = session.user.id;
  if (activeUserId === userId && cloudReady) return;
  if (loadingUserId === userId) return;
  const version = ++authVersion;
  loadingUserId = userId;
  $('login-screen').hidden = true;
  $('setup-screen').hidden = true;
  try {
    activeUserId = userId;
    const email = String(session.user.email || '').trim();
    $('user-email').textContent = email;
    const { data: memberProfile } = await cloud.from('workspace_members').select('*').eq('user_id', userId).maybeSingle();
    if (!memberProfile) {
      await cloud.from('workspace_members').insert({
        user_id: userId,
        email,
        full_name: email,
        role: 'member'
      });
    }
    await loadSharedState(version);
    if (version !== authVersion) return;
    const { data: activeMemberProfile } = await cloud.from('workspace_members').select('*').eq('user_id', userId).maybeSingle();
    if (activeMemberProfile) {
      const localMember = S.members.find(member => member.email.toLocaleLowerCase() === email.toLocaleLowerCase());
      if (localMember) localMember.role = activeMemberProfile.role;
      else S.members.push({
        id: uid(),
        name: activeMemberProfile.full_name || email,
        email,
        role: activeMemberProfile.role,
        manager: activeMemberProfile.manager || '',
        unitId: activeMemberProfile.unit_id || '',
        teamId: activeMemberProfile.team_id || '',
        capacity: activeMemberProfile.capacity || 40
      });
      saveState();
    }
    render();
    $('app-shell').hidden = false;
  } catch (error) {
    if (version !== authVersion) return;
    cloudReady = false;
    activeUserId = null;
    $('setup-screen').hidden = false;
    $('setup-title').textContent = 'Could not connect to the shared workspace.';
    $('setup-message').textContent = `Check the Supabase URL, publishable key, table setup, and authenticated access policies. ${error.message}`;
  } finally {
    if (loadingUserId === userId) loadingUserId = null;
  }
}
document.addEventListener('submit', async event => {
  if (event.target.id !== 'login-form') return;
  event.preventDefault();
  const submit = $('login-submit');
  submit.disabled = true;
  $('login-error').textContent = '';
  try {
    const { error } = await cloud.auth.signInWithPassword({
      email: $('login-email').value.trim(),
      password: $('login-password').value
    });
    if (error) $('login-error').textContent = error.message;
  } catch (error) {
    $('login-error').textContent = error.message || 'Sign-in failed. Please try again.';
  } finally {
    submit.disabled = false;
  }
});
const cfg = window.FLOWBOARD_SUPABASE;
if (!cfg?.url || !cfg?.anonKey || cfg.url.includes('YOUR_') || cfg.anonKey.includes('YOUR_') || !window.supabase?.createClient) {
  $('setup-screen').hidden = false;
} else {
  cloud = window.supabase.createClient(cfg.url, cfg.anonKey);
  cloud.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => {
      if (session) openWorkspace(session);
      else {
        authVersion++;
        showLogin();
      }
    }, 0);
  });
  cloud.auth.getSession().then(({ data, error }) => {
    if (error) throw error;
    if (data.session) return openWorkspace(data.session);
    showLogin();
  }).catch(error => {
    $('setup-screen').hidden = false;
    $('setup-title').textContent = 'Could not initialize sign-in.';
    $('setup-message').textContent = error.message;
  });
}
