import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Palette, RefreshCw, Search, X } from 'lucide-react';
import './live-archive.css';
const LiveAlbum = lazy(() => import('./LiveAlbum'));
import { isStaticSnapshot, photoImageUrl as photoUrl, siteHome, zoneramaUrl } from '../utils/zonerama-url';
import { momentsSettled, mountMoments, refreshMotion } from '../utils/kit';
/* type: service · site-kind other
   deal: hero film (no film: the frame holds the newest game's photograph, no play disc), nav-centre, close-type,
   footer-dark, rhythm surface-pairs, buttons block, mark: the client's own logo
   palette olive-on-bone, type Schibsted Grotesk; moments photo-chapters (#games) and picture-develops (#approach) */
const source = 'https://eu.zonerama.com/302Edits/2037673';
const interval = 5 * 60 * 1000;
const archiveCacheKey = '302edits.archive.v1';
// two screens of tiles at the first look: five rows of two on a phone, five of three on a tablet, three or four of four
const pageSize = window.matchMedia('(max-width: 639px)').matches ? 10 : window.matchMedia('(max-width: 1023px)').matches ? 15 : window.matchMedia('(max-width: 1279px)').matches ? 12 : 16;
const themes = [
  { id: 'sage', name: 'Olive', colors: ['#ecebe7', '#e1dfd9', '#38450f'] },
  { id: 'paper', name: 'Paper', colors: ['#f2f1ed', '#e5e4df', '#1c1c1a'] },
  { id: 'stone', name: 'Stone', colors: ['#e2ddd3', '#d3cdc1', '#2b2822'] },
  { id: 'midnight', name: 'Midnight', colors: ['#11161e', '#1c2430', '#e8ecf1'] },
  { id: 'carbon', name: 'Charcoal', colors: ['#1f1f1e', '#2b2b29', '#efeee9'] },
  { id: 'forest', name: 'Forest', colors: ['#131b15', '#1d2820', '#e7ece4'] },
];
// The photographer's selects; each links to its game. Fixed, so the moments can own their markup.
const hero = { album: '17062365', photo: '678488952', alt: 'A soccer player in a maroon kit strikes the ball on a turf field in evening light' };
const chapters = [
  { album: '16333720', photo: '667937189', title: 'Field hockey, Sep 14', text: 'A forward drives the ball up the wing past the clubhouse. One of 117 frames from FHOCK 9.15.26.', alt: 'Two field hockey players chase the ball past a brick clubhouse' },
  { album: '15733873', photo: '642877631', title: 'Girls lacrosse, May 19', text: 'A slow shutter keeps the runner sharp and lets the field stream past. One of 199 frames.', alt: 'Girls lacrosse players sprint across the field, the background streaked by a panning shot' },
  { album: '15733528', photo: '642839631', title: 'Boys lacrosse, Apr 22', text: 'The sideline in the last light, a minute before the whistle. One of 160 frames from LAX 4.21.', alt: 'Lacrosse players in helmets gather on the sideline in low golden light' },
  { album: '15733518', photo: '642836671', title: 'Soccer, Apr 21', text: 'Two players reach the ball at the same moment, low sun behind the trees. One of 76 frames.', alt: 'Two soccer players compete for the ball in low evening sun' },
];
const develop = { album: '15733528', photo: '642841260', alt: 'A lacrosse player carries the ball upfield, the stands streaked behind him by a panning shot' };
const albumHref = id => `?collection=${id}`;
// a phone gets the half-size file; Zonerama scales to any box
const wideSet = id => `${photoUrl(id, 960, 640)} 960w, ${photoUrl(id, 1280, 853)} 1280w, ${photoUrl(id, 1920, 1280)} 1920w`;
// the frames crop to the screen's shape on a phone and tablet, so the file follows the height there
const wideSizes = '(max-width: 639px) 150vh, (max-width: 1023px) 170vh, 1280px';
const coverSet = cover => `${cover.replace(/width=\d+&height=\d+/, 'width=500&height=380')} 500w, ${cover} 1000w`;
const coverSizes = '(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw';
const year = new Date().getFullYear();

