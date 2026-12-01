import { test, expect } from '@playwright/test';
const album = (id, name = 'Soccer 9.15.26') => ({ id, name, category: 'Soccer', date: '2026-09-15', dateLabel: 'Sep 15, 2026', photoCount: 117, cover: '/favicon.png', url: `https://eu.zonerama.com/302Edits/Album/${id}` });
const archive = albums => ({ albums, updatedAt: '2026-10-13T12:00:00Z', stale: false });
const games = page => page.locator('#collections a.tile');
// the page's own size: 16 games at 1440, 10 on a phone (LiveArchive pageSize)
const firstPage = page => (page.viewportSize().width < 640 ? 10 : 16);
const contrast = element => {
  const rgb = value => value.match(/\d+/g).slice(0, 3).map(Number);
  const luminance = value => rgb(value).map(channel => channel / 255).map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4).reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
  const style = getComputedStyle(element), a = luminance(style.color), b = luminance(style.backgroundColor);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
};

// the selected photographs and the web font come from other hosts: keep every run offline
test.beforeEach(async ({ page }) => {
  await page.route('https://eu.zonerama.com/**', route => route.fulfill({ path: 'frontend/public/favicon.png' }));
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
});

test('live homepage searches, paginates and refreshes without owner APIs', async ({ page }) => {
  let reads = 0;
  const ownerRequests = [];
  page.on('request', request => { if (request.url().includes('/api/v1/')) ownerRequests.push(request.url()); });
  await page.route('**/api/zonerama', route => { reads++; return route.fulfill({ json: archive(Array.from({ length: reads > 1 ? 21 : 20 }, (_, i) => album(String(i), `Soccer event ${i}`))) }); });
  await page.goto('/');
  await expect(games(page)).toHaveCount(firstPage(page));
  await page.getByRole('button', { name: /^Show \d+ more games$/ }).click();
  await expect(games(page)).toHaveCount(20);
  await page.getByRole('searchbox', { name: 'Search' }).fill('event 19');
  await expect(games(page)).toHaveCount(1);
  await expect(games(page)).toHaveAttribute('href', /\?collection=19$/);
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByRole('button', { name: 'Refresh the games' }).click();
  await expect(page.locator('#collections-h')).toContainText('21 games');
  for (const width of [360, 768, 1440]) { await page.setViewportSize({ width, height: 900 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
  expect(ownerRequests).toEqual([]);
});

test('automatic polling preserves the grid during an outage and recovers', async ({ page }) => {
  await page.clock.install();
  let reads = 0;
  await page.route('**/api/zonerama', route => { reads++; return reads === 2 ? route.fulfill({ status: 502, json: {} }) : route.fulfill({ json: archive([album('1', reads > 2 ? 'Updated event' : 'Original event')]) }); });
  await page.goto('/');
  await expect(games(page)).toHaveCount(1);
  await page.clock.fastForward(300001);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(games(page).locator('h3')).toHaveText('Original event');
  await page.clock.fastForward(300001);
  await expect(games(page).locator('h3')).toHaveText('Updated event');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('cached collections render immediately while the archive refreshes', async ({ page }) => {
  await page.addInitScript(data => sessionStorage.setItem('302edits.archive.v1', JSON.stringify(data)), archive([album('cached', 'Cached event')]));
  let releaseRequest;
  await page.route('**/api/zonerama', route => new Promise(resolve => {
    releaseRequest = async () => { await route.fulfill({ json: archive([album('fresh', 'Fresh event')]) }); resolve(); };
  }));
  await page.goto('/');
  await expect(games(page).locator('h3')).toHaveText('Cached event');
  await expect(page.locator('#collections')).toHaveAttribute('aria-busy', 'true');
  await expect.poll(() => Boolean(releaseRequest)).toBe(true);
  await releaseRequest();
  await expect(games(page).locator('h3')).toHaveText('Fresh event');
  await expect(page.locator('#collections')).toHaveAttribute('aria-busy', 'false');
});

test('archive anchors settle below the fixed header after content loads', async ({ page }) => {
  await page.route('**/api/zonerama', route => route.fulfill({ json: archive(Array.from({ length: 18 }, (_, i) => album(String(i)))) }));
  await page.goto('/#collections');
  await expect(games(page)).toHaveCount(firstPage(page));
  await expect.poll(() => page.evaluate(() => {
    const header = document.querySelector('header.nav').getBoundingClientRect();
    const heading = document.querySelector('#collections-h').getBoundingClientRect();
    return heading.top > header.bottom && heading.top < innerHeight * 0.55;
  })).toBe(true);
});

test('initial feed failure offers source access and retry; empty results are usable', async ({ page }) => {
  await page.route('**/api/zonerama', route => route.fulfill({ status: 502, json: {} }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('alert').getByRole('link', { name: /^Open Zonerama/ })).toHaveAttribute('href', 'https://eu.zonerama.com/302Edits/2037673');
  await page.route('**/api/zonerama', route => route.fulfill({ json: archive([album('1')]) }));
  await page.getByRole('button', { name: 'Refresh the games' }).click();
  await expect(games(page)).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search' }).fill('not an event');
  await expect(page.getByRole('heading', { name: 'No game matches that search' })).toBeVisible();
});

test('six gallery themes preview, apply and persist with readable contrast', async ({ page }) => {
  await page.route('**/api/zonerama', route => route.fulfill({ json: archive([album('1')]) }));
  await page.goto('/');
  await expect(games(page)).toHaveCount(1);
  // on a phone the picker lives in the menu sheet
  const picker = page.getByRole('button', { name: 'Choose a colour theme' });
  const openPicker = async () => {
    if (!(await picker.isVisible())) await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await picker.click();
  };
  const themes = ['Olive', 'Paper', 'Stone', 'Midnight', 'Charcoal', 'Forest'];
  await openPicker();
  for (const name of themes) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  for (const name of themes) {
    if (!(await page.getByRole('button', { name, exact: true }).isVisible())) await openPicker();
    await page.getByRole('button', { name, exact: true }).click();
    expect(await page.locator('body').evaluate(contrast)).toBeGreaterThanOrEqual(4.5);
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forest');
  expect(await page.evaluate(() => localStorage.getItem('still.appearance'))).toBe('forest');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forest');
});

test('system appearance uses olive and forest and preserves the supplied logo', async ({ page }) => {
  await page.route('**/api/zonerama', route => route.fulfill({ json: archive([album('1')]) }));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'sage');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(236, 235, 231)');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.png');
  await expect(page.locator('.nav__logo .logo-mark')).toBeVisible();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'forest');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(19, 27, 21)');
});

test('reduced motion keeps every section visible and still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/zonerama', route => route.fulfill({ json: archive(Array.from({ length: 18 }, (_, i) => album(String(i)))) }));
  await page.goto('/');
  // the chapters stand side by side instead of pinning, all four words and links readable
  await expect(page.locator('#games')).toHaveAttribute('data-moment-still', 'reduced');
  await expect(page.locator('#games .mo-ph__ch')).toHaveCount(4);
  for (const link of await page.locator('#games .mo-ph__ch a').all()) { await link.scrollIntoViewIfNeeded(); await expect(link).toBeVisible(); }
  const develop = page.locator('#approach .develop img');
  await develop.scrollIntoViewIfNeeded();
  await expect(develop).toHaveCSS('filter', 'none');
  const card = games(page).last();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
});

test('collection previews preserve the complete cover image', async ({ page }) => {
  await page.route('**/api/zonerama', route => route.fulfill({ json: archive([album('1')]) }));
  await page.goto('/');
  const preview = games(page).locator('.tile__media');
  await expect(preview.locator('img')).toHaveCSS('object-fit', 'contain');
  const ratio = await preview.evaluate(element => element.getBoundingClientRect().width / element.getBoundingClientRect().height);
  expect(ratio).toBeCloseTo(2, 1);
});

test('landing page keeps photographs and archive controls useful on phones', async ({ page }) => {
  await page.route('**/api/zonerama', route => route.fulfill({ json: archive(Array.from({ length: 18 }, (_, i) => album(String(i), `Soccer event ${i}`))) }));
  await page.goto('/');
  await expect(page.locator('#hero-h')).toHaveText('Sports photos from every game');
  await expect(games(page)).toHaveCount(firstPage(page));
  for (const width of [320, 390, 600]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const layout = await page.evaluate(() => {
      const box = element => element.getBoundingClientRect();
      const header = box(document.querySelector('header.nav'));
      const logo = box(document.querySelector('.nav__logo'));
      const toggle = box(document.querySelector('.nav__toggle'));
      const frame = box(document.querySelector('.hero__media'));
      const heading = document.querySelector('#hero-h');
      const tiles = [...document.querySelectorAll('#collections .tile')].slice(0, 2).map(box);
      return {
        frameTop: frame.top, frameWidth: frame.width,
        headerAlignment: Math.max(...[logo, toggle].map(item => Math.abs((item.top + item.height / 2) - (header.top + header.height / 2)))),
        toggleSize: Math.min(toggle.width, toggle.height),
        headingLines: box(heading).height / parseFloat(getComputedStyle(heading).lineHeight),
        headingRight: box(heading).right,
        tileColumns: Math.round(tiles[0].top) === Math.round(tiles[1].top),
        smallType: Math.min(...[...document.querySelectorAll('#collections .tile .t-small, #collections .tile__price')].map(element => parseFloat(getComputedStyle(element).fontSize))),
      };
    });
    expect(layout.frameTop).toBeLessThan(844);
    expect(layout.frameWidth).toBeGreaterThanOrEqual(width - 48);
    expect(layout.headerAlignment).toBeLessThanOrEqual(1);
    expect(layout.toggleSize).toBeGreaterThanOrEqual(44);
    expect(layout.headingLines).toBeLessThanOrEqual(4.1);
    expect(layout.headingRight).toBeLessThanOrEqual(width);
    expect(layout.tileColumns).toBe(true);
    expect(layout.smallType).toBeGreaterThanOrEqual(14);
  }
});

test('selected frames and the latest games open their collections inside the site', async ({ page }) => {
  await page.route('**/api/zonerama', route => route.fulfill({ json: archive(Array.from({ length: 5 }, (_, i) => album(String(i), `Match dispatch ${i + 1}`))) }));
  await page.route('**/api/zonerama/albums/*', route => route.fulfill({ json: { ...album('1', 'Match dispatch 2'), photos: [], downloadable: true, updatedAt: '2026-10-13T12:00:00Z' } }));
  await page.goto('/');
  await expect(page.locator('#games .mo-ph__ch a')).toHaveCount(4);
  for (const link of await page.locator('#games .mo-ph__ch a').all()) await expect(link).toHaveAttribute('href', /\?collection=\d+$/);
  // the newest game is the big contact sheet; the next three are the list beside it
  await expect(page.locator('#latest .latest__lead h3')).toHaveText('Match dispatch 1');
  await expect(page.locator('#latest .latest__list a')).toHaveCount(3);
  const next = page.locator('#latest .latest__list a').first();
  await next.scrollIntoViewIfNeeded();
  const size = await next.evaluate(element => element.getBoundingClientRect().toJSON());
  expect(size.height).toBeGreaterThanOrEqual(44);
  await next.click();
  await expect(page).toHaveURL(/collection=1$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Match dispatch 2' })).toBeVisible();
  await page.goBack();
  await expect(page.locator('#hero-h')).toBeVisible();
});

test('the chapters pin and the side photograph develops when motion is allowed', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.route('**/api/zonerama', route => route.fulfill({ json: archive(Array.from({ length: 18 }, (_, i) => album(String(i)))) }));
  await page.goto('/');
  await expect(page.locator('#games')).toHaveClass(/is-live/);
  // live: one screen of scroll per chapter plus the frame itself
  await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('#games').getBoundingClientRect().height / innerHeight))).toBe(4);
  await page.locator('#approach').scrollIntoViewIfNeeded();
  await expect(page.locator('#approach .develop')).toHaveClass(/is-done/, { timeout: 8000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
});
