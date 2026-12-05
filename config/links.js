// ─────────────────────────────────────────────────────────────
//  Mivora Link Hub — STARTER DEFAULTS ONLY.
//  මේවා පළවෙනි වතාවට page එක open වෙද්දී විතරක් database එකට ඇතුල් වෙනවා.
//  ඊට පස්සේ සියල්ල Settings → Link Hub එකෙන් edit කරන්න (මේ file එක edit කරන්න ඕන නෑ).
//  icon: track | shop | whatsapp | instagram | facebook | tiktok | youtube | telegram | web | phone | mail | map | link ...
// ─────────────────────────────────────────────────────────────
module.exports = {
  name: "Mivora Studio",
  tagline: "Wear Your Aura",
  bio: "Handcrafted couture from our Sri Lankan atelier. Order, follow, or reach us below.",

  links: [
    {
      label: "Track Your Order",
      sub: "Live updates from atelier to doorstep",
      url: "/track",
      icon: "track",
      featured: true,
    },
    {
      label: "Order on WhatsApp",
      sub: "Chat with our studio team",
      url: "https://wa.me/94XXXXXXXXX?text=Hi%20Mivora%2C%20I%27d%20like%20to%20place%20an%20order",
      icon: "whatsapp",
    },
    {
      label: "Instagram",
      sub: "New drops & behind the scenes",
      url: "https://instagram.com/YOUR_HANDLE",
      icon: "instagram",
    },
    {
      label: "Facebook",
      sub: "Collections & updates",
      url: "https://facebook.com/YOUR_PAGE",
      icon: "facebook",
    },
    {
      label: "TikTok",
      sub: "Styling clips",
      url: "https://tiktok.com/@YOUR_HANDLE",
      icon: "tiktok",
    },
    {
      label: "Call the Studio",
      sub: "+94 XX XXX XXXX",
      url: "tel:+94XXXXXXXXX",
      icon: "phone",
    },
  ],

  footer: "© Mivora Studio",
};
