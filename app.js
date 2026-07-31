const STORAGE_KEY = 'peachWorkdayTracker.v2';

const weekdays = [
  { id: 1, short: 'Пн', full: 'понедельник' },
  { id: 2, short: 'Вт', full: 'вторник' },
  { id: 3, short: 'Ср', full: 'среда' },
  { id: 4, short: 'Чт', full: 'четверг' },
  { id: 5, short: 'Пт', full: 'пятница' },
  { id: 6, short: 'Сб', full: 'суббота' },
  { id: 0, short: 'Вс', full: 'воскресенье' }
];

const wishes = {
  1: ['Пусть начало недели будет легче, чем кажется.', 'Не пытайся сделать всё сразу.', 'Один шаг за другим.'],
  2: ['Отличный день, чтобы закрыть пару задач.', 'Сегодня точно получится немного больше.'],
  3: ['Половина недели уже позади.', 'Большая часть пути уже пройдена.'],
  4: ['Остался последний рывок.', 'Почти финиш.'],
  5: ['Сегодня можно работать с мыслью о выходных.', 'Осталось немного — и отдых.', 'Закроем неделю красиво.'],
  6: ['Сегодня никаких рабочих мыслей 😊', 'Хорошего отдыха!'],
  0: ['Пусть сегодняшний день наполнит силами перед новой неделей.', 'Не забывай отдыхать — завтра будет новый старт.']
};

const noLunchPhrases = [
  '🥲 Жаль… но хотя бы перекуси.',
  '🍎 Даже без обеда постарайся найти 10 минут на еду.',
  '⚠️ Работа работой, а организм лучше не обманывать.',
  '🥪 Не забудь хотя бы перекусить сегодня.',
  '❤️ Ты важнее дедлайнов.',
  '🍎 Постарайся найти хотя бы 10 минут для себя.',
  '☕ Иногда даже чай с печеньем уже считается заботой о себе.',
  '🥹 Надеюсь, сегодня всё же получится поесть.'
];

const afterLunchPhrases = [
  'Надеюсь, было вкусно 😊',
  'Зарядились? Поехали дальше!',
  'Осталось совсем немного до конца дня.',
  'Теперь можно спокойно добить оставшиеся задачи.',
  'Надеюсь, получилось хорошо отдохнуть.',
  'Перерыв окончен — возвращаемся без спешки.',
  'Пусть вторая половина дня пройдёт легко.'
];

const state = loadState();
let selectedMood = null;
let reminderTimers = [];

const $ = (id) => document.getElementById(id);
const dateKey = (date = new Date()) => date.toISOString().slice(0, 10);

function defaultState() {
  return {
    profile: null,
    tasksByDate: {},
    focusByDate: {},
    lunchByDate: {},
    lastLunchRange: null,
    moodByDate: {},
    phraseMemory: {},
    lastOpenedDate: null
  };
}

