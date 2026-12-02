  // ============================================================
  // PATCH v4: Модули "Пульс" (Профиль, Оценка 360, Аналитика)
  // ============================================================

  // ---------- 8. Расширенный профиль сотрудника ----------
  window.openEmployeeProfile = function(employeeId) {
    const e = emp(employeeId);
    if (!e) return toast('Сотрудник не найден');
    
    // Имитация данных для профиля
    const goals = [
      { title: 'Увеличить продажи на 15%', progress: 75, status: 'В работе' },
      { title: 'Пройти курс "Переговоры"', progress: 100, status: 'Выполнено' }
    ];
    const feedbacks = [
      { from: 'Руководитель', text: 'Отлично справляется с задачами, проявляет инициативу.', score: 5 },
      { from: 'Коллега', text: 'Всегда помогает с сложными клиентами.', score: 4.8 }
    ];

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
          <button class="btn primary" style="margin-top:10px" onclick="toast('Запрос на оценку 360 отправлен коллегам')">Запросить оценку 360</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
  };

  // Перехватываем клик по сотруднику, чтобы открывать наш профиль
  const origOpenDetail = window.openDetail;
  window.openDetail = function(kind, key, silent) {
    if (kind === 'person') {
      return window.openEmployeeProfile(key);
    }
    return origOpenDetail.apply(this, arguments);
  };

  // ---------- 9. Модуль "Оценка и опросы" в сайдбар ----------
  // Добавляем пункт меню (инжектим в DOM после загрузки)
  function injectSurveysMenu() {
    const navGroups = document.querySelectorAll('.navgrp');
    const workCabinets = Array.from(navGroups).find(el => el.textContent.includes('РАБОЧИЕ КАБИНЕТЫ'));
    
    if (workCabinets && !document.getElementById('nav-surveys')) {
      const btn = document.createElement('button');
      btn.id = 'nav-surveys';
      btn.className = 'nav';
      btn.innerHTML = '<span class="ico">📊</span>Оценка и опросы';
      btn.onclick = () => go('surveys');
      
      // Вставляем перед "Развитие персонала"
      const targetNav = Array.from(document.querySelectorAll('.nav')).find(el => el.textContent.includes('Развитие персонала'));
      if (targetNav) {
        targetNav.parentNode.insertBefore(btn, targetNav);
      } else {
        workCabinets.parentNode.insertBefore(btn, workCabinets.nextSibling);
      }
    }
  }

  // Обработка страницы "surveys"
  const origRenderContentV4 = window.renderContent;
  window.renderContent = function() {
    origRenderContentV4.apply(this, arguments);
    injectSurveysMenu();

    // Если мы на странице опросов
    if (state.page === 'surveys') {
      const main = document.querySelector('main');
      if (main) {
        main.innerHTML = `
          <div class="hrow">
            <div><h1>Оценка и опросы</h1><div class="sub">Оценка 360, пульс-опросы вовлеченности и тесты</div></div>
            <div class="quick">
              <button class="btn primary" onclick="toast('Конструктор опросов в разработке')">+ Создать опрос</button>
            </div>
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
  };

  // ---------- 10. AI-Аналитика (Риски) для Директора ----------
  const origDirectorRender = window.director;
  if (typeof origDirectorRender === 'function') {
    window.director = function(embedded) {
      const html = origDirectorRender.apply(this, arguments);
      if (embedded) return html; // Встраиваем только в основной вид
      
      // Добавляем блок рисков в конец страницы директора
      setTimeout(() => {
        const main = document.querySelector('main');
        if (main && !document.getElementById('ai-risks')) {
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
      }, 100);
      return html;
    };
  }

  // Инициализация
  ensureModel();
  persist();

})();