function readArchiveCache() {
  try {
    const data = JSON.parse(sessionStorage.getItem(archiveCacheKey));
    return Array.isArray(data?.albums) && data.updatedAt ? data : null;
  } catch { return null; }
}
function writeArchiveCache(data) {
  try { sessionStorage.setItem(archiveCacheKey, JSON.stringify(data)); } catch { /* Caching is an optional enhancement. */ }
}
function Cover({ album, sizes = coverSizes }) {
  const [failed, setFailed] = useState(false);
  return failed
    ? <span className="game-tile__fallback" aria-hidden="true">{album.category}</span>
    : <img src={album.cover} srcSet={coverSet(album.cover)} sizes={sizes} alt={`${album.name} contact sheet`} width="1000" height="760" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}
function Arrow() {
  return <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true"><path className="m-arrow__stem" d="M1 6h8" /><path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" /></svg>;
}
function Moment({ children, ...props }) {
  const ref = useRef(null);
  useEffect(() => mountMoments(ref.current), []);
  return <section ref={ref} {...props}>{children}</section>;
}
// memo with no changing props: once a moment has moved these nodes, React never touches them again
const Chapters = memo(function Chapters({ open }) {
  return <Moment className="section" id="games" data-moment="photo-chapters" aria-labelledby="games-h">
    <div className="wrap mo-ph">
      <div className="mo-ph__head"><h2 id="games-h">Four sports, one camera</h2><p>Field hockey, lacrosse and soccer from this year’s home games, each frame a click from its full game.</p></div>
      <ol className="mo-ph__list">{chapters.map(chapter => <li className="mo-ph__ch" key={chapter.photo}>
        <figure className="mo-ph__pic"><img src={photoUrl(chapter.photo)} srcSet={wideSet(chapter.photo)} sizes={wideSizes} alt={chapter.alt} width="1920" height="1280" loading={chapter === chapters[0] ? undefined : "lazy"} decoding="async" /></figure>
        <h3>{chapter.title}</h3>
        <p>{chapter.text} <a className="link" href={albumHref(chapter.album)} onClick={event => open(event, chapter.album)}>Open the game</a></p>
      </li>)}</ol>
    </div>
  </Moment>;
});
const Approach = memo(function Approach() {
  return <Moment className="section" id="approach" aria-labelledby="approach-h">
    <div className="wrap">
      <div className="grid">
        <div className="span-5 approach__text">
          <h2 id="approach-h">About 302 Edits</h2>
          <p className="t-lead">One photographer at the home games, shooting the warm-ups, the play, the bench and the handshake after. Every game keeps all of its frames, in the order they were shot.</p>
          <p className="muted">Each photograph opens full screen and downloads as the original file, free for players, families and teams.</p>
          <a className="link" href={source} target="_blank" rel="noopener noreferrer">See the archive on Zonerama</a>
        </div>
        <figure className="develop span-7 start-6" data-moment="picture-develops"><img src={photoUrl(develop.photo, 1600, 1067)} srcSet={`${photoUrl(develop.photo, 960, 640)} 960w, ${photoUrl(develop.photo, 1600, 1067)} 1600w`} sizes="(max-width: 1023px) 100vw, 840px" alt={develop.alt} width="1600" height="1067" decoding="async" /></figure>
      </div>
    </div>
  </Moment>;
});

