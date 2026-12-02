const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
let scheduleItems = [];
let activeDay = (new Date().getDay() + 6) % 7;

async function init() {
  renderNavbar("home");
  const theme = await applyTheme();

  const hero = document.getElementById("hero");
  if (theme && theme.heroVideoUrl) {
    const video = document.createElement("video");
    video.src = theme.heroVideoUrl;
    video.autoplay = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    hero.insertBefore(video, hero.firstChild);
  }

  const [user, news, schedule, trivia] = await Promise.all([
    fetchMe(),
    fetch("/api/admin/content?type=news").then((r) => r.json()),
    fetch("/api/admin/content?type=schedule").then((r) => r.json()),
    fetch("/api/admin/content?type=trivia").then((r) => r.json()),
  ]);

  renderNews(news);
  scheduleItems = schedule;
  renderDayPills();
  renderSchedule();
  renderTrivia(trivia);

  const library = await fetch("/api/library").then((r) => r.json());
  const activeCount = library.filter((i) => i.status === "IN_PROGRESS").length;
  const completedCount = library.filter((i) => i.status === "COMPLETED").length;
  renderUserDock(user, activeCount, completedCount);
}

function renderNews(items) {
  const el = document.getElementById("news-container");
  if (!items.length) {
    el.innerHTML = `<div class="empty-state">No news posted yet. Admin can add posts from the admin panel.</div>`;
    return;
  }
  el.innerHTML = `<div class="news-grid">${items
    .slice(0, 3)
    .map(
      (n) => `
      <article class="news-card">
        <div class="news-image">
          ${n.imageUrl ? `<img src="${n.imageUrl}" alt="">` : ""}
          <span class="news-tag">${escapeHtml(n.tag)}</span>
        </div>
        <div class="news-body">
          <p class="news-time">${timeAgo(n.createdAt)}</p>
          <h3 class="news-headline">${escapeHtml(n.headline)}</h3>
        </div>
      </article>`
    )
    .join("")}</div>`;
}

function renderDayPills() {
  const el = document.getElementById("day-pills");
  el.innerHTML = DAYS.map(
    (d, i) => `<button class="day-pill ${i === activeDay ? "active" : ""}" data-day="${i}">${d}</button>`
  ).join("");
  el.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeDay = Number(btn.dataset.day);
      renderDayPills();
      renderSchedule();
    });
  });
}

function renderSchedule() {
  const el = document.getElementById("schedule-container");
  const items = scheduleItems.filter((i) => i.dayOfWeek === activeDay);
  if (!items.length) {
    el.innerHTML = `<div class="empty-state">Nothing scheduled for this day yet.</div>`;
    return;
  }
  el.innerHTML = `<div class="schedule-list">${items
    .map(
      (i) => `
      <div class="schedule-row">
        <span class="schedule-title"><span class="schedule-dot"></span>${escapeHtml(i.title)}</span>
        <span class="schedule-time">Ep ${i.episode} &nbsp; ${escapeHtml(i.airTime)}</span>
      </div>`
    )
    .join("")}</div>`;
}

let triviaIndex = 0;
let triviaFacts = [];
function renderTrivia(facts) {
  triviaFacts = facts;
  const el = document.getElementById("trivia-container");
  if (!facts.length) {
    el.innerHTML = "";
    return;
  }
  drawTrivia();
  function drawTrivia() {
    const f = triviaFacts[triviaIndex % triviaFacts.length];
    el.innerHTML = `
      <div class="trivia-box">
        <div>
          <h2 style="margin:0 0 8px;font-size:1.05rem;">💡 Mind-Blowing Anime Trivia</h2>
          <span class="trivia-tag">FACT #${triviaIndex + 1} // ${escapeHtml(f.tag)}</span>
          <p style="margin:6px 0 0;font-size:0.9rem;color:rgba(255,255,255,0.8);">${escapeHtml(f.fact)}</p>
        </div>
        <button class="trivia-next" id="next-fact">Next Fact ⟳</button>
      </div>`;
    document.getElementById("next-fact").addEventListener("click", () => {
      triviaIndex++;
      drawTrivia();
    });
  }
}

init();
