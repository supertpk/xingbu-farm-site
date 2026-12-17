(() => {
  'use strict';

  const guides = globalThis.FarmData?.guides || [];
  const topics = globalThis.FarmData?.gameTopics || [];
  const grid = document.querySelector('#guide-grid');
  const topicGrid = document.querySelector('#topic-grid');
  const searchInput = document.querySelector('#guide-search');
  const topicSearchInput = document.querySelector('#topic-search');
  const emptyState = document.querySelector('#guide-empty');
  const topicEmptyState = document.querySelector('#topic-empty');
  const filterButtons = Array.from(document.querySelectorAll('[data-guide-filter]'));
  const topicFilterButtons = Array.from(document.querySelectorAll('[data-topic-filter]'));
  let activeFilter = 'all';
  let activeTopicFilter = 'all';

  if (!grid) return;

  const createElement = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  const createExternalLink = (url, label, className) => {
    const link = createElement('a', className, label);
    try {
      const parsedUrl = new URL(url, window.location.href);
      if (parsedUrl.protocol !== 'https:') return null;
      link.href = parsedUrl.href;
    } catch {
      return null;
    }
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.referrerPolicy = 'no-referrer';
    return link;
  };

  const createCard = (guide) => {
    const card = createElement('article', 'guide-card');
    card.dataset.categories = (guide.tags || []).join(' ');

    const media = createElement('div', 'guide-card-media');
    const image = createElement('img', 'guide-card-cover');
    image.src = guide.cover;
    image.alt = `${guide.title} 封面`;
    image.loading = 'lazy';
    image.decoding = 'async';
    const imageLink = createExternalLink(guide.url, '', 'guide-card-cover-link');
    if (imageLink) imageLink.append(image);
    image.addEventListener('error', () => {
      media.hidden = true;
    }, { once: true });
    media.append(imageLink || image);
    card.append(media);

    const content = createElement('div', 'guide-card-content');
    const meta = createElement('p', 'guide-card-meta', `${guide.author} · ${guide.date}`);
    const heading = createElement('h3', 'guide-card-title', guide.title);
    const excerpt = createElement('p', 'guide-card-excerpt', guide.excerpt);
    content.append(meta, heading, excerpt);

    if (guide.quote) {
      content.append(createElement('blockquote', 'guide-card-quote', `“${guide.quote}”`));
    }

    if (Array.isArray(guide.keyPoints) && guide.keyPoints.length) {
      const points = createElement('ul', 'guide-card-points');
      guide.keyPoints.forEach((point) => points.append(createElement('li', '', point)));
      content.append(points);
    }

    if (Array.isArray(guide.tags) && guide.tags.length) {
      const tags = createElement('ul', 'guide-card-tags');
      tags.setAttribute('aria-label', '攻略分类');
      guide.tags.forEach((tag) => tags.append(createElement('li', '', tag)));
      content.append(tags);
    }

    const link = createExternalLink(guide.url, '阅读米游社原帖 ↗', 'guide-card-link');
    if (link) content.append(link);
    card.id = "post-" + guide.id;
    card.append(content);
    return card;
  };

  const createTopicCard = (topic) => {
    const card = createElement('article', 'topic-card');
    card.id = "topic-" + topic.id;
    card.dataset.category = topic.category;

    const icon = createElement('span', 'topic-icon', topic.icon);
    icon.setAttribute('aria-hidden', 'true');

    const content = createElement('div', 'topic-card-content');
    content.append(createElement('p', 'topic-card-meta', topic.category + ' · 社区图鉴'));
    content.append(createElement('h3', 'topic-card-title', topic.title));
    content.append(createElement('p', 'topic-card-summary', topic.summary));

    const link = createExternalLink(topic.url, '查看攻略资料 ↗', 'topic-card-link');
    if (link) content.append(link);
    card.append(icon, content);
    return card;
  };

  guides.forEach((guide) => grid.append(createCard(guide)));
  topics.forEach((topic) => topicGrid?.append(createTopicCard(topic)));

  const updateResults = () => {
    const query = (searchInput?.value || '').trim().toLocaleLowerCase('zh-CN');
    let visibleCount = 0;

    Array.from(grid.children).forEach((card, index) => {
      const guide = guides[index];
      const matchesCategory = activeFilter === 'all'
        || (guide.tags || []).includes(activeFilter);
      const searchableText = [
        guide.title,
        guide.author,
        guide.excerpt,
        ...(guide.tags || []),
        ...(guide.keyPoints || []),
      ].join(' ').toLocaleLowerCase('zh-CN');
      const matchesSearch = !query || searchableText.includes(query);
      const visible = matchesCategory && matchesSearch;
      card.hidden = !visible;
      if (visible) visibleCount += 1;
    });

    if (emptyState) emptyState.hidden = visibleCount > 0;
  };

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activeFilter = button.dataset.guideFilter || 'all';
      filterButtons.forEach((candidate) => {
        candidate.setAttribute('aria-pressed', String(candidate === button));
      });
      updateResults();
    });
  });

  searchInput?.addEventListener('input', updateResults);
  updateResults();

  const updateTopicResults = () => {
    const query = (topicSearchInput?.value || '').trim().toLocaleLowerCase('zh-CN');
    let visibleCount = 0;

    Array.from(topicGrid?.children || []).forEach((card, index) => {
      const topic = topics[index];
      const matchesCategory = activeTopicFilter === 'all'
        || topic.category === activeTopicFilter;
      const searchableText = [topic.title, topic.category, topic.summary]
        .join(' ').toLocaleLowerCase('zh-CN');
      const matchesSearch = !query || searchableText.includes(query);
      const visible = matchesCategory && matchesSearch;
      card.hidden = !visible;
      if (visible) visibleCount += 1;
    });

    if (topicEmptyState) topicEmptyState.hidden = visibleCount > 0;
  };

  topicFilterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activeTopicFilter = button.dataset.topicFilter || 'all';
      topicFilterButtons.forEach((candidate) => {
        candidate.setAttribute('aria-pressed', String(candidate === button));
      });
      updateTopicResults();
    });
  });

  topicSearchInput?.addEventListener('input', updateTopicResults);
  updateTopicResults();
})();