export default function LiveArchive({ mode, onAppearanceChange }) {
  const [collectionId, setCollectionId] = useState(() => new URLSearchParams(window.location.search).get('collection') || '');
  const archiveScroll = useRef(0);
  const previousCollectionId = useRef(collectionId);
  const pendingAnchor = useRef(collectionId ? '' : window.location.hash.slice(1));
  const themePicker = useRef(null);
  const nav = useRef(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigateCollection = useCallback((id = '') => {
    if (!new URLSearchParams(window.location.search).get('collection')) archiveScroll.current = window.scrollY;
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('collection', id); else url.searchParams.delete('collection');
    url.searchParams.delete('photo');
    url.hash = '';
    window.history.pushState({}, '', url); setCollectionId(id);
  }, []);
  // stable, so the memoised moment sections never re-render
  const openCollection = useCallback((event, id) => {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); setMenuOpen(false); navigateCollection(id); }
  }, [navigateCollection]);
  function toArchive(event) {
    setMenuOpen(false);
    if (!collectionId) return;
    pendingAnchor.current = new URL(event.currentTarget.href).hash.slice(1);
    openCollection(event, '');
  }
  useEffect(() => {
    const pop = () => setCollectionId(new URLSearchParams(window.location.search).get('collection') || '');
    window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop);
  }, []);
  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => { window.history.scrollRestoration = previous; };
  }, []);
  useLayoutEffect(() => {
    const previous = previousCollectionId.current;
    previousCollectionId.current = collectionId;
    if (previous !== collectionId || collectionId) window.scrollTo({ top: collectionId ? 0 : archiveScroll.current, behavior: 'instant' });
    if (!collectionId) document.title = '302 Edits: sports photographs from every game';
  }, [collectionId]);
  useEffect(() => { if (!collectionId) refreshMotion(); }, [collectionId]);
  const [archive, setArchive] = useState(readArchiveCache);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('source');
  const [limit, setLimit] = useState(pageSize);
  const request = useRef(null);
  const load = useCallback(async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 25000);
    setBusy(true);
    try {
      const response = await fetch(zoneramaUrl(), { signal: controller.signal, cache: isStaticSnapshot ? 'default' : 'no-store' });
      if (!response.ok) throw new Error('The connection to Zonerama is taking a break.');
      const data = await response.json();
      if (!Array.isArray(data.albums) || !data.updatedAt) throw new Error('The live collection is unavailable.');
      writeArchiveCache(data); setArchive(data); setError(data.stale ? 'Showing the last successful update. We’ll reconnect automatically.' : '');
    } catch (failure) { if (!controller.signal.aborted || request.current === controller) setError(failure.name === 'AbortError' ? 'The connection timed out. Please try again.' : failure.message); }
    finally { clearTimeout(timeout); if (request.current === controller) { request.current = null; setBusy(false); } }
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) load(); });
    const timer = setInterval(() => { if (!document.hidden) load(); }, interval);
    const visible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', visible);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', visible); const current = request.current; request.current = null; current?.abort(); };
  }, [load]);
  useEffect(() => { document.documentElement.dataset.theme = mode; }, [mode]);
  // the kit's checkers wait on this, as they do for system.js on a static page
  useEffect(() => { if (archive) document.documentElement.dataset.ready = '1'; }, [archive]);
  useEffect(() => {
    if (!themeOpen) return;
    const close = event => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && themePicker.current?.contains(event.target)) return;
      setThemeOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [themeOpen]);
  useEffect(() => {
    document.body.classList.toggle('nav-locked', menuOpen);
    if (!menuOpen) return;
    const close = event => { if (event.key === 'Escape') { setMenuOpen(false); nav.current?.querySelector('.nav__toggle')?.focus(); } };
    const wide = window.matchMedia('(min-width: 1024px)');
    const reset = event => { if (event.matches) setMenuOpen(false); };
    document.addEventListener('keydown', close); wide.addEventListener('change', reset);
    return () => { document.removeEventListener('keydown', close); wide.removeEventListener('change', reset); document.body.classList.remove('nav-locked'); };
  }, [menuOpen]);
  const albums = archive?.albums || [];
  const categories = ['All', ...new Set(albums.map(album => album.category))];
  const filtered = useMemo(() => {
    const items = (archive?.albums || []).filter(album => (category === 'All' || album.category === category) && `${album.name} ${album.dateLabel} ${album.category}`.toLowerCase().includes(query.toLowerCase().trim()));
    if (sort !== 'source') items.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : a.date.localeCompare(b.date));
    return items;
  }, [archive, category, query, sort]);
  const photoCount = albums.reduce((total, album) => total + album.photoCount, 0);
  const latest = albums.slice(0, 4);
  const newest = albums.find(album => album.id === hero.album) || albums[0];
  // a passive effect runs after the sections' own, so the moments they mount are counted before the jump
  useEffect(() => {
    if (!archive || collectionId || !pendingAnchor.current) return;
    const id = pendingAnchor.current;
    pendingAnchor.current = '';
    momentsSettled().then(() => document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' }));
  }, [archive, collectionId]);
  function filter(setter, value) { setter(value); setLimit(pageSize); }
  const archiveHref = collectionId ? `${siteHome()}#collections` : '#collections';
  const games = archive ? `${albums.length} games and ${photoCount.toLocaleString('en-US')} photographs` : 'Every game';
  return <>
    <header className={`nav nav--centre${menuOpen ? ' is-open' : ''}`} ref={nav}>
      <div className="wrap nav__bar">
        <a className="skip-link" href={collectionId ? '#photos' : '#collections'}>Skip to the games</a>
        <a className="nav__logo" href={siteHome()} onClick={event => openCollection(event, '')} aria-label="302 Edits home"><span className="logo-mark" aria-hidden="true" /></a>
        <nav className="nav__links" aria-label="Main">
          <div className="nav__item"><a className="nav__link" href={collectionId ? `${siteHome()}#latest` : '#latest'} onClick={toArchive}>Latest</a></div>
          <div className="nav__item"><a className="nav__link" href={archiveHref} onClick={toArchive}>All games</a></div>
          <div className="nav__item"><a className="nav__link" href={collectionId ? `${siteHome()}#approach` : '#approach'} onClick={toArchive}>About</a></div>
        </nav>
        <div className="nav__actions">
          <div className="theme" ref={themePicker}>
            <button className="nav__link theme__button" type="button" aria-label="Choose a colour theme" aria-expanded={themeOpen} onClick={() => setThemeOpen(value => !value)}><Palette size={18} aria-hidden="true" /><span>Theme</span></button>
            {themeOpen && <div className="theme__panel" role="group" aria-label="Colour themes">{themes.map(theme => <button type="button" key={theme.id} aria-pressed={mode === theme.id} onClick={() => { onAppearanceChange(theme.id); setThemeOpen(false); }}><span className="theme__swatch" aria-hidden="true" style={{ '--sw-bg': theme.colors[0], '--sw-surface': theme.colors[1], '--sw-ink': theme.colors[2] }}><i /><i /><i /></span>{theme.name}</button>)}</div>}
          </div>
          <a className="btn btn--primary" href={archiveHref} onClick={toArchive}>Find your game</a>
        </div>
        <button className="nav__toggle" type="button" aria-expanded={menuOpen} aria-label={menuOpen ? 'Close menu' : 'Menu'} onClick={() => setMenuOpen(value => !value)}>
          {menuOpen
            ? <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            : <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>}
        </button>
      </div>
    </header>
    {collectionId
      ? <Suspense fallback={<main className="collection-wait" role="status">Loading the game…</main>}><LiveAlbum key={collectionId} id={collectionId} onBack={() => navigateCollection()} /></Suspense>
      : <main id="top">
        <section className="hero hero--film" data-enter aria-labelledby="hero-h">
          <div className="wrap"><div className="hero-text hero__in">
            <div className="hero__media hero__fill">
              <img src={photoUrl(hero.photo)} srcSet={wideSet(hero.photo)} sizes={wideSizes} alt={hero.alt} width="1920" height="1280" fetchPriority="high" style={{ '--ly-pos': '50% 40%', '--ly-pos-phone': '46% 50%' }} />
              <div className="hero__over">
                <div>
                  <h1 id="hero-h">Sports photos from every game</h1>
                  <p className="hero__lead">{archive ? `${albums.length} games and ${photoCount.toLocaleString('en-US')} photographs` : 'Soccer, field hockey, lacrosse and more'}, every original free to download.</p>
                  <div className="btn-row">
                    <a className="btn btn--primary" href="#collections">Find your game<Arrow /></a>
                    {newest && <a className="btn btn--secondary" href={albumHref(newest.id)} onClick={event => openCollection(event, newest.id)}>Open {newest.name}</a>}
                  </div>
                </div>
              </div>
            </div>
          </div></div>
        </section>

        <Chapters open={openCollection} />

        <section className="section ground-surface" id="latest" aria-labelledby="latest-h">
          <div className="wrap">
            <div className="grid latest">
              <div className="latest__text span-5">
                <h2 id="latest-h">The latest games</h2>
                <p className="muted">{isStaticSnapshot ? 'New games arrive within the hour.' : 'New games arrive within five minutes.'}</p>
                <ul className="latest__list">{latest.slice(1).map(album => <li key={album.id}><a href={albumHref(album.id)} onClick={event => openCollection(event, album.id)}><span className="latest__name">{album.name}</span><span className="t-small muted">{album.category} · {album.photoCount} photos · {album.dateLabel || 'From the archive'}</span></a></li>)}</ul>
              </div>
              {latest[0] ? <a className="tile latest__lead span-7 start-6" href={albumHref(latest[0].id)} onClick={event => openCollection(event, latest[0].id)}>
                <span className="tile__media"><Cover album={latest[0]} sizes="(max-width: 1023px) 100vw, 740px" /></span>
                <span className="tile__head"><h3>{latest[0].name}</h3><span className="tile__price">{latest[0].photoCount} photos</span></span>
                <span className="t-small muted">{latest[0].category} · {latest[0].dateLabel || 'From the archive'}</span>
              </a> : <div className="tile latest__lead span-7 start-6" aria-hidden="true"><span className="tile__media" /></div>}
            </div>
          </div>
        </section>

        <section className="section archive" id="collections" aria-labelledby="collections-h" aria-busy={busy}>
          <div className="wrap">
            <div className="section-head"><h2 id="collections-h">Every game, newest first. <span className="muted">{archive ? `${games}.` : 'Loading the archive.'}</span></h2></div>
            <div className="archive__tools">
              <div className="archive__field archive__field--search"><label htmlFor="archive-search">Search</label><span className="archive__search"><Search size={18} aria-hidden="true" /><input id="archive-search" type="search" placeholder="A sport, team or date" value={query} onChange={event => filter(setQuery, event.target.value)} /></span></div>
              <div className="archive__field archive__sport"><label htmlFor="archive-sport">Sport</label><select id="archive-sport" value={category} onChange={event => filter(setCategory, event.target.value)}>{categories.map(item => <option key={item} value={item}>{item === 'All' ? 'All sports' : item}</option>)}</select></div>
              <div className="archive__field archive__order"><label htmlFor="archive-order">Order</label><select id="archive-order" value={sort} onChange={event => filter(setSort, event.target.value)}><option value="source">Newest first</option><option value="oldest">Oldest first</option><option value="name">A to Z</option></select></div>
            </div>
            <div className="archive__chips" role="group" aria-label="Filter by sport">{categories.map(item => <button type="button" key={item} aria-pressed={category === item} onClick={() => filter(setCategory, item)}>{item === 'All' ? 'All sports' : item}</button>)}</div>
            {error && <div className="archive__notice" role="alert"><p>{error} {archive ? 'The games already loaded stay open.' : 'The full archive is still on Zonerama.'}</p><a className="link" href={source} target="_blank" rel="noopener noreferrer">Open Zonerama</a></div>}
            {(query || category !== 'All') && <p className="archive__count" role="status">{filtered.length} {filtered.length === 1 ? 'game' : 'games'} found <button type="button" onClick={() => { setQuery(''); setCategory('All'); setLimit(pageSize); }}>Clear filters <X size={16} aria-hidden="true" /></button></p>}
            {!archive && busy
              ? <div className="grid archive__grid" aria-hidden="true">{[1, 2, 3, 4, 5, 6, 7, 8].map(i => <div className="tile" key={i}><span className="tile__media" /></div>)}</div>
              : <div className="grid archive__grid">{filtered.slice(0, limit).map(album => <a className="tile" key={album.id} href={albumHref(album.id)} onClick={event => openCollection(event, album.id)}>
                <span className="tile__media"><Cover album={album} /></span>
                <span className="tile__head"><h3>{album.name}</h3><span className="tile__price">{album.photoCount} photos</span></span>
                <span className="t-small muted">{album.category} · {album.dateLabel || 'From the archive'}</span>
              </a>)}</div>}
            {archive && !filtered.length && <div className="archive__empty"><h3>{albums.length ? 'No game matches that search' : 'The first game is on its way'}</h3><p className="muted">{albums.length ? 'Try a sport, a month or a shorter word.' : 'Games appear here once they are published on Zonerama.'}</p></div>}
            <div className="archive__foot">
              {filtered.length > limit ? <button type="button" className="btn btn--secondary" onClick={() => setLimit(value => value + pageSize)}>Show {Math.min(pageSize, filtered.length - limit)} more games</button> : <span />}
              <p className="t-small muted" role="status">{error ? 'Waiting to reconnect' : archive ? `${isStaticSnapshot ? 'Synced' : 'Live'} from Zonerama, updated ${new Date(archive.updatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Connecting to Zonerama'}
                <button type="button" className="archive__refresh" onClick={load} disabled={busy} aria-label="Refresh the games"><RefreshCw size={16} className={busy ? 'is-spinning' : ''} aria-hidden="true" /></button></p>
            </div>
          </div>
        </section>

        <Approach />
      </main>}
    <footer className="footer closing footer--dark ground-inverse" id="contact" aria-labelledby="close-h">
      <div className="wrap">
        <div className="closing__cta close--type">
          <div className="section-head"><h2 id="close-h">Your game is in here</h2><p className="t-small muted">{games}, every one free to download.</p></div>
          <a className="btn btn--primary btn--xl" href={archiveHref} onClick={toArchive}>Find your game<Arrow /></a>
        </div>
        <div className="closing__links">
          <div className="grid">
            <div className="span-4"><a className="footer__mark" href={siteHome()} onClick={event => openCollection(event, '')} aria-label="302 Edits home"><span className="logo-mark" aria-hidden="true" /></a></div>
            <div className="footer__col span-2 start-7"><h3>Browse</h3><a href={collectionId ? `${siteHome()}#latest` : '#latest'} onClick={toArchive}>Latest games</a><a href={archiveHref} onClick={toArchive}>All games</a></div>
            <div className="footer__col span-2"><h3>About</h3><a href={collectionId ? `${siteHome()}#approach` : '#approach'} onClick={toArchive}>About 302 Edits</a><a href={collectionId ? `${siteHome()}#games` : '#games'} onClick={toArchive}>Selected frames</a></div>
            <div className="footer__col span-2"><h3>Archive</h3><a href={source} target="_blank" rel="noopener noreferrer">Zonerama <ArrowUpRight size={14} aria-hidden="true" /></a></div>
          </div>
          <div className="footer__legal"><span>© {year} 302 Edits</span><span>Independent sports photography</span></div>
        </div>
      </div>
    </footer>
  </>;
}
