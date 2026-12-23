// PUBLIC values only. The Headless token is meant to be public; the Tebex SECRET key never comes here.
export const HEADLESS = 'https://headless.tebex.io/api';
export const TOKEN = '153qs-7c542c5b89cf2c829226572babf0a6ff219bf2f9';
export const SITE_URL = 'https://coffeebench2.github.io/aero-store/';
export const BILL_SVG = 'https://gist.githubusercontent.com/CoffeeBench2/f28a3571c35d9db76e1d2ae96103e9ab/raw/server-bill.svg';
export const SUPPORTERS_URL = 'https://gist.githubusercontent.com/CoffeeBench2/f28a3571c35d9db76e1d2ae96103e9ab/raw/supporters.json';
export const BILL_JSON = 'https://gist.githubusercontent.com/CoffeeBench2/f28a3571c35d9db76e1d2ae96103e9ab/raw/server-bill.json';
// Owner 2026-12-22 (200 since 12-23): if a month's total reaches this, the server gets upgraded. The bill's own target comes with BILL_JSON.
export const UPGRADE_USD = 200;
// Flip to true at the restart that puts auth 1.15.64 live AND raises Admiral/Emperor to $19.98 / $32.98 on Tebex.
// Until then the site must not advertise the animated titles or the forever Beans titles (early subscribers keep
// their price for good).
export const TITLES_LIVE = true;
// Minecraft snowfall behind the pages. Set to false when winter is over.
export const SNOW = true;
export const MANAGE_SUBS_URL = 'https://checkout.tebex.io/payment-history';
export const PACKAGES = Object.freeze({
  7769907: { kind: 'rank', rank: 'DECKHAND' }, 7769910: { kind: 'rank', rank: 'NAVIGATOR' },
  7769912: { kind: 'rank', rank: 'CAPTAIN' }, 7769914: { kind: 'rank', rank: 'ADMIRAL' },
  7828595: { kind: 'rank', rank: 'EMPEROR' },
  7769915: { kind: 'beans', beans: 100 }, 7769917: { kind: 'beans', beans: 550 },
  7769918: { kind: 'beans', beans: 1200 }, 7828599: { kind: 'beans', beans: 2500 },
  7896960: { kind: 'limited', limited: 'doom' },
  // Shown only while Tebex lists them, so switching a package on there puts it on sale here.
  7899208: { kind: 'pack', pack: 'winter' }, 7899213: { kind: 'pack', pack: 'starter' },
  7899215: { kind: 'pass', rank: 'NAVIGATOR', days: 90 }, 7899218: { kind: 'pass', rank: 'CAPTAIN', days: 90 },
  7899229: { kind: 'pass', rank: 'CAPTAIN', lifetime: true }, 7899231: { kind: 'pass', rank: 'ADMIRAL', lifetime: true },
  7899233: { kind: 'pass', rank: 'EMPEROR', lifetime: true },
});
