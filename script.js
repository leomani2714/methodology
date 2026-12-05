// Flowboard Pro — local-first project workspace
// File guide: see README.md for the project map and a quick index of these sections.

// -----------------------------------------------------------------------------
// 1. Shared helpers and delivery method definitions
// -----------------------------------------------------------------------------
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
// -----------------------------------------------------------------------------
// 2. Workspace data, validation, and persistence
// -----------------------------------------------------------------------------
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
  return task && typeof task === 'object' && typeof task.id === 'string' && task.id.length < 100 && typeof task.t === 'string' && task.t.trim().length > 0 && task.t.length <= 80 && ['H', 'M', 'L'].includes(task.pr) && Number.isInteger(task.st) && (config.t === 'g' ? task.st >= 0 && task.st < config.ph.length : task.st >= -1 && task.st < config.cols.length) && Number.isFinite(Number(task.p)) && Number(task.p) >= 0 && typeof task.d === 'boolean' && (task.due === undefined || (typeof task.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.due)));
}
function normalizeState(value) {
  const state = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const data = state.d && typeof state.d === 'object' && !Array.isArray(state.d) ? state.d : {};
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
    d: normalizeProjectData(project.d)
  })) : [];
  if (!projects.length) {
    projects = [{ id: uid(), name: 'My first project', method: 'kanban', d: data }];
  }
  const activeProject = projects.some(project => project.id === state.activeProject) ? state.activeProject : projects[0].id;
  const mode = state.m === 'projects' || state.m === 'project' || Object.prototype.hasOwnProperty.call(C, state.m) || state.m === 'ov' ? state.m : 'projects';
  return { m: mode, d: data, projects, activeProject };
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
function projectData(key) {
  return activeProject().d[key];
}
function readState() {
  try { return normalizeState(JSON.parse(localStorage.getItem('fbpro') || 'null')); }
  catch { return normalizeState(null); }
}
let S = readState();
// -----------------------------------------------------------------------------
// 3. Board rendering
// -----------------------------------------------------------------------------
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
  return `<form class="add ${phase === undefined ? '' : 'phase-add'}" data-form="add" data-ph="${phase === undefined ? '' : phase}"><input type="text" id="nt${suffix}" placeholder="${phase === undefined ? 'What needs to get done?' : 'Add a task to this phase'}" aria-label="${phase === undefined ? 'New task title' : 'New phase task title'}" maxlength="80" required><select id="npr${suffix}" aria-label="Task priority"><option value="M" selected>Medium</option><option value="H">High</option><option value="L">Low</option></select>${points ? `<select id="np" aria-label="Story points">${[1, 2, 3, 5, 8, 13].map(number => `<option value="${number}">${number} pts</option>`).join('')}</select>` : ''}<input type="date" id="nd${suffix}" aria-label="Due date"><button class="btn btn-primary" type="submit">Add task</button></form>`;
}
function card(task, index, config, location) {
  const actions = location === 'backlog'
    ? `<button class="icon-btn" data-a="mv" data-id="${esc(task.id)}" data-d="1" aria-label="Add to sprint" title="Add to sprint">→</button>`
    : `<button class="icon-btn" data-a="mv" data-id="${esc(task.id)}" data-d="-1" aria-label="Move back" title="Move back" ${index === 0 && !config.sprint ? 'disabled' : ''}>←</button><button class="icon-btn" data-a="mv" data-id="${esc(task.id)}" data-d="1" aria-label="Move forward" title="Move forward" ${index === config.cols.length - 1 ? 'disabled' : ''}>→</button>`;
  return `<article class="task-card priority-${task.pr}"><div class="task-title">${esc(task.t)}</div><div class="priority-pill"><span class="priority-dot"></span>${{ H: 'High', M: 'Medium', L: 'Low' }[task.pr]} priority</div>${meta(task, config)}<div class="task-actions">${actions}<button class="icon-btn" data-a="del" data-id="${esc(task.id)}" aria-label="Delete ${esc(task.t)}" title="Delete task">×</button></div></article>`;
}
function boardHeading(title, description) {
  return `<div class="board-heading"><div><h2>${esc(title)}</h2><p>${esc(description)}</p></div></div>`;
}
function vBoard(key) {
  const config = C[key], data = projectData(key), tasks = visible(data.tasks).sort((a, b) => ord[a.pr] - ord[b.pr]);
  const columns = config.cols.map((name, index) => {
    const items = tasks.filter(task => task.st === index), limit = config.wip?.[index], all = data.tasks.filter(task => task.st === index).length;
    return `<section class="column" aria-label="${esc(name)}"><div class="column-head"><h3>${esc(name)}</h3><span class="column-count ${limit && all >= limit ? 'over' : ''}">${limit ? `${all} / ${limit} WIP` : all}</span></div><div class="card-list">${items.map(task => card(task, index, config, 'board')).join('') || `<div class="empty-state">${$('q').value ? 'No matching tasks' : 'Nothing here yet'}</div>`}</div></section>`;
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
    Object.keys(C).forEach(key => {
      const config = C[key], tasks = project.d[key]?.tasks || [];
      acc.tasks += tasks.length;
      acc.done += config.t === 'g' ? tasks.filter(task => task.d).length : tasks.filter(task => task.st === config.cols.length - 1).length;
    });
    return acc;
  }, { tasks: 0, done: 0 });
  const cards = S.projects.map(project => {
    const config = C[project.method], tasks = project.d[project.method]?.tasks || [];
    const done = config.t === 'g' ? tasks.filter(task => task.d).length : tasks.filter(task => task.st === config.cols.length - 1).length;
    const percent = tasks.length ? Math.round(done / tasks.length * 100) : 0;
    return `<article class="project-card"><button class="project-open" data-a="open-project" data-project="${esc(project.id)}"><div class="project-card-top"><span class="project-logo">${esc(project.name.slice(0, 1).toUpperCase())}</span><span class="project-status">Active</span></div><h3>${esc(project.name)}</h3><p>${esc(config.n)}</p><div class="progress-track" role="progressbar" aria-label="${esc(project.name)} completion" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div><div class="method-progress"><span>${done} of ${tasks.length} complete</span><span>${percent}%</span></div></button></article>`;
  }).join('');
  return `<div class="stats"><div class="stat-card"><div class="stat-label">Projects</div><div class="stat-value">${S.projects.length}</div></div><div class="stat-card"><div class="stat-label">Tasks across projects</div><div class="stat-value">${totals.tasks}</div></div><div class="stat-card"><div class="stat-label">Completed</div><div class="stat-value">${totals.done}</div></div></div><div class="overview-head"><h2 class="section-title">Company projects</h2><button class="btn btn-primary" data-a="new-project">+ New project</button></div><div class="project-grid">${cards}</div>`;
}
// -----------------------------------------------------------------------------
// 4. Rendering and task creation
// -----------------------------------------------------------------------------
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
  const overview = S.m === 'ov', projectsView = S.m === 'projects';
  const project = activeProject();
  $('chips').innerHTML = ['ov', 'projects'].map(key => `<button class="chip" type="button" data-a="open" data-m="${key}" aria-current="${S.m === key ? 'page' : 'false'}"><span class="nav-icon" aria-hidden="true">${key === 'ov' ? '⌂' : '▦'}</span><span>${key === 'ov' ? 'Overview' : 'Projects'}</span></button>`).join('') + (projectsView ? '' : `<div class="nav-project-label">PROJECT</div><button class="chip active-project-chip" type="button" data-a="open-project" data-project="${esc(project.id)}"><span class="project-nav-dot"></span><span>${esc(project.name)}</span></button>`);
  $('project-switcher').innerHTML = S.projects.map(item => `<option value="${esc(item.id)}" ${item.id === S.activeProject ? 'selected' : ''}>${esc(item.name)}</option>`).join('');
  $('project-method').innerHTML = Object.keys(C).map(key => `<option value="${key}">${esc(C[key].n)}</option>`).join('');
  $('crumb-current').textContent = overview || projectsView ? 'Projects' : project.name;
  $('eyebrow').textContent = overview || projectsView ? 'COMPANY WORKSPACE' : 'PROJECT WORKSPACE';
  $('page-title').textContent = overview || projectsView ? 'Plan work across every project.' : project.name;
  $('hint').textContent = overview || projectsView ? 'Create projects, switch context, and keep delivery moving.' : C[project.method].h;
  if (projectsView || overview) S.m = 'projects';
  $('main').innerHTML = S.m === 'projects' ? vOverview() : C[project.method].t === 'g' ? vGate(project.method) : vBoard(project.method);
  saveState();
}
function addTask(formElement) {
  const phase = formElement.dataset.ph, suffix = phase === '' ? '' : phase;
  const titleInput = $('nt' + suffix), title = titleInput.value.trim();
  if (!title) { say('Enter a task title first.'); titleInput.focus(); return; }
  const project = activeProject(), method = project.method, config = C[method], data = project.d[method], status = phase !== '' ? Number(phase) : config.sprint ? -1 : 0;
  if (data.tasks.some(task => task.t.localeCompare(title, undefined, { sensitivity: 'accent' }) === 0 && task.st === status)) { say('A task with this title already exists in this list.'); titleInput.focus(); return; }
  data.tasks.push({ id: uid(), t: title, pr: $('npr' + suffix).value, due: $('nd' + suffix).value, p: $('np') ? Number($('np').value) : 0, st: status, d: false });
  say('Task added.'); render();
  const nextInput = $('nt' + suffix); if (nextInput) nextInput.focus();
}
// -----------------------------------------------------------------------------
// 5. Workspace actions and user interactions
// -----------------------------------------------------------------------------
document.addEventListener('submit', event => {
  if (event.target.id === 'project-form') {
    event.preventDefault();
    const name = $('project-name').value.trim();
    const method = $('project-method').value;
    if (!name) { $('project-name').focus(); return; }
    if (S.projects.some(project => project.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { say('A project with this name already exists.'); return; }
    const project = { id: uid(), name, method, d: normalizeProjectData(null, method) };
    S.projects.push(project);
    S.activeProject = project.id;
    S.m = 'project';
    $('project-dialog').close();
    $('project-form').reset();
    say(`Created “${name}”.`);
    render();
    return;
  }
  const formElement = event.target.closest('[data-form="add"]'); if (!formElement) return;
  event.preventDefault(); addTask(formElement);
});
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-a]'); if (!button || button.disabled) return;
  const action = button.dataset.a, id = button.dataset.id;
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
  if (action === 'open') { S.m = button.dataset.m === 'projects' ? 'projects' : 'project'; say(''); render(); return; }
  if (action === 'open-project') { S.activeProject = button.dataset.project; S.m = 'project'; say(''); render(); return; }
  if (action === 'new-project') { $('project-dialog').showModal(); $('project-name').focus(); return; }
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
// -----------------------------------------------------------------------------
// 6. Supabase sync and authentication
// -----------------------------------------------------------------------------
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
    await loadSharedState(version);
    if (version !== authVersion) return;
    activeUserId = userId;
    $('user-email').textContent = session.user.email || '';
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
