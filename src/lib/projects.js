// Store and product destinations shared by the catalogue and studio timeline.
export const PROJECT_LINKS = {
  metropol: {
    promo: '/metropol-omega/'
  },
  torpidodan: {
    appStore: 'https://apps.apple.com/tr/app/torpidodan-galerici-oyunu/id6807162427?l=tr',
    googlePlay: 'https://play.google.com/store/apps/details?id=com.ardeko.torpidodan'
  },
  rushville: {
    appStore: 'https://apps.apple.com/tr/app/rushville/id6808291839?l=tr',
    googlePlay: 'https://play.google.com/store/apps/details?id=com.ardeko.rushville'
  },
  skyline: {
    appStore: 'https://apps.apple.com/tr/app/skyline-swinger/id6807957503?l=tr',
    googlePlay: 'https://play.google.com/store/apps/details?id=com.ardeko.skylineswinger'
  },
  switch: {
    appStore: 'https://apps.apple.com/tr/app/switch-master-railway/id6770972534?l=tr',
    googlePlay: 'https://play.google.com/store/apps/details?id=com.ardeko.switchmaster'
  },
  ardio: {
    live: 'https://ardio.space',
    promo: 'https://ardio.site'
  },
  decoy: {
    live: '/decoy/'
  },
  forza: {
    live: 'https://ardaguner.com/forza-orbit'
  },
  apex: {
    live: 'https://ardaguner.com/apex-shift'
  },
  lore: {
    itch: 'https://ardeko.itch.io/legend-of-rey'
  }
};

export function storeUrl(href, lang) {
  if (lang !== 'en') return href;
  if (href.startsWith('https://apps.apple.com/')) return href.replace('l=tr', 'l=en');
  if (href.startsWith('https://play.google.com/')) {
    const url = new URL(href);
    url.searchParams.set('hl', lang);
    return url.href;
  }
  return href;
}
