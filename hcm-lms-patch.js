/* ============================================================
   HCM + LMS PATCH v5 (Full) — Профиль, Роли, Оценка, Аналитика
   ============================================================ */
(function () {
  'use strict';
  if (window.__HCM_LMS_PATCH__) return;
  window.__HCM_LMS_PATCH__ = true;

  // ---------- 1. Права по ролям ----------
  const PERMS = {
    director: ['course.create', 'course.edit', 'rule.apply', 'report.view', 'scorm.import', 'enroll.manage', 'hh.sync'],
    hr:       ['enroll.manage', 'report.view', 'rule.apply', 'hh.sync'],
    recruit:  ['report.view', 'hh.sync'],
    talent:   ['course.create', 'course.edit', 'rule.apply', 'report.view', 'scorm.import', 'enroll.manage']
  };
  window.can = (action) => (PERMS[state.role] || []).includes(action);

  // ---------- 2. Расширение модели ----------
  function ensureModel() {
    db.courses = db.courses || [];
    db.enrollments = db.enrollments || [];
    db.rules = db.rules || [
      { id: 'RUL-001', event: 'hire',     condition: 'все новые сотрудники', courseId: 'CRS-008', active: true,  note: 'Адаптация при найме' },
      { id: 'RUL-002', event: 'transfer', condition: 'смена должности',        courseId: 'CRS-005', active: true,  note: 'Курс по продукту при переводе' },
      { id: 'RUL-003', event: 'compliance', condition: 'ежегодно, все',        courseId: 'CRS-002', active: true,  note: 'Обязательный комплаенс' }
    ];
    db.notifications = db.notifications || [];
    db.certificates = db.certificates || [];
    
    db.courses.forEach(c => {
      if (!c.modules) {
        c.modules = [
          { id: id('MOD'), title: 'Введение', type: 'text',  content: 'Добро пожаловать в курс «' + c.title + '».' },
          { id: id('MOD'), title: 'Ключевые понятия', type: 'video', content: 'demo-video.mp4', duration: '5 мин' },
          { id: id('MOD'), title: 'Итоговый тест', type: 'quiz', questions: [{ q: 'Что главное в курсе?', options: ['Практика', 'Теория', 'Ничего'], correct: 0 }] }
        ];
      }
    });
  }

  // ---------- 3. Логика назначения ----------
  function assignCourse(employeeId, courseId, source) {
    const exists = db.enrollments.find(e => e.employeeId === employeeId && e.courseId === courseId);
    if (exists) return exists;
    const enr = { id: id('ENR'), employeeId, courseId, status: 'Назначено', progress: 0, source: source || 'manual', createdAt: new Date().toISOString().slice(0, 10) };
    db.enrollments.push(enr);
    log('Назначен курс ' + (course(courseId)?.title || courseId) + ' для ' + name(employeeId), enr.id);
    return enr;
  }

  window.applyRules = function() {
    if (!can('rule.apply')) return toast('Нет прав на применение правил');
    let created = 0;
    db.rules.filter(r => r.active).forEach(r => {
      let targets = [];
      if (r.event === 'hire') targets = db.people.slice(-10);
      if (r.event === 'transfer') targets = db.people.filter(p => p.position.includes('Руководитель')).slice(0, 5);
      if (r.event === 'compliance') targets = db.people.slice(0, 30);
      targets.forEach(p => { if (assignCourse(p.id, r.courseId, 'rule:' + r.id)) created++; });
    });
    persist();
    toast('Правила применены. Новых назначений: ' + created);
    renderContent();
  };

  // ---------- 4. Конструктор курса ----------
  window.openCourseBuilder = function (courseId) {
    if (!can('course.create') && !can('course.edit')) return toast('Нет прав на создание курсов');
    const c = courseId ? course(courseId) : { id: id('CRS'), title: '', category: 'Новый', duration: '0 ч', modules: [] };
    const modal = document.createElement('div');
    modal.className = 'drawerbg';
    modal.innerHTML = `
      <div class="drawer" style="width:min(720px,100%)">
        <div class="drawerhead"><h2>${courseId ? 'Редактор курса' : 'Новый курс'}</h2>
          <button class="btn" onclick="this.closest('.drawerbg').remove()">✕</button></div>
        <div class="formgrid">
          <div><label>Название</label><input class="field" id="cb-title" value="${esc(c.title)}"></div>
          <div><label>Категория</label><input class="field" id="cb-cat" value="${esc(c.category)}"></div>
        </div>
        <div class="formfull"><label>Модули</label><div id="cb-mods"></div>
          <button class="btn mini" onclick="addModuleRow()">+ Модуль</button></div>
        <div class="formfull"><button class="btn primary" onclick="saveCourse('${c.id}')">Сохранить курс</button></div>
      </div>`;
    document.body.appendChild(modal);
    window.__cbModules = (c.modules || []).map(m => ({ ...m }));
    window.__cbCourseId = courseId || null;
    renderModuleRows();
  };

  window.addModuleRow = function () {
    window.__cbModules.push({ id: id('MOD'), title: '', type: 'text', content: '' });
    renderModuleRows();
  };
  window.removeModuleRow = function (i) { window.__cbModules.splice(i, 1); renderModuleRows(); };
  function renderModuleRows() {
    const box = document.getElementById('cb-mods');
    if (!box) return;
    box.innerHTML = window.__cbModules.map((m, i) => `
      <div class="card" style="margin:8px 0;padding:10px">
        <div class="formgrid">
          <div><label>Название модуля</label><input class="field" value="${esc(m.title)}" oninput="__cbModules[${i}].title=this.value"></div>
          <div><label>Тип</label><select class="field" onchange="__cbModules[${i}].type=this.value">
            <option ${m.type==='text'?'selected':''}>text</option>
            <option ${m.type==='video'?'selected':''}>video</option>
            <option ${m.type==='quiz'?'selected':''}>quiz</option>
          </select></div>
        </div>
        <div class="formfull"><label>Содержимое / URL</label><input class="field" value="${esc(m.content || '')}" oninput="__cbModules[${i}].content=this.value"></div>
        <button class="btn mini" onclick="removeModuleRow(${i})">Удалить модуль</button>
      </div>`).join('') || '<div class="tiny">Модулей пока нет</div>';
  }

  window.saveCourse = function (courseId) {
    const title = document.getElementById('cb-title').value.trim();
    const cat = document.getElementById('cb-cat').value.trim() || 'Без категории';
    if (!title) return toast('Укажите название курса');
    const mods = window.__cbModules.filter(m => m.title);
    if (!mods.length) return toast('Добавьте хотя бы один модуль');
    let c = db.courses.find(x => x.id === courseId);
    if (c) { c.title = title; c.category = cat; c.modules = mods; log('Обновлён курс ' + title, c.id); }
    else { c = { id: id('CRS'), title, category: cat, duration: mods.length + ' ч', modules: mods }; db.courses.push(c); log('Создан курс ' + title, c.id); }
    persist();
    document.querySelector('.drawerbg')?.remove();
    toast('Курс сохранён');
    renderContent();
  };

  // ---------- 5. Прохождение курса ----------
  window.openCoursePlayer = function (enrollmentId) {
    const e = db.enrollments.find(x => x.id === enrollmentId);
    if (!e) return toast('Назначение не найдено');
    const c = course(e.courseId);
    if (!c) return toast('Курс не найден');
    const modal = document.createElement('div');
    modal.className = 'drawerbg';
    modal.innerHTML = `
      <div class="drawer" style="width:min(760px,100%)">
        <div class="drawerhead"><h2>${esc(c.title)}</h2>
          <button class="btn" onclick="this.closest('.drawerbg').remove()">✕</button></div>
        <div class="tiny">Сотрудник: ${esc(name(e.employeeId))} · Прогресс: <b id="cp-progress">${e.progress}%</b></div>
        <div id="cp-body" style="margin-top:14px"></div>
        <div class="formfull"><button class="btn primary" onclick="completeCourse('${e.id}')">Завершить курс</button></div>
      </div>`;
    document.body.appendChild(modal);
    window.__cpModules = c.modules.map(m => ({ ...m }));
    window.__cpDone = c.modules.map(() => false);
    renderPlayer(e);
  };

  function renderPlayer(e) {
    const body = document.getElementById('cp-body');
    if (!body) return;
    body.innerHTML = window.__cpModules.map((m, i) => `
      <div class="card" style="margin:8px 0;padding:12px">
        <div class="hbar-top"><strong>${i + 1}. ${esc(m.title)}</strong>
          <span class="badge ${window.__cpDone[i] ? '' : 'gray'}">${window.__cpDone[i] ? 'Пройден' : m.type}</span></div>
        ${m.type === 'text' ? `<p class="tiny">${esc(m.content || 'Текстовый урок')}</p>` : ''}
        ${m.type === 'video' ? `<div style="background:#000;color:#fff;padding:40px;text-align:center;border-radius:8px">▶ ${esc(m.content || 'Видео')}</div>` : ''}
        ${m.type === 'quiz' ? `<div><p class="tiny">Вопрос: ${esc(m.questions?.[0]?.q || 'Тест')}</p>
          ${(m.questions?.[0]?.options || ['Да', 'Нет']).map((o, oi) => `<button class="btn mini" onclick="answerQuiz(${i},${oi})">${esc(o)}</button>`).join(' ')}</div>` : ''}
        <button class="btn mini" style="margin-top:8px" onclick="markModule(${i})">Отметить пройденным</button>
      </div>`).join('');
  }

  window.markModule = function (i) { window.__cpDone[i] = true; renderPlayer(); };
  window.answerQuiz = function (i, oi) {
    const m = window.__cpModules[i];
    const correct = m.questions?.[0]?.correct ?? 0;
    if (oi === correct) { window.__cpDone[i] = true; toast('Верно!'); } else toast('Неверно, попробуйте ещё');
    renderPlayer();
  };

  window.completeCourse = function (enrollmentId) {
    const e = db.enrollments.find(x => x.id === enrollmentId);
    if (!e) return;
    const done = (window.__cpDone || []).filter(Boolean).length;
    const pct = Math.round(done / (window.__cpModules || []).length * 100);
    e.progress = pct;
    e.status = pct >= 100 ? 'Завершено' : 'В процессе';
    if (pct >= 100) {
      db.certificates.push({ id: id('CRT'), enrollmentId, employeeId: e.employeeId, courseId: e.courseId, issued: new Date().toISOString().slice(0, 10), number: 'CERT-' + Math.floor(Math.random() * 9000 + 1000) });
      log('Курс завершён: ' + (course(e.courseId)?.title || '') + ' — ' + name(e.employeeId), enrollmentId);
    }
    persist();
    document.querySelector('.drawerbg')?.remove();
    toast(pct >= 100 ? 'Курс завершён, сертификат выдан' : 'Прогресс сохранён: ' + pct + '%');
    renderContent();
  };

  // ---------- 6. Имитация интеграции с hh.ru ----------
  window.syncHhRu = function() {
    if (!can('hh.sync')) return toast('Нет прав на синхронизацию с hh.ru');
    toast('Подключение к API hh.ru...');
    
    setTimeout(() => {
      const newVacancies = [
        { id: 'VAC-HH-1', title: 'Senior Frontend (hh.ru)', unit: 'ИТ', status: 'Открыта', priority: 'Высокий', created: new Date().toISOString().slice(0, 10), salary: '200–250 тыс ₽' },
        { id: 'VAC-HH-2', title: 'Менеджер по продажам (hh.ru)', unit: 'Продажи', status: 'Открыта', priority: 'Средний', created: new Date().toISOString().slice(0, 10), salary: '100–150 тыс ₽' }
      ];
      const newCandidates = [
        { id: 'CAN-HH-1', name: 'Иванов Иван (hh.ru)', vacancyId: 'VAC-HH-1', stage: 'Новый', source: 'hh.ru', note: 'Импортирован через API', email: 'ivanov@example.com' },
        { id: 'CAN-HH-2', name: 'Петрова Анна (hh.ru)', vacancyId: 'VAC-HH-1', stage: 'Скрининг', source: 'hh.ru', note: 'Импортирован через API', email: 'petrova@example.com' },
        { id: 'CAN-HH-3', name: 'Сидоров Петр (hh.ru)', vacancyId: 'VAC-HH-2', stage: 'Интервью', source: 'hh.ru', note: 'Импортирован через API', email: 'sidorov@example.com' }
      ];
      db.vacancies.push(...newVacancies);
      db.candidates.push(...newCandidates);
      persist();
      log('Синхронизация с hh.ru: добавлено 2 вакансии и 3 кандидата', 'hh.ru');
      toast('Успешно синхронизировано с hh.ru!');
      go('recruit', 'vacancies'); // Принудительная перерисовка
    }, 1200);
  };

  // ---------- 7. Расширенный профиль сотрудника ----------
  window.openEmployeeProfile = function(employeeId) {
    const e = emp(employeeId);
    if (!e) return toast('Сотрудник не найден');
    
    // Имитация данных
    const goals = [
      { title: 'Увеличить продажи на 15%', progress: 75, status: 'В работе' },
      { title: 'Пройти курс "Переговоры"', progress: 100, status: 'Выполнено' }
    ];
    const feedbacks = [
      { from: 'Руководитель', text: 'Отлично справляется с задачами, проявляет инициативу.', score: 5 },
      { from: 'Коллега', text: 'Всегда помогает с сложными клиентами.', score: 4.8 }
    ];

    // Контекстное меню в зависимости от роли
    let roleActions = '';
    if (state.role === 'hr') {
      roleActions = `
        <button class="btn" onclick="toast('Открыт профиль для редактирования')">✏️ Редактировать</button>
        <button class="btn" onclick="toast('Отпуск согласован')">🏖️ Согласовать отпуск</button>
        <button class="btn" onclick="toast('Сформирован приказ')">📄 Создать приказ</button>`;
    } else if (state.role === 'recruit') {
      roleActions = `
        <button class="btn" onclick="toast('Добавлен в кадровый резерв')">⭐ В кадровый резерв</button>
        <button class="btn" onclick="toast('Запланировано интервью')">🗓️ Назначить встречу</button>`;
    } else if (state.role === 'talent') {
      roleActions = `
        <button class="btn primary" onclick="toast('Назначен курс')">📚 Назначить курс</button>
        <button class="btn" onclick="toast('Запрошена оценка 360')">📊 Оценка 360</button>
        <button class="btn" onclick="toast('Создан ИПР')">🎯 Создать ИПР</button>`;
    } else {
      roleActions = `
        <button class="btn primary" onclick="toast('Назначен курс')">📚 Назначить курс</button>
        <button class="btn" onclick="toast('Сформирован отчет')">📈 Отчет по сотруднику</button>`;
    }

    const modal = document.createElement('div');
    modal.className = 'drawerbg';
    modal.innerHTML = `
      <div class="drawer" style="width:min(800px,100%)">
        <div class="drawerhead">
          <div>
            <h2>${esc(e.name)}</h2>
            <div class="tiny">${esc(e.position)} · ${esc(e.unit)}</div>
          </div>
          <button class="btn" onclick="this.closest('.drawerbg').remove()">✕</button>
        </div>
        
        <div class="tabs" style="margin-bottom:15px">
          <button class="tab active" onclick="document.getElementById('prof-tab-1').style.display='block';document.getElementById('prof-tab-2').style.display='none'">О сотруднике</button>
          <button class="tab" onclick="document.getElementById('prof-tab-1').style.display='none';document.getElementById('prof-tab-2').style.display='block'">Цели и Оценка</button>
        </div>

        <div id="prof-tab-1">
          <div class="detail"><span>ID:</span><span>${e.id}</span></div>
          <div class="detail"><span>Локация:</span><span>${e.location}</span></div>
          <div class="detail"><span>Дата приёма:</span><span>${e.start}</span></div>
          <div class="detail"><span>Тип занятости:</span><span>${e.employment}</span></div>
          <div class="detail"><span>Руководитель:</span><span>${e.manager}</span></div>
          <br>
          <h3>Карьерный трек</h3>
          <div class="workflow">
            <div class="step">Стажер (2020)</div>
            <div class="step">Специалист (2022)</div>
            <div class="step current">${esc(e.position)} (Сейчас)</div>
            <div class="step">Руководитель (План)</div>
          </div>
        </div>

        <div id="prof-tab-2" style="display:none">
          <h3>Цели (KPI)</h3>
          ${goals.map(g => `
            <div class="card" style="margin-bottom:10px;padding:12px">
              <div class="hbar-top"><strong>${g.title}</strong><span class="badge ${g.progress===100?'':'orange'}">${g.status}</span></div>
              <div class="track"><div class="fill" style="width:${g.progress}%"></div></div>
            </div>
          `).join('')}
          
          <h3 style="margin-top:20px">Обратная связь (360°)</h3>
          ${feedbacks.map(f => `
            <div class="card" style="margin-bottom:10px;padding:12px">
              <div class="tiny"><strong>${f.from}</strong> · Оценка: ${f.score}/5</div>
              <p>"${f.text}"</p>
            </div>
          `).join('')}
        </div>

        <div style="margin-top:20px; padding-top:15px; border-top:1px solid var(--border); display:flex; gap:10px; flex-wrap:wrap;">
          ${roleActions}
        </div>
      </div>`;
    document.body.appendChild(modal);
  };

  // Надежный перехват кликов по строкам таблицы сотрудников
  document.addEventListener('click', function(e) {
    const row = e.target.closest('tr');
    if (row && state.page === 'people') {
      const firstCell = row.querySelector('td');
      if (firstCell && firstCell.textContent.includes('EMP-')) {
        e.preventDefault();
        e.stopPropagation();
        const empId = firstCell.textContent.trim();
        window.openEmployeeProfile(empId);
      }
    }
  }, true);

  // ---------- 8. Модуль "Оценка и опросы" ----------
  function injectSurveysMenu() {
    const navs = document.querySelectorAll('.navgrp');
    const workCabinets = Array.from(navs).find(el => el.textContent.includes('РАБОЧИЕ КАБИНЕТЫ'));
    
    if (workCabinets && !document.getElementById('nav-surveys')) {
      const btn = document.createElement('button');
      btn.id = 'nav-surveys';
      btn.className = 'nav';
      btn.innerHTML = '<span class="ico">📊</span>Оценка и опросы';
      btn.onclick = () => go('surveys');
      
      const targetNav = Array.from(document.querySelectorAll('.nav')).find(el => el.textContent.includes('Развитие персонала'));
      if (targetNav) {
        targetNav.parentNode.insertBefore(btn, targetNav);
      } else {
        workCabinets.parentNode.insertBefore(btn, workCabinets.nextSibling);
      }
    }
  }

  // ---------- 9. Обработка рендера (вкладки, страницы, аналитика) ----------
  const origRenderContent = window.renderContent;
  if (typeof origRenderContent === 'function') {
    window.renderContent = function () {
      origRenderContent.apply(this, arguments);
      injectSurveysMenu();

      // 1. Вкладки в "Развитие персонала"
      if (state.page === 'talent') {
        const tabsContainer = document.querySelector('.tabs');
        if (tabsContainer && !tabsContainer.innerHTML.includes('tab-rules')) {
          tabsContainer.insertAdjacentHTML('beforeend', `
            <button class="tab ${state.tab==='rules'?'active':''}" onclick="go('talent','rules')" id="tab-rules">Правила назначения</button>
            <button class="tab ${state.tab==='scorm'?'active':''}" onclick="go('talent','scorm')" id="tab-scorm">Импорт SCORM</button>
          `);
        }
        
        const main = document.querySelector('main');
        if (state.tab === 'rules' && main && !document.getElementById('rules-content')) {
          main.innerHTML = `
            <div class="uxtrail"><button class="btn mini uxback" onclick="go('home')">← Назад</button><div class="breadcrumbs"><button onclick="go('home')">Главная</button><span>›</span><span>Правила назначения</span></div></div>
            <h1>Правила назначения</h1><p class="sub">Автоматическое назначение курсов при событиях в HCM.</p>
            <div class="card">
              <table style="width:100%">
                <tr><th>Событие</th><th>Условие</th><th>Курс</th><th>Действие</th></tr>
                ${db.rules.map(r => `<tr><td>${esc(r.event)}</td><td>${esc(r.condition)}</td><td>${esc(course(r.courseId)?.title || r.courseId)}</td><td><button class="btn mini primary" onclick="applyRules()">Применить сейчас</button></td></tr>`).join('')}
              </table>
            </div>`;
          document.getElementById('rules-content').removeAttribute('id');
        }

        if (state.tab === 'scorm' && main && !document.getElementById('scorm-content')) {
          main.innerHTML = `
            <div class="uxtrail"><button class="btn mini uxback" onclick="go('home')">← Назад</button><div class="breadcrumbs"><button onclick="go('home')">Главная</button><span>›</span><span>Импорт SCORM</span></div></div>
            <h1>Импорт SCORM</h1><p class="sub">Загрузка внешних курсов.</p>
            <div class="card"><p class="tiny">Выберите файл .zip — прототип создаст курс с модулями.</p>
            <input type="file" class="field" id="scorm-file" accept=".zip"><button class="btn primary" style="margin-top:10px" onclick="fakeScormImport()">Импортировать</button></div>`;
          document.getElementById('scorm-content').removeAttribute('id');
        }
      }

      // 2. Вкладка hh.ru в "Подбор персонала"
      if (state.page === 'recruit') {
        const tabsContainer = document.querySelector('.tabs');
        if (tabsContainer && !tabsContainer.innerHTML.includes('tab-hh')) {
          tabsContainer.insertAdjacentHTML('beforeend', `
            <button class="tab ${state.tab==='hh'?'active':''}" onclick="go('recruit','hh')" id="tab-hh">Интеграция hh.ru</button>
          `);
        }

        const main = document.querySelector('main');
        if (state.tab === 'hh' && main && !document.getElementById('hh-content')) {
          main.innerHTML = `
            <div class="uxtrail"><button class="btn mini uxback" onclick="go('home')">← Назад</button><div class="breadcrumbs"><button onclick="go('home')">Главная</button><span>›</span><span>Интеграция hh.ru</span></div></div>
            <h1>Интеграция с hh.ru</h1><p class="sub">Синхронизация вакансий и кандидатов через официальное API.</p>
            <div class="card" style="max-width:600px">
              <div class="panelalert" style="margin-bottom:15px"><b>Внимание:</b> Это демонстрация. В реальности для работы потребуется настроить OAuth-авторизацию на dev.hh.ru и прокси-сервер.</div>
              <p class="tiny">Нажмите кнопку ниже, чтобы имитировать запрос к API hh.ru и загрузить тестовые данные.</p>
              <button class="btn primary" style="margin-top:10px" onclick="syncHhRu()">🔄 Синхронизировать с hh.ru</button>
            </div>`;
          document.getElementById('hh-content').removeAttribute('id');
        }
      }

      // 3. Страница "Оценка и опросы"
      if (state.page === 'surveys') {
        const main = document.querySelector('main');
        if (main) {
          main.innerHTML = `
            <div class="hrow">
              <div><h1>Оценка и опросы</h1><div class="sub">Оценка 360, пульс-опросы вовлеченности и тесты</div></div>
              <div class="quick"><button class="btn primary" onclick="toast('Конструктор опросов в разработке')">+ Создать опрос</button></div>
            </div>
            <div class="grid four">
              ${kpi('Активные опросы', 2, 'Требуют внимания')}
              ${kpi('Оценка 360', 14, 'Завершено в этом месяце')}
              ${kpi('eNPS', '72%', 'Индекс лояльности')}
              ${kpi('Ответов', 245, 'Всего за месяц')}
            </div>
            <div style="height:14px"></div>
            <div class="split">
              ${box('Активные кампании', `
                <div class="activity">
                  <article><span class="dot"></span><div style="flex:1"><strong>Пульс-опрос: Удовлетворенность Q4</strong><div class="tiny">Анонимно · до 30 ноября</div></div><span class="badge orange">Идет сбор</span></article>
                  <article><span class="dot"></span><div style="flex:1"><strong>Оценка 360: Отдел продаж</strong><div class="tiny">14 участников · 8 завершили</div></div><span class="badge">В процессе</span></article>
                </div>
              `)}
              ${box('Результаты вовлеченности', `
                <div class="hbar"><div class="hbar-top"><span>Продажи</span><strong>82%</strong></div><div class="track"><div class="fill" style="width:82%"></div></div></div>
                <div class="hbar"><div class="hbar-top"><span>ИТ</span><strong>91%</strong></div><div class="track"><div class="fill" style="width:91%"></div></div></div>
                <div class="hbar"><div class="hbar-top"><span>Склад</span><strong>64%</strong></div><div class="track"><div class="fill" style="width:64%"></div></div></div>
                <div class="hbar"><div class="hbar-top"><span>Поддержка</span><strong>78%</strong></div><div class="track"><div class="fill" style="width:78%"></div></div></div>
              `)}
            </div>
          `;
        }
      }

      // 4. AI-Аналитика рисков для директора
      if (state.page === 'director' && !document.getElementById('ai-risks')) {
        const main = document.querySelector('main');
        if (main) {
          main.insertAdjacentHTML('beforeend', `
            <div id="ai-risks" style="margin-top:20px">
              <div class="card" style="border-left: 4px solid #b93936;">
                <h2 style="color: #b93936;">⚠️ AI-Аналитика: Риски оттока</h2>
                <p class="tiny">На основе вовлеченности, переработок и рыночных зарплат.</p>
                <table style="width:100%; margin-top:10px;">
                  <tr><th>Сотрудник</th><th>Отдел</th><th>Риск</th><th>Причина</th><th>Действие</th></tr>
                  <tr><td>Смирнова Анна</td><td>Продажи</td><td><span class="badge red">Высокий</span></td><td>Нет повышения 2 года</td><td><button class="btn mini">Обсудить карьеру</button></td></tr>
                  <tr><td>Фролов Максим</td><td>ИТ</td><td><span class="badge orange">Средний</span></td><td>Снижение eNPS</td><td><button class="btn mini">Назначить 1:1</button></td></tr>
                </table>
              </div>
            </div>
          `);
        }
      }

      // Кнопки в карточках
      const plusCourseBtn = Array.from(document.querySelectorAll('.btn')).find(b => b.textContent.includes('+ Курс'));
      if (plusCourseBtn) plusCourseBtn.onclick = (e) => { e.preventDefault(); openCourseBuilder(); };

      if (state.drawer && state.drawer.kind === 'enrollment') {
        setTimeout(() => {
          const drawer = document.querySelector('.drawer');
          if (drawer && !drawer.querySelector('.cp-launch')) {
            const b = document.createElement('button');
            b.className = 'btn primary cp-launch';
            b.style.marginTop = '15px';
            b.textContent = '▶ Пройти курс';
            b.onclick = () => openCoursePlayer(state.drawer.key);
            drawer.appendChild(b);
          }
        }, 50);
      }
    };
  }

  // Инициализация
  ensureModel();
  persist();
  if (typeof renderContent === 'function') renderContent();

})();
