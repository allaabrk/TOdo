const $ = id => document.getElementById(id);

let tasks = [];
try { tasks = JSON.parse(localStorage.getItem('tasks')) || []; } catch {}

function save() {
  try { localStorage.setItem('tasks', JSON.stringify(tasks)); } catch {}
  render();
}

function groupOf(task) {
  if (task.done) return 'Done';
  if (!task.due) return 'No date';
  const due = new Date(task.due), now = new Date();
  if (due < now) return 'Overdue';
  return due.toDateString() === now.toDateString() ? 'Today' : 'Upcoming';
}

function button(label, action) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = action;
  return b;
}

function row(task) {
  const li = document.createElement('li');
  li.className = [task.done && 'done', task.priority === 1 && 'high', groupOf(task) === 'Overdue' && 'overdue'].filter(Boolean).join(' ');

  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = task.done;
  box.setAttribute('aria-label', 'Done: ' + task.text);
  box.onchange = () => { task.done = box.checked; save(); };

  const text = document.createElement('span');
  text.textContent = task.text;
  const info = document.createElement('small');
  const when = task.due ? new Date(task.due).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  info.textContent = [when, task.priority === 1 ? 'High priority' : task.priority === 3 ? 'Low priority' : ''].filter(Boolean).join(', ');
  text.append(info);

  li.append(box, text);
  if (task.due && !task.done) li.append(button('Calendar', () => exportToCalendar(task)));
  li.append(button('Delete', () => { tasks.splice(tasks.indexOf(task), 1); save(); }));
  return li;
}

function render() {
  const list = $('list');
  list.innerHTML = '';
  const sorted = [...tasks].sort((a, b) =>
    (a.due || '9999').localeCompare(b.due || '9999') || (a.priority || 2) - (b.priority || 2));
  for (const name of ['Overdue', 'Today', 'Upcoming', 'No date', 'Done']) {
    const items = sorted.filter(t => groupOf(t) === name);
    if (!items.length) continue;
    const title = document.createElement('h2');
    title.textContent = name;
    const ul = document.createElement('ul');
    ul.append(...items.map(row));
    list.append(title, ul);
  }
  const left = tasks.filter(t => !t.done).length;
  $('count').textContent = tasks.length ? `Tasks left: ${left}` : 'Add your first task.';
}

// Calendar file: its alarm can ring even when this page is closed
function exportToCalendar(task) {
  const start = task.due.replace(/[-:]/g, '') + '00';
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const title = task.text.replace(/[\\;,]/g, '\\$&');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//My Tasks//EN', 'BEGIN:VEVENT',
    `UID:${Date.now()}@mytasks`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, `SUMMARY:${title}`,
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  link.download = 'task.ics';
  link.click();
}

function checkReminders() {
  for (const task of tasks) {
    if (task.done || !task.due || task.reminded || new Date(task.due) > new Date()) continue;
    task.reminded = true;
    const note = document.createElement('p');
    note.textContent = 'Reminder: ' + task.text;
    note.append(' ', button('Dismiss', () => note.remove()));
    $('alerts').append(note);
    try {
      if (Notification.permission === 'granted') new Notification('Reminder', { body: task.text });
    } catch {}
    save();
  }
  render();
}

$('notify').onclick = async () => {
  if (!('Notification' in window)) { $('notify').textContent = 'Notifications not supported here'; return; }
  const result = await Notification.requestPermission();
  $('notify').textContent = result === 'granted' ? 'Notifications on' : 'Notifications blocked';
};

$('form').onsubmit = e => {
  e.preventDefault();
  const text = $('input').value.trim();
  if (!text) return;
  tasks.push({ text, done: false, due: $('due').value, priority: Number($('priority').value) });
  $('form').reset();
  save();
};

checkReminders();
setInterval(checkReminders, 30000);
