/* ============================================================
   xxzraus Studio — общий скрипт портфолио
   ============================================================ */

(function () {
  "use strict";

  const TG = window.XXZRAUS || {};
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const esc = (value) =>
    String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const formatPrice = (value) =>
    new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(
      Math.round(value)
    ) + " ₽";

  const projectBySlug = (slug) =>
    (window.PROJECTS || []).find((project) => project.slug === slug);

  const previewLabel = (project) => {
    const labels = {
      overlayr: "overlayr / windows",
      monolith: "monolith.detail / desktop",
      "nail-loft": "naillof54.ru / desktop",
      "kadr-studio": "kadr.studio / windows",
      clipforge: "clipforge.local / desktop",
      prism: "prism.studio / windows",
    };
    return labels[project.slug] || project.slug + ".studio";
  };

  /* ---------- toast ---------- */

  let toastTimer = null;

  function toast(message) {
    let node = $(".toast");
    if (!node) {
      node = document.createElement("div");
      node.className = "toast";
      node.setAttribute("role", "status");
      node.setAttribute("aria-live", "polite");
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove("is-visible"), 4200);
  }

  /* ---------- clipboard ---------- */

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      /* fallback below */
    }

    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      area.style.pointerEvents = "none";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch (error) {
      return false;
    }
  }

  /* ---------- shared markup ---------- */

  function frameBar(label) {
    return `
      <div class="shot-bar" aria-hidden="true">
        <i></i><i></i><i></i>
        <span>${esc(label)}</span>
      </div>`;
  }

  function tagsMarkup(tags, limit) {
    return (tags || [])
      .slice(0, limit || tags.length)
      .map((tag) => `<span class="tag">${esc(tag)}</span>`)
      .join("");
  }

  function projectFrame(project) {
    return `
      <div class="shot-img">
        <img src="${esc(project.cover)}" alt="${esc(
      project.title + " — " + project.tagline
    )}" decoding="async">
      </div>`;
  }

  function renderHomeWorks() {
    const host = $("#selected-works");
    if (!host) return;

    const all = window.PROJECTS || [];
    const featured = projectBySlug("overlayr");
    const duo = ["monolith", "prism"].map(projectBySlug).filter(Boolean);
    if (!featured) return;

    const total = String(all.length).padStart(2, "0");

    host.innerHTML = `
      <a class="featured-work reveal" href="project.html?slug=${esc(featured.slug)}">
        <div class="shot">
          ${frameBar(previewLabel(featured))}
          ${projectFrame(featured)}
        </div>
        <div class="featured-content">
          <div>
            <div class="featured-index">
              <span>01 / ${esc(total)}</span>
              <span>${esc(featured.categoryLabel)} · ${esc(featured.year)}</span>
            </div>
            <h3>${esc(featured.title)}</h3>
            <p>${esc(featured.summary)}</p>
          </div>
          <div class="featured-foot">
            <div class="work-tags">${tagsMarkup(featured.tags)}</div>
            <span class="work-circle" aria-hidden="true">↗</span>
          </div>
        </div>
      </a>
      <div class="works-duo">
        ${duo
          .map(
            (project, index) => `
          <a class="work-card reveal reveal-delay-${index + 1}" href="project.html?slug=${esc(
              project.slug
            )}">
            <div class="shot">
              ${frameBar(previewLabel(project))}
              ${projectFrame(project)}
            </div>
            <div class="work-card-body">
              <div class="work-card-top">
                <span>0${index + 2} / ${esc(total)}</span>
                <span>${esc(project.categoryLabel)} · ${esc(project.year)}</span>
              </div>
              <h3>${esc(project.title)}</h3>
              <p>${esc(project.summary)}</p>
              <div class="project-card-foot">
                <div class="work-tags">${tagsMarkup(project.tags, 2)}</div>
                <span class="work-circle" aria-hidden="true">↗</span>
              </div>
            </div>
          </a>`
          )
          .join("")}
      </div>`;
  }

  function projectCardMarkup(project, index) {
    let modifier = "";
    if (index === 0) modifier = " project-card--wide";
    else if (index === 1) modifier = " project-card--narrow";
    else if (index === 2) modifier = " project-card--narrow";
    else if (index === 3) modifier = " project-card--wide";
    else if (index === 4) modifier = " project-card--wide";
    else if (index === 5) modifier = " project-card--narrow";
    else if (index === 6) modifier = " project-card--full";

    return `
      <a class="project-card${modifier} reveal" data-category="${esc(
      project.category
    )}" href="project.html?slug=${esc(project.slug)}">
        <div class="shot">
          ${frameBar(previewLabel(project))}
          ${projectFrame(project)}
        </div>
        <div class="project-card-body">
          <div class="project-card-head">
            <span>${esc(project.categoryLabel)}</span>
            <span>${esc(project.year)} · ${esc(project.status)}</span>
          </div>
          <h2>${esc(project.title)}</h2>
          <p>${esc(project.summary)}</p>
          <div class="project-card-foot">
            <div class="work-tags">${tagsMarkup(project.tags, 3)}</div>
            <span class="work-circle" aria-hidden="true">↗</span>
          </div>
        </div>
      </a>`;
  }

  function renderProjectsPage() {
    const grid = $("#projects-grid");
    if (!grid) return;

    const projects = window.PROJECTS || [];
    grid.innerHTML = projects.map(projectCardMarkup).join("");

    const filterHost = $("#filters");
    if (filterHost) {
      const counts = { all: projects.length };
      projects.forEach((project) => {
        counts[project.category] = (counts[project.category] || 0) + 1;
      });

      filterHost.innerHTML = (window.CATEGORIES || [])
        .map(
          (category) => `
          <button class="filter-btn${
            category.id === "all" ? " is-active" : ""
          }" type="button" data-filter="${esc(category.id)}" aria-pressed="${
            category.id === "all" ? "true" : "false"
          }">
            ${esc(category.label)}
            <span>${String(counts[category.id] || 0).padStart(2, "0")}</span>
          </button>`
        )
        .join("");
    }

    const cards = $$(".project-card", grid);
    const empty = $("#projects-empty");

    const applyFilter = (filter, updateHash) => {
      const allowed = filter && filter !== "all" ? filter : "all";
      let visible = 0;

      cards.forEach((card) => {
        const match = allowed === "all" || card.dataset.category === allowed;
        card.classList.toggle("is-hidden", !match);
        if (match) visible += 1;
      });

      $$(".filter-btn", filterHost || document).forEach((button) => {
        const active = button.dataset.filter === allowed;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });

      if (empty) empty.classList.toggle("is-visible", visible === 0);
      if (updateHash) {
        const next = allowed === "all" ? " " : "#" + allowed;
        try {
          history.replaceState(null, "", next.trim() || location.pathname);
        } catch (error) {
          /* file:// can reject replaceState */
        }
      }
    };

    if (filterHost) {
      filterHost.addEventListener("click", (event) => {
        const button = event.target.closest(".filter-btn");
        if (!button) return;
        applyFilter(button.dataset.filter, true);
      });
    }

    const initial = location.hash.replace("#", "");
    if (initial) applyFilter(initial, false);
  }

  /* ---------- case page ---------- */

  function telegramForCase(project) {
    const text = `Привет! Смотрел кейс ${project.title} на портфолио. Хочу обсудить похожий проект.`;
    return `${TG.telegramUrl}?text=${encodeURIComponent(text)}`;
  }

  function galleryMarkup(project) {
    if (!project.gallery || !project.gallery.length) return "";

    return `
      <section class="case-section">
        <div class="kicker">03 / Внутри</div>
        <h2>Детали, которые <em>важны.</em></h2>
        <div class="case-gallery">
          ${project.gallery
            .map(
              (item) => `
            <figure>
              <a class="shot${item.wide ? " shot--wide" : ""}" href="${esc(
                item.src
              )}" data-lightbox="${esc(item.alt)}">
                ${frameBar("preview / " + project.slug)}
                <div class="shot-img">
                  <img src="${esc(item.src)}" alt="${esc(
                item.alt
              )}" decoding="async">
                </div>
              </a>
              <figcaption>${esc(item.caption)}</figcaption>
            </figure>`
            )
            .join("")}
        </div>
      </section>`;
  }

  function renderCase() {
    const host = $("#case-root");
    if (!host) return;

    const params = new URLSearchParams(location.search);
    const slug = params.get("slug");
    const projects = window.PROJECTS || [];
    const project = projectBySlug(slug);

    if (!project) {
      host.innerHTML = `
        <section class="case-hero">
          <div class="wrap">
            <a class="case-back" href="projects.html">← Все проекты</a>
            <div class="case-top">
              <div>
                <div class="kicker">Кейс не найден</div>
                <h1 class="case-title">404</h1>
                <p class="case-tagline">Такой работы нет — или ссылка устарела. Вернитесь в каталог: там все проекты.</p>
                <div style="margin-top:28px"><a class="btn btn--gold" href="projects.html">Смотреть проекты <span class="arr">↗</span></a></div>
              </div>
            </div>
          </div>
        </section>`;
      document.title = "Кейс не найден — xxzraus Studio";
      return;
    }

    document.title = `${project.title} — кейс xxzraus Studio`;
    const ogTitle = $('meta[property="og:title"]');
    const ogDesc = $('meta[property="og:description"]');
    const metaDesc = $('meta[name="description"]');
    if (ogTitle) ogTitle.setAttribute("content", `${project.title} — кейс xxzraus Studio`);
    if (ogDesc) ogDesc.setAttribute("content", project.tagline);
    if (metaDesc) metaDesc.setAttribute("content", project.tagline);

    const nextProject =
      projects[(projects.indexOf(project) + 1) % projects.length];

    const action = project.link
      ? `<a class="btn btn--gold" href="${esc(
          project.link
        )}" target="_blank" rel="noopener noreferrer">Открыть проект <span class="arr">↗</span></a>`
      : `<a class="btn btn--gold" href="${esc(
          telegramForCase(project)
        )}" target="_blank" rel="noopener noreferrer">Запросить демо <span class="arr">↗</span></a>`;

    host.innerHTML = `
      <section class="case-hero">
        <div class="wrap">
          <a class="case-back" href="projects.html">← Все проекты</a>
          <div class="case-top">
            <div>
              <div class="kicker">${esc(project.categoryLabel)} · ${esc(
      project.year
    )}</div>
              <h1 class="case-title">${esc(project.title)}</h1>
              <p class="case-tagline">${esc(project.tagline)}</p>
            </div>
            <aside class="case-side-meta" aria-label="Параметры проекта">
              <dl>
                <div><dt>Роль</dt><dd>${esc(project.role)}</dd></div>
                <div><dt>Формат</dt><dd>${esc(project.format)}</dd></div>
                <div><dt>Стек</dt><dd>${esc(project.stack)}</dd></div>
                <div><dt>Статус</dt><dd>${esc(project.status)}</dd></div>
              </dl>
            </aside>
          </div>
          <div class="case-cover reveal">
            ${frameBar(previewLabel(project))}
            <img src="${esc(project.hero)}" alt="${esc(
      project.title + " — " + project.tagline
    )}" decoding="async">
          </div>
        </div>
      </section>

      <div class="wrap">
        <div class="case-body">
          <aside class="case-aside">
            ${action}
            <p class="case-aside-note">Можно обсудить похожий проект, попросить демо или просто задать вопрос. Отвечаю в Telegram.</p>
          </aside>
          <div class="case-main">
            <section class="case-section">
              <div class="kicker">01 / Контекст</div>
              <h2>Задача, которая <em>стоит за этим.</em></h2>
              <p>${esc(project.intro)}</p>
              <p>${esc(project.challenge)}</p>
              <div class="case-stack">${tagsMarkup(project.tags)}</div>
            </section>

            <section class="case-section">
              <div class="kicker">02 / Решение</div>
              <h2>Как это <em>собрано.</em></h2>
              ${(project.solution || [])
                .map((paragraph) => `<p>${esc(paragraph)}</p>`)
                .join("")}
              <ul class="case-features">
                ${(project.features || [])
                  .map(
                    (feature) => `
                  <li class="case-feature">
                    <strong>${esc(feature.title)}</strong>
                    <span>${esc(feature.text)}</span>
                  </li>`
                  )
                  .join("")}
              </ul>
            </section>

            ${galleryMarkup(project)}
          </div>
        </div>

        <a class="case-next" href="project.html?slug=${esc(nextProject.slug)}">
          <div>
            <span>Следующий кейс</span>
            <strong>${esc(nextProject.title)}</strong>
          </div>
          <span class="work-circle" aria-hidden="true">→</span>
        </a>
      </div>`;
  }

  /* ---------- header / menu ---------- */

  function initHeader() {
    const header = $(".site-header");
    if (!header) return;

    const onScroll = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 18);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const page = document.body.dataset.page;
    if (page) {
      $$("[data-nav]").forEach((link) => {
        const active = link.dataset.nav === page;
        link.classList.toggle("is-active", active);
        if (active) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    }

    const toggle = $(".menu-toggle");
    const menu = $(".mobile-menu");
    if (!toggle || !menu) return;

    const close = () => {
      toggle.classList.remove("is-open");
      menu.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Открыть меню");
      menu.setAttribute("aria-hidden", "true");
      menu.setAttribute("inert", "");
      document.body.classList.remove("menu-open");
      toggle.focus({ preventScroll: true });
    };

    const open = () => {
      toggle.classList.add("is-open");
      menu.classList.add("is-open");
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "Закрыть меню");
      menu.setAttribute("aria-hidden", "false");
      menu.removeAttribute("inert");
      document.body.classList.add("menu-open");
      menu.setAttribute("tabindex", "-1");
      menu.focus({ preventScroll: true });
    };

    menu.setAttribute("aria-hidden", "true");
    menu.setAttribute("inert", "");

    toggle.addEventListener("click", () => {
      if (menu.classList.contains("is-open")) close();
      else open();
    });

    $$("a", menu).forEach((link) => link.addEventListener("click", close));

    document.addEventListener("keydown", (event) => {
      if (!menu.classList.contains("is-open")) return;
      if (event.key === "Escape") {
        close();
        return;
      }
      if (event.key !== "Tab") return;

      const focusables = [toggle, ...$$("a", menu)];
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  /* ---------- hero light ---------- */

  function initHeroLight() {
    const hero = $(".hero");
    if (!hero) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(hover: none)").matches) return;

    let frame = null;
    hero.addEventListener("pointermove", (event) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        hero.style.setProperty("--mx", `${x}%`);
        hero.style.setProperty("--my", `${y}%`);
        frame = null;
      });
    });
  }

  /* ---------- reveal ---------- */

  let revealObserver = null;

  function observeReveals() {
    const nodes = $$(".reveal:not(.is-visible)");
    if (!nodes.length) return;

    if (!("IntersectionObserver" in window)) {
      nodes.forEach((node) => node.classList.add("is-visible"));
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }
      );
    }

    nodes.forEach((node) => revealObserver.observe(node));
  }

  /* ---------- copy buttons ---------- */

  function initCopy() {
    document.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-copy]");
      if (!button) return;
      event.preventDefault();
      const text = button.dataset.copy;
      const ok = await copyText(text);
      toast(ok ? "Скопировано" : "Не получилось скопировать — выделите вручную");
    });
  }

  /* ---------- lightbox ---------- */

  function initLightbox() {
    const dialog = $("#lightbox");
    if (!dialog) return;

    const image = $("img", dialog);
    const closeButton = $(".lightbox-close", dialog);

    document.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-lightbox]");
      if (!trigger) return;
      event.preventDefault();
      if (image) {
        image.src = trigger.getAttribute("href");
        image.alt = trigger.dataset.lightbox || "";
      }
      if (typeof dialog.showModal === "function") dialog.showModal();
    });

    if (closeButton) {
      closeButton.addEventListener("click", () => dialog.close());
    }

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  }

  /* ---------- year / counters ---------- */

  function initNumbers() {
    $$("[data-project-count]").forEach((node) => {
      node.textContent = String((window.PROJECTS || []).length).padStart(2, "0");
    });
    $$("[data-year]").forEach((node) => {
      node.textContent = TG.year || new Date().getFullYear();
    });
  }

  /* ---------- init ---------- */

  function init() {
    initHeader();
    initHeroLight();
    initCopy();
    initLightbox();
    initNumbers();
    renderHomeWorks();
    renderProjectsPage();
    renderCase();
    observeReveals();

    window.addEventListener("load", observeReveals);
    setTimeout(observeReveals, 500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.XXZRAUS_UI = { toast, copyText, formatPrice, esc };
})();
