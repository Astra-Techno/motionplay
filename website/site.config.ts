import app from './contracts/app.json';
import type { SiteSettings } from './src/settings';

/**
 * Everything about the company and the brand that can change, in one place. Change a line, build
 * again, and it changes on every page, in messages and on pictures people share. The admin's
 * settings lie over these values (see CONTRACTS.md, 2).
 */
export const site: SiteSettings = {
  brand: {
    name: 'MoveNWow',
    /** A picture in `public/`, for example '/logo.svg'. null: the drawn mark. */
    logo: null,
    /** Without https:// and slash, for example 'example.com'. */
    domain: 'movenwow.com',
    tagline: {
      en: 'Every Move. A Wow Moment.',
      ta: 'ஒவ்வோர் அசைவும் ஒரு வாவ் தருணம்.',
    },
    /** Cornflower blue as dark as white words on it need, and buttercream. DESIGN_SYSTEM.md, Colour. */
    colours: { accent: '#4666EB', accent2: '#FFE7A3' },
  },
  company: {
    /** Legal name for the terms and the foot of the page. Empty: the brand's name stands there. */
    name: '',
    founder: 'Mathavan',
    place: { en: 'Sivakasi, Tamil Nadu, India', ta: 'சிவகாசி, தமிழ்நாடு, இந்தியா' },
  },
  contact: {
    email: 'gjmat28@gmail.com',
    phone: '+91 99944 39081',
    /** With the country code, digits only, for example '919876543210'. Empty: no WhatsApp button. */
    whatsapp: '919994439081',
  },
  social: { linkedin: '', youtube: '', instagram: '', facebook: '', x: '' },
  currency: 'INR',
  download: {
    /** The Android app for the TV and the phone: always the newest build (contracts/app.json). */
    url: app.url,
    /** Empty: the page shows the version of the newest build by itself (src/lib/appVersion.ts). */
    version: '',
    /** What stands under the app's icon, if that is another name than the brand's. */
    app: '',
    /** Not signed for a store yet: the page says that it is a preview. */
    preview: true,
  },
  /** true once a lawyer has read all four legal pages: until then each of them says so. */
  legalReviewed: false,
  hiddenCategories: [],
  /** Over the calculator's own examples, by currency and model (src/lib/calculator.ts). */
  calculator: {},
  packages: {},
  /** The front page in search results. Empty: the words in src/content/meta/home.ts. */
  seo: {
    title: { en: '', ta: '' },
    about: { en: '', ta: '' },
    /** The codes from Google Search Console and Bing Webmaster Tools, once the owner has them. */
    google: '',
    bing: '',
    /** 'block': robots.txt asks services that train AI models to stay away. Search is not touched. */
    training: 'allow',
    /** Stays empty here: single pages are changed in their own files, or in the dashboard under "Search". */
    pages: {},
  },
  /**
   * Visitor statistics. Stays empty here: the owner enters the ID in the dashboard, and only then is
   * anybody asked or counted (docs/website-discovery/GA4_GTM_SETUP.md).
   */
  analytics: { ga4: '', gtm: '' },
  /**
   * Clips of real players: files in `public/clips/`. Only people who agreed to be on the website;
   * for a child, a parent. Empty: recordings of the games themselves.
   */
  clips: [],
  /** Stays off here: `accounts.on` in the server's config.php opens accounts on the website. */
  accounts: { on: false },
};
