// The public site's design system (frontend/public/assets, copied from the taste-skill kit).
// Linked after index.css so its tokens win; the private studio never loads it.
const base = import.meta.env.BASE_URL;
const sheets = ['assets/system.css', 'assets/ui/cards.css', 'assets/motion/motion.css', 'assets/layout/layout.css'];
const fonts = 'https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400..700&display=swap';

export function loadKit() {
  const html = document.documentElement;
  Object.assign(html.dataset, { type: 'service', radius: 'soft', buttons: 'block', motion: '' });
  html.classList.add('m-enter', 'mo-js');
  setTimeout(() => html.classList.add('m-enter-done'), 700);
  setTimeout(() => html.classList.add('mo-safe'), 2500);
  window.__momentsManual = true;
  const links = [fonts, ...sheets.map(path => `${base}${path}`)].map(href => new Promise(resolve => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href });
    link.onload = link.onerror = resolve;
    document.head.append(link);
  }));
  // shortcut: a stalled font request never holds the page longer than 1.5 s
  return Promise.race([Promise.all(links), new Promise(resolve => setTimeout(resolve, 1500))]);
}

const load = path => import(/* @vite-ignore */ `${base}${path}`);

export function refreshMotion() {
  load('assets/motion/motion.js').then(m => m.refresh()).catch(() => document.documentElement.classList.add('m-enter-done'));
}

// mountAll only searches below its root and caches the document, so each moment is mounted by hand:
// React swaps the sections in and out as visitors move between the archive and a game
let settled = Promise.resolve();
// resolves once every moment mounted so far has taken its live height (photo-chapters grows to four screens)
export const momentsSettled = () => settled;

export function mountMoments(root) {
  const elements = root.matches('[data-moment]') ? [root] : [...root.querySelectorAll('[data-moment]')];
  let gone = false;
  const mounted = load('assets/moments/moments.js').then(m => gone ? null : Promise.all(elements.map(el => m.mount(el)))).catch(() => document.documentElement.classList.add('mo-safe'));
  settled = Promise.all([settled, mounted]);
  return () => {
    gone = true;
    elements.forEach(el => { try { el.__moment?.destroy?.(); } catch { /* already gone */ } delete el.__moment; delete el.__momentP; });
  };
}