function loadState() {
  try {
    return { ...defaultState(), ...(JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}) };
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function init() {
  buildWeekdaySelectors();
  attachEvents();
  rolloverTasksIfNeeded();

  if (!state.profile) {
    $('onboarding').classList.remove('hidden');
  } else {
    $('dashboard').classList.remove('hidden');
    renderAll();
    scheduleReminders();
    setInterval(() => {
      renderWorkStatus();
      renderLunch();
      maybeShowEndOfDay();
    }, 30000);
  }
}

function buildWeekdaySelectors() {
  buildGrid($('weekdayGrid'), [1,2,3,4,5]);
  buildGrid($('settingsWeekdayGrid'), []);
}

function buildGrid(container, selected) {
  container.innerHTML = weekdays.map(day => `
    <label class="weekday-chip">
      <input type="checkbox" value="${day.id}" ${selected.includes(day.id) ? 'checked' : ''}>
      <span>${day.short}</span>
    </label>
  `).join('');
}

function getSelectedDays(container) {
  return [...container.querySelectorAll('input:checked')].map(el => Number(el.value));
}

function attachEvents() {
  $('settingsForm').addEventListener('submit', handleInitialSettings);
  $('openSettingsButton').addEventListener('click', openSettings);
  $('saveSettingsButton').addEventListener('click', saveSettingsFromDialog);
  $('lunchYesButton').addEventListener('click', showLunchForm);
  $('lunchNoButton').addEventListener('click', setNoLunch);
  $('saveLunchButton').addEventListener('click', saveLunch);
  $('cancelLunchButton').addEventListener('click', () => $('lunchForm').classList.add('hidden'));
  $('focusForm').addEventListener('submit', saveFocus);
  $('taskForm').addEventListener('submit', addTask);
  $('saveMoodButton').addEventListener('click', saveMood);
  $('notificationButton').addEventListener('click', requestNotifications);
}

function handleInitialSettings(event) {
  event.preventDefault();
  const selectedDays = getSelectedDays($('weekdayGrid'));
  if (!selectedDays.length) return showToast('Выберите хотя бы один рабочий день.');

  state.profile = {
    name: $('nameInput').value.trim(),
    workStart: $('workStartInput').value,
    workEnd: $('workEndInput').value,
    workdays: selectedDays
  };
  saveState();
  $('onboarding').classList.add('hidden');
  $('dashboard').classList.remove('hidden');
  renderAll();
  scheduleReminders();
}

function openSettings() {
  const p = state.profile;
  $('settingsNameInput').value = p.name || '';
  $('settingsStartInput').value = p.workStart;
  $('settingsEndInput').value = p.workEnd;
  buildGrid($('settingsWeekdayGrid'), p.workdays);
  $('settingsDialog').showModal();
}

function saveSettingsFromDialog(event) {
  event.preventDefault();
  const selectedDays = getSelectedDays($('settingsWeekdayGrid'));
  if (!selectedDays.length) return showToast('Выберите хотя бы один рабочий день.');

  state.profile = {
    name: $('settingsNameInput').value.trim(),
    workStart: $('settingsStartInput').value,
    workEnd: $('settingsEndInput').value,
    workdays: selectedDays
  };
  saveState();
  $('settingsDialog').close();
  renderAll();
  scheduleReminders();
  showToast('Настройки сохранены.');
}

function renderAll() {
  renderHeader();
  renderWorkStatus();
  renderLunch();
  renderFocus();
  renderTasks();
  renderReminders();
  renderMoodButtons();
  maybeShowEndOfDay();
}

function renderHeader() {
  const now = new Date();
  const name = state.profile.name;
  const hour = now.getHours();
  const hello = hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
  $('greeting').textContent = name ? `${hello}, ${name}! ☀️` : `${hello}! ☀️`;
  $('todayLabel').textContent = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  $('dailyWish').textContent = pickDailyPhrase('wish', wishes[now.getDay()], dateKey());
}

function renderWorkStatus() {
  const now = new Date();
  const isWorkday = state.profile.workdays.includes(now.getDay());
  $('dayOffCard').classList.toggle('hidden', isWorkday);

  const start = timeToday(state.profile.workStart);
  const end = timeToday(state.profile.workEnd);
  let percent = 0;
  let title = '';
  let text = '';

  if (!isWorkday) {
    title = 'Сегодня можно выдохнуть';
    text = 'Рабочий график на сегодня не запланирован.';
  } else if (now < start) {
    title = 'Рабочий день ещё не начался';
    text = `До начала осталось ${formatDuration(start - now)}.`;
  } else if (now >= end) {
    title = 'Рабочий день завершён';
    text = 'Пора подвести итог и оставить дела работе.';
    percent = 100;
  } else {
    const total = end - start;
    percent = Math.max(0, Math.min(100, Math.round(((now - start) / total) * 100)));
    title = 'Сегодня работаем спокойно';
    text = `До конца рабочего дня осталось ${formatDuration(end - now)}.`;
  }

  $('workStatusTitle').textContent = title;
  $('workStatusText').textContent = text;
  $('workProgressValue').textContent = `${percent}%`;
  $('workProgressRing').style.setProperty('--progress', `${percent * 3.6}deg`);
}

function showLunchForm() {
  $('lunchForm').classList.remove('hidden');
  const range = state.lastLunchRange;
  $('lunchStartInput').value = range?.start || '13:00';
  $('lunchEndInput').value = range?.end || '14:00';
}

function saveLunch() {
  const start = $('lunchStartInput').value;
  const end = $('lunchEndInput').value;
  if (!start || !end || start >= end) return showToast('Проверьте промежуток обеда.');

  state.lunchByDate[dateKey()] = { hasLunch: true, start, end, afterPhraseShown: false };
  state.lastLunchRange = { start, end };
  saveState();
  $('lunchForm').classList.add('hidden');
  renderLunch();
  renderReminders();
  scheduleReminders();
  showToast('Обед запланирован.');
}

function setNoLunch() {
  const phrase = pickDailyPhrase('noLunch', noLunchPhrases, dateKey());
  state.lunchByDate[dateKey()] = { hasLunch: false, phrase };
  saveState();
  renderLunch();
  renderReminders();
}

function renderLunch() {
  const today = dateKey();
  let lunch = state.lunchByDate[today];

  if (!lunch && state.lastLunchRange) {
    lunch = { hasLunch: true, ...state.lastLunchRange, inherited: true, afterPhraseShown: false };
    state.lunchByDate[today] = lunch;
    saveState();
  }

  const summary = $('lunchSummary');
  if (!lunch) {
    $('lunchQuestion').classList.remove('hidden');
    summary.classList.add('hidden');
    return;
  }

  $('lunchQuestion').classList.add('hidden');
  summary.classList.remove('hidden');

  if (!lunch.hasLunch) {
    summary.innerHTML = `${escapeHtml(lunch.phrase)} <button class="link-button" onclick="resetLunch()">Изменить</button>`;
    return;
  }

  const now = new Date();
  const start = timeToday(lunch.start);
  const end = timeToday(lunch.end);
  let message = `Обед запланирован с <strong>${lunch.start}</strong> до <strong>${lunch.end}</strong>.`;

  if (now >= start && now < end) {
    message = `Сейчас обед до <strong>${lunch.end}</strong>. Постарайся немного отдохнуть.`;
  } else if (now >= end) {
    if (!lunch.afterPhrase) {
      lunch.afterPhrase = pickDailyPhrase('afterLunch', afterLunchPhrases, today);
      saveState();
    }
    message = `${escapeHtml(lunch.afterPhrase)} <button class="link-button" onclick="resetLunch()">Изменить</button>`;
  } else if (lunch.inherited) {
    message += ' Использовано последнее указанное время.';
  }

  if (now < end) message += ' <button class="link-button" onclick="resetLunch()">Изменить</button>';
  summary.innerHTML = message;
}

window.resetLunch = function resetLunch() {
  delete state.lunchByDate[dateKey()];
  saveState();
  $('lunchQuestion').classList.remove('hidden');
  $('lunchSummary').classList.add('hidden');
  showLunchForm();
};

function saveFocus(event) {
  event.preventDefault();
  const value = $('focusInput').value.trim();
  if (!value) return;
  state.focusByDate[dateKey()] = { title: value, completed: false };
  $('focusInput').value = '';
  saveState();
  renderFocus();
}

function renderFocus() {
  const focus = state.focusByDate[dateKey()];
  const display = $('focusDisplay');
  if (!focus) {
    display.classList.add('hidden');
    $('focusForm').classList.remove('hidden');
    return;
  }
  display.classList.remove('hidden');
  $('focusForm').classList.add('hidden');
  display.innerHTML = `
    <div>
      <strong>${escapeHtml(focus.title)}</strong>
      <div class="task-meta">Главная задача дня</div>
    </div>
    <div class="button-row">
      <button class="secondary-button" onclick="toggleFocus()">${focus.completed ? 'Вернуть' : 'Готово'}</button>
      <button class="ghost-button" onclick="deleteFocus()">Удалить</button>
    </div>`;
  display.style.opacity = focus.completed ? '.65' : '1';
}

window.toggleFocus = function toggleFocus() {
  state.focusByDate[dateKey()].completed = !state.focusByDate[dateKey()].completed;
  saveState();
  renderFocus();
  showToast(state.focusByDate[dateKey()].completed ? '🌼 Отлично! Ещё один шаг сделан.' : 'Задача снова в фокусе.');
};

window.deleteFocus = function deleteFocus() {
  delete state.focusByDate[dateKey()];
  saveState();
  renderFocus();
};

function addTask(event) {
  event.preventDefault();
  const title = $('taskTitleInput').value.trim();
  if (!title) return;
  const key = dateKey();
  const list = state.tasksByDate[key] || [];
  list.push({
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    title,
    time: $('taskTimeInput').value,
    priority: $('taskPriorityInput').value,
    completed: false,
    createdAt: new Date().toISOString(),
    carried: false
  });
  state.tasksByDate[key] = list;
  $('taskForm').reset();
  saveState();
  renderTasks();
}

function renderTasks() {
  const list = state.tasksByDate[dateKey()] || [];
  $('emptyTasks').classList.toggle('hidden', list.length > 0);
  $('taskList').innerHTML = list.map(task => `
    <article class="task-item ${task.completed ? 'completed' : ''} ${task.priority === 'high' ? 'priority-high' : task.priority === 'low' ? 'priority-low' : ''}">
      <input class="task-check" type="checkbox" ${task.completed ? 'checked' : ''} onchange="toggleTask('${task.id}')">
      <div>
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">${task.time ? `⏰ ${task.time}` : 'Без времени'}${task.carried ? ' · перенесено' : ''}</div>
      </div>
      <div class="task-actions">
        <button title="Перенести" onclick="carryTask('${task.id}')">↪</button>
        <button title="Удалить" onclick="deleteTask('${task.id}')">✕</button>
      </div>
    </article>
  `).join('');

  const completed = list.filter(t => t.completed).length;
  $('taskProgress').textContent = list.length ? `Выполнено ${completed} из ${list.length}` : '';
  maybeShowEndOfDay();
}

window.toggleTask = function toggleTask(id) {
  const task = (state.tasksByDate[dateKey()] || []).find(t => t.id === id);
  if (!task) return;
  task.completed = !task.completed;
  saveState();
  renderTasks();
  if (task.completed) showToast('✨ Супер! Так держать.');
};

window.deleteTask = function deleteTask(id) {
  state.tasksByDate[dateKey()] = (state.tasksByDate[dateKey()] || []).filter(t => t.id !== id);
  saveState();
  renderTasks();
};

window.carryTask = function carryTask(id) {
  const currentKey = dateKey();
  const task = (state.tasksByDate[currentKey] || []).find(t => t.id === id);
  if (!task) return;
  const nextKey = nextWorkdayKey(new Date(), state.profile.workdays);
  state.tasksByDate[nextKey] = state.tasksByDate[nextKey] || [];
  state.tasksByDate[nextKey].push({ ...task, id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, completed: false, carried: true });
  state.tasksByDate[currentKey] = state.tasksByDate[currentKey].filter(t => t.id !== id);
  saveState();
  renderTasks();
  showToast(`Задача перенесена на ${formatDate(nextKey)}.`);
};

function rolloverTasksIfNeeded() {
  const today = dateKey();
  if (!state.lastOpenedDate) {
    state.lastOpenedDate = today;
    saveState();
    return;
  }
  if (state.lastOpenedDate === today || !state.profile) return;

  const previousTasks = state.tasksByDate[state.lastOpenedDate] || [];
  const unfinished = previousTasks.filter(t => !t.completed);
  if (unfinished.length) {
    state.tasksByDate[today] = state.tasksByDate[today] || [];
    const existingTitles = new Set(state.tasksByDate[today].map(t => t.title));
    unfinished.forEach(task => {
      if (!existingTitles.has(task.title)) {
        state.tasksByDate[today].push({ ...task, id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, completed: false, carried: true });
      }
    });
  }
  state.lastOpenedDate = today;
  saveState();
}

function renderReminders() {
  const reminders = buildReminders();
  $('reminderList').innerHTML = reminders.length ? reminders.map(r => `
    <div class="reminder-item"><span>${r.label}</span><span class="reminder-time">${r.time}</span></div>
  `).join('') : '<p class="muted">На сегодня напоминаний нет.</p>';
}

function buildReminders() {
  const now = new Date();
  if (!state.profile.workdays.includes(now.getDay())) return [];
  const start = state.profile.workStart;
  const end = state.profile.workEnd;
  const reminders = [
    { label: '🧘 Небольшая разминка', time: addMinutesToTime(start, 90) },
    { label: '🧘 Ещё одна разминка', time: addMinutesToTime(end, -120) },
    { label: '🌙 Подвести итоги дня', time: end }
  ];
  const lunch = state.lunchByDate[dateKey()];
  if (lunch?.hasLunch) reminders.splice(1, 0, { label: '🍽️ Начало обеда', time: lunch.start });
  return reminders.sort((a,b) => a.time.localeCompare(b.time));
}

async function requestNotifications() {
  if (!('Notification' in window)) return showToast('Этот браузер не поддерживает уведомления.');
  const permission = await Notification.requestPermission();
  showToast(permission === 'granted' ? 'Уведомления включены.' : 'Уведомления не разрешены.');
  if (permission === 'granted') scheduleReminders();
}

function scheduleReminders() {
  reminderTimers.forEach(clearTimeout);
  reminderTimers = [];
  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  const now = new Date();
  buildReminders().forEach(reminder => {
    const target = timeToday(reminder.time);
    const delay = target - now;
    if (delay > 0 && delay < 24 * 60 * 60 * 1000) {
      reminderTimers.push(setTimeout(() => new Notification('Peach Day', { body: reminder.label }), delay));
    }
  });
}

function maybeShowEndOfDay() {
  const now = new Date();
  const end = timeToday(state.profile.workEnd);
  const isWorkday = state.profile.workdays.includes(now.getDay());
  const shouldShow = isWorkday && now >= end;
  $('endOfDayCard').classList.toggle('hidden', !shouldShow);
  if (!shouldShow) return;
  const list = state.tasksByDate[dateKey()] || [];
  const completed = list.filter(t => t.completed).length;
  $('daySummary').textContent = `Сегодня выполнено ${completed} из ${list.length} задач. Невыполненные дела перейдут на следующий рабочий день.`;
}

function renderMoodButtons() {
  const moods = ['😫','😕','😐','🙂','😄'];
  const saved = state.moodByDate[dateKey()];
  selectedMood = saved?.mood || null;
  $('moodNote').value = saved?.note || '';
  $('moodButtons').innerHTML = moods.map(mood => `<button class="mood-button ${selectedMood === mood ? 'selected' : ''}" onclick="selectMood('${mood}')">${mood}</button>`).join('');
}

window.selectMood = function selectMood(mood) {
  selectedMood = mood;
  renderMoodButtons();
};

function saveMood() {
  if (!selectedMood) return showToast('Выберите настроение.');
  state.moodByDate[dateKey()] = { mood: selectedMood, note: $('moodNote').value.trim(), savedAt: new Date().toISOString() };
  saveState();
  showToast('Итог дня сохранён. Пора отдыхать 🌙');
}

function pickDailyPhrase(category, list, dayKey) {
  if (!list?.length) return '';
  const memory = state.phraseMemory[category] || {};
  if (memory.dayKey === dayKey && memory.phrase) return memory.phrase;
  const candidates = list.filter(item => item !== memory.phrase);
  const pool = candidates.length ? candidates : list;
  const phrase = pool[Math.floor(Math.random() * pool.length)];
  state.phraseMemory[category] = { phrase, dayKey };
  saveState();
  return phrase;
}

function timeToday(hhmm) {
  const [hours, minutes] = hhmm.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
}

function addMinutesToTime(hhmm, minutesToAdd) {
  const [h,m] = hhmm.split(':').map(Number);
  const total = (h * 60 + m + minutesToAdd + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2,'0')}:${String(total % 60).padStart(2,'0')}`;
}

function formatDuration(ms) {
  const minutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours} ч ${rest} мин` : `${rest} мин`;
}

function nextWorkdayKey(fromDate, workdays) {
  const date = new Date(fromDate);
  for (let i = 0; i < 14; i++) {
    date.setDate(date.getDate() + 1);
    if (workdays.includes(date.getDay())) return dateKey(date);
  }
  return dateKey(date);
}

function formatDate(key) {
  return new Date(`${key}T12:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
}

function showToast(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.add('hidden'), 2800);
}

init();
