/**
 * Everything you edit to change what the site SAYS lives here or in src/content/.
 * Layout code never holds copy, so you never need to touch components to change text.
 *
 * Values in [BRACKETS] are placeholders: fill them in before you publish.
 * Links and file paths here are written from the site root ("/systems/", "/cv/x.pdf");
 * the site's address and sub-folder are set once in astro.config.mjs.
 * An empty string ('') hides that item.
 */

export type HomeSectionId = 'hero' | 'skills' | 'systems' | 'about' | 'games' | 'articles' | 'studios' | 'cv' | 'contact';

export interface HomeSection {
  id: HomeSectionId;
  /** Turn the whole section on or off. */
  enabled: boolean;
  /** Small mono label above the title, e.g. "SYSTEMS" → "01 // SYSTEMS". */
  label?: string;
  /** Big section title. */
  title?: string;
  /** Show the "01 //" counter before the label. */
  numbered?: boolean;
  /** Max items for list sections (systems, games, articles). */
  limit?: number;
  /** Systems only for now: 'grid' = wrapping big cards, 'rail' = one row of small cards that scrolls sideways (settings in `rail` below). */
  layout?: 'grid' | 'rail';
}

export const site = {
  // ── Identity ───────────────────────────────────────────────
  name: 'Ahmad Abdelkarim',
  initials: 'AK',
  /** Used for <title>, link previews (LinkedIn, Discord) and search engines. */
  description:
    'Ahmad Abdelkarim, Programming Lead. Gameplay systems for multiplayer action games in Unreal Engine 5 and C++: abilities, predicted movement, networking and gameplay UI.',
  language: 'en',
  /** Picture shown when a link to the site is shared (LinkedIn, Discord, X). 1200×630, in public/.
   *  Pages with their own picture (a system's video thumbnail, a game's cover) use that instead. */
  ogImage: '/og.png',
  ogImageAlt: 'Ahmad Abdelkarim, Programming Lead: multiplayer gameplay that feels instant.',

  // ── Theme ──────────────────────────────────────────────────
  theme: {
    /** Main accent: buttons, labels, links. Mockup options: #5CE1E6, #FFB547, #B9A2FF, #7CF29A */
    accent: '#5CE1E6',
    /** Second accent for highlights (REEL badge, Research tag, list numbers). */
    highlight: '#FF5C8A',
  },

  // ── Top navigation ─────────────────────────────────────────
  nav: [
    { label: 'About', href: '/#about' },
    { label: 'Studios', href: '/#studios' },
    { label: 'Systems', href: '/systems/' },
    { label: 'Games', href: '/games/' },
    { label: 'Articles', href: '/articles/' },
    { label: 'Contact', href: '/#contact' },
  ],

  /** Button at the right of the top menu. Empty href = open the CV PDF (cv.pdf below) in a new tab;
   *  it hides itself until the PDF exists. Empty label = no button. */
  headerButton: { label: 'Resume', href: '' },

  // ── Home: hero ─────────────────────────────────────────────
  hero: {
    eyebrow: 'Programming Lead · UE5 / C++',
    headline: 'Multiplayer gameplay that feels instant.',
    intro:
      'Client-predicted movement, GAS ability frameworks, networking and gameplay UI for online action games, from solo client projects to leading a studio team.',
    primaryButton: { label: 'Watch showreel', href: '#reel' },
    secondaryButton: { label: 'Read articles', href: '/articles/' },
    showreel: {
      /** The YouTube video ID (the part after watch?v=).
       *  Empty = the reel frame and the "Watch showreel" button are hidden and the intro uses the full width. */
      youtubeId: '',
      title: 'Showreel',
      badge: 'REEL',
      /** Optional custom thumbnail in public/, e.g. '/media/showreel.jpg'. Empty = YouTube's own. */
      thumbnail: '',
    },
  },

  // ── Home: skills strip ─────────────────────────────────────
  skills: {
    label: 'CORE_STACK >',
    items: [
      'GAS internals',
      'Predicted CMC movement modes',
      'Lyra architecture',
      'Multiplayer networking',
      'Gameplay UI',
      'Animation programming',
    ],
  },

  // ── Home: about ────────────────────────────────────────────
  about: {
    /** One string = one paragraph. */
    text: [
      "I'm a gameplay programmer with more than seven years in Unreal Engine, and I lead a programming team. I build multiplayer action games, mostly the part players feel: movement, combat, abilities and the UI around them.",
      'I also work with designers, artists and audio to decide how an idea should be built, from how the world reacts to the player to what has to run on the server.',
    ],
    /** Short numbers under the text. Empty list = hidden. */
    facts: [
      { value: '7+', label: 'years in Unreal' },
      { value: 'Up to 4', label: 'programmers led' },
    ],
    /** Cards beside the text. `href` is the proof behind the claim; leave it empty for no link. */
    strengths: [
      {
        title: 'Online play that feels instant',
        text: 'Moves and abilities start on the player\'s machine, and the server checks them. The videos here were recorded with around 100 ms of ping.',
        href: '/systems/predicted-movement-modes/',
        linkLabel: 'Predicted traversal',
      },
      {
        title: 'Tools designers can use alone',
        text: 'Quests, enemy attacks, loot and targeting are data. Designers can add and tune content without waiting for a programmer.',
        href: '/systems/quests-world-logic/',
        linkLabel: 'Quests',
      },
      {
        title: 'Systems made to grow',
        text: 'I build the shared part once and keep it reusable. AGAS, my own plugin on top of the Gameplay Ability System, is the clearest example.',
        href: '/systems/advanced-ability-framework/',
        linkLabel: 'Ability framework',
      },
      {
        title: 'Hard problems',
        text: 'Desyncs, prediction bugs and performance. I measure first and fix the cause, and I change engine source when a project needs it.',
        href: '/systems/melee-combat/',
        linkLabel: 'Melee combat',
      },
    ],
    /** Optional picture of you: a file name in public/about/ without the extension, or a full path. Empty = no picture. */
    photo: '',
  },

  // ── Home: studios ──────────────────────────────────────────
  studios: {
    items: [
      // id: what games use in `studio:` (lower case, no spaces). Don't change it once games use it.
      // logo: a file name in public/studios/ without the extension ('Kiagu' finds Kiagu.jpg / .png / .svg / .webp),
      //       or a full path like '/media/logo.png'. Empty = initials box.
      { id: 'kiagu', name: 'Kiagu Studios', role: 'Programming Lead', logo: 'Kiagu', url: 'https://www.kiagu.com/' },
      { id: 'rekt', name: 'REKT Studios', role: 'Senior Gameplay Programmer', logo: 'Rekt', url: 'https://rektgames.io/' }, // REKT Studios = the company; REKT Games (rektgames.io) = its games
      { id: 'wicked', name: 'Wicked Games AG', role: 'Gameplay Programmer', logo: 'Wicked', url: 'https://store.steampowered.com/search/?developer=Wicked%20Games%20AG' },
    ],
    genresLabel: 'GENRES >',
    genres: ['roguelike', 'arena shooter', 'F1 racing', 'card game', 'anime action RPG'],
  },

  // ── Home: CV ───────────────────────────────────────────────
  cv: {
    /** Put your PDF at public/cv/ with this name. The section hides itself on the live site until the file exists. */
    pdf: '/cv/Ahmad-Abdelkarim-CV.pdf',
    /** Image of page 1 shown as the preview (png/jpg/webp). Optional. */
    preview: '/cv/cv-preview.png',
    text: 'Read it right here, page by page, or grab the PDF.',
    downloadLabel: 'Download PDF',
    viewLabel: 'View full screen',
  },

  // ── Home: contact ──────────────────────────────────────────
  contact: {
    // url: where clicking goes. value: what is shown. Empty value hides the card.
    // Discord profile links need your numeric user ID (Discord: Settings › Advanced › Developer Mode, then right-click yourself › Copy User ID):
    // https://discord.com/users/<that number>. A username in the link doesn't open.
    discord: { value: 'ahmad.ak', url: 'https://discord.com/users/705831837469245521' },
    linkedin: { value: 'Ahmad Abdelkarim', url: 'https://www.linkedin.com/in/ahmad-abdelkarim-0a130817b/' },
    email: { value: 'ahmadak289@gmail.com' },
    phone: { value: '+961 71 351 466' }, // shown as written; the call link ignores the spaces
    freelanceLine: 'Also open to freelance work on gameplay systems, multiplayer and UI.',
  },

  // ── Sideways-scrolling card strips (home systems with layout: 'rail') ──
  rail: {
    /** Cards visible at once per screen width. A decimal shows part of the next card, hinting there's more. */
    columns: { wide: 4, desktop: 3, tablet: 2, phone: 1.15 },
    /** Prev / next buttons beside the section title. They hide themselves when every card fits. */
    arrows: true,
    /** Fade on the side that still has cards to scroll to. */
    edgeFade: true,
    /** Drag the strip with the mouse. Touch screens always swipe. */
    drag: true,
    /** Scroll slowly on its own; pauses on hover, focus, touch or off-screen and rewinds at the end.
     *  Always off for visitors whose system asks for reduced motion. */
    autoScroll: false,
    /** Auto-scroll speed in pixels per second. */
    autoScrollSpeed: 30,
  },

  // ── Home: section order, labels, on/off ────────────────────
  // Reorder this list to reorder the home page.
  home: {
    sections: [
      { id: 'hero', enabled: true },
      { id: 'skills', enabled: true },
      { id: 'about', enabled: true, label: 'ABOUT', title: 'About me', numbered: true },
      { id: 'studios', enabled: true, label: 'STUDIOS', title: "Studios I've worked with", numbered: true },
      { id: 'systems', enabled: true, label: 'SYSTEMS', title: 'Featured systems', numbered: true, limit: 12, layout: 'rail' },
      { id: 'games', enabled: true, label: 'GAMES', title: "Games I've worked on", numbered: true, limit: 6 },
      { id: 'articles', enabled: true, label: 'ARTICLES', title: 'Problems solved & research', numbered: true, limit: 5 },
      // CV preview section: off. The Resume button in the top bar opens the PDF instead.
      { id: 'cv', enabled: false, label: 'CV', title: 'Résumé', numbered: true },
      { id: 'contact', enabled: true, label: 'CONTACT', title: "Let's talk", numbered: true },
    ] satisfies HomeSection[],
  },

  // ── Page titles for the list pages ─────────────────────────
  pages: {
    systems: { label: 'SYSTEMS', title: 'Systems', intro: 'Every system has a video breakdown. Filter by area.' },
    games: { label: 'GAMES', title: "Games I've worked on", intro: 'Studio titles and client projects, from early access to the ones that never made it out.' },
    articles: { label: 'ARTICLES', title: 'Articles', intro: 'Deep dives into problems I solved, research on advanced topics, and tutorials.' },
  },

  // ── Feature toggles ────────────────────────────────────────
  features: {
    /** Dot-grid background. */
    dotGrid: true,
    /** Bracket corners around the big video frames. */
    hudCorners: true,
    /** Tag / type filter buttons on lists. */
    filters: true,
    /** Play a system's short `preview` loop when hovering its card. */
    hoverPreviews: true,
    /** Pages for games marked `page: true`. Off = every game is a card only. */
    gamePages: true,
    /** Clicking a game card opens a quick-view popup (details, systems, links). Off = plain cards. */
    gameQuickView: true,
    /** Popup layout: 'top' = cover across the top (best for 16:9 art), 'side' = cover in a column on the left. Phones always stack. */
    gameQuickViewLayout: 'top' as 'top' | 'side',
    /** Show each game's `highlights` bullets on its card. */
    gameHighlights: true,
    /** "On this page" list on articles. */
    toc: true,
    /** "N min read" on articles. */
    readingTime: true,
    /** Copy button on code blocks. */
    codeCopy: true,
    /** Draw ```mermaid blocks as diagrams. */
    mermaid: true,
    /** Previous / next within an article series. */
    seriesNav: true,
    /** RSS feed at /rss.xml. */
    rss: true,
    /** Show draft entries while running `npm run dev`. Drafts never appear on the live site. */
    draftsInDev: true,
    /** Comments under articles via GitHub Discussions (giscus.app gives you these values). */
    comments: {
      enabled: false,
      repo: '', // 'ahmadkarim-dev/ahmadkarim-dev.github.io'
      repoId: '',
      category: '',
      categoryId: '',
    },
  },

  footer: {
    copyright: `© ${new Date().getFullYear()} Ahmad Abdelkarim`,
    tag: 'BUILD // ahmadkarim-dev.github.io',
  },
};

export type Site = typeof site;
