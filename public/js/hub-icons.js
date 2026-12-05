/* Mivora Link Hub — shared icon set (used by the public /links page and Settings → Link Hub) */
(function (root) {
  const ICONS = {
    track:     { label: "Track Order", d: '<rect x="1" y="4" width="14" height="11" rx="2"/><path d="M15 8h4l3 3v4h-7z"/><circle cx="5.5" cy="17.5" r="2"/><circle cx="18.5" cy="17.5" r="2"/>' },
    shop:      { label: "Shop", d: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>' },
    whatsapp:  { label: "WhatsApp", d: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.7-5.2A8.5 8.5 0 1 1 21 11.5z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2.2-1.1-.9.8c-1-.4-1.9-1.3-2.3-2.3l.8-.9L10.8 7.7z"/>' },
    instagram: { label: "Instagram", d: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="0.8" fill="currentColor"/>' },
    facebook:  { label: "Facebook", d: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>' },
    tiktok:    { label: "TikTok", d: '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.6 2 4.2 5 4.5"/>' },
    youtube:   { label: "YouTube", d: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.5v5l4.5-2.5z"/>' },
    telegram:  { label: "Telegram", d: '<path d="M21 4 3 11l6 2.5L11 20l3-4.5 5 3.5z"/><path d="m9 13.5 10-8"/>' },
    twitter:   { label: "X / Twitter", d: '<path d="M4 4l16 16M20 4 4 20"/>' },
    linkedin:  { label: "LinkedIn", d: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>' },
    pinterest: { label: "Pinterest", d: '<path d="M9 21V4h5a4 4 0 0 1 0 8H9"/>' },
    spotify:   { label: "Music", d: '<circle cx="12" cy="12" r="9"/><path d="M7.500 9.500c3-1 6-.8 9 .8M8 12.500c2.500-.7 5-.5 7.500.8M8.500 15.300c2-.5 4-.3 5.800.6"/>' },
    web:       { label: "Website", d: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.800 2.800 2.800 15.200 0 18-2.800-2.800-2.800-15.200 0-18z"/>' },
    catalog:   { label: "Catalogue", d: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/>' },
    gift:      { label: "Gift / Offer", d: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18M12 9c-3 0-4.500-4-2-4.500S12 9 12 9zm0 0c3 0 4.500-4 2-4.500S12 9 12 9z"/>' },
    star:      { label: "Reviews", d: '<path d="M12 2l2.900 6.200L22 9.200l-5 4.900 1.200 6.900L12 17.800 5.800 21 7 14.100 2 9.200l7.100-1z"/>' },
    heart:     { label: "Favourite", d: '<path d="M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-2.500A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11z"/>' },
    card:      { label: "Payments", d: '<rect x="2.500" y="5" width="19" height="14" rx="3"/><path d="M2.500 10h19M6.500 15h4"/>' },
    phone:     { label: "Call", d: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>' },
    mail:      { label: "Email", d: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.500 7.500 12 13l8.500-5.500"/>' },
    map:       { label: "Location", d: '<path d="M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>' },
    link:      { label: "Link", d: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>' }
  };
  function svg(key) {
    const i = ICONS[key] || ICONS.link;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + i.d + '</svg>';
  }
  const api = { ICONS: ICONS, svg: svg };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.HUB_ICONS = api;
})(typeof window !== "undefined" ? window : globalThis);
