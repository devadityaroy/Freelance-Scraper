import { categories, phoneURL, maps, validEmail } from "./leads.mjs";
export const themes = [
  [
    "A table worth sharing.",
    "#f4e9ce",
    "#263a2d",
    "View menu",
    "Morning tiffin|Lunch favourites|Evening specials",
    "An easy start to the day.|Ask what’s on the menu today.|Something to share at the end of the day.",
    "Menu",
  ],
  [
    "Make every rep count.",
    "#ceff43",
    "#111414",
    "Explore training",
    "Strength|Conditioning|Personal coaching",
    "Build a routine around the weights.|Train for stamina and movement.|Ask about a guided first session.",
    "Training",
  ],
  [
    "A little time for you.",
    "#f1d5be",
    "#512f26",
    "Our services",
    "Cut & style|Colour|Occasion looks",
    "Shape, length and a fresh finish.|Explore a change in tone.|Plan a look for your next event.",
    "Treatments",
  ],
  [
    "Fresh from the oven.",
    "#ffdda2",
    "#522317",
    "See the bakes",
    "Breads|Pastries|Celebration cakes",
    "A daily staple for the table.|Pick a treat to go with coffee.|Ask about sizes and pickup dates.",
    "Bakery counter",
  ],
  [
    "Find your signature.",
    "#f6ead6",
    "#471b2c",
    "Shop the edit",
    "New arrivals|Everyday picks|Occasion edit",
    "See what’s just come in.|Discover pieces for your daily routine.|Find a special gift or a finishing touch.",
    "Collection",
  ],
  [
    "Care starts here.",
    "#daf9ff",
    "#103d47",
    "Plan your visit",
    "First visit|Consultations|Follow-up",
    "Find the clinic and check opening times.|Ask about available appointments.|Get in touch to plan a return visit.",
    "Patient guide",
  ],
  [
    "Slow down. Sip here.",
    "#eee3c4",
    "#2d3521",
    "See the menu",
    "Coffee|Cold drinks|Small bites",
    "From a quick espresso to a long morning.|Something chilled for the afternoon.|Find a pairing for your drink.",
    "At the counter",
  ],
  [
    "Stay a little longer.",
    "#fbedd0",
    "#2e322a",
    "Explore the stay",
    "Rooms|Your arrival|The neighbourhood",
    "Check rates and availability for your dates.|Plan check-in and get directions.|Ask for nearby places to explore.",
    "Your stay",
  ],
  [
    "Let’s work together.",
    "#dfdcff",
    "#222039",
    "Learn more",
    "Services|Process|Enquiries",
    "Explore what we can help you with.|Discuss your priorities and timelines.|Tell us what you have in mind.",
    "Overview",
  ],
];
export const escapeHTML = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (k) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        k
      ],
  );
export function generate(b, img, title = "", style = "Signature") {
  const [defaultTitle, paper, ink, action, items, descriptions, label] =
    themes[b.cat];
  const esc = escapeHTML,
    titleText = esc(title.trim() || defaultTitle);
  const reverse = style === "Night",
    modern = style === "Modern" || b.cat === 1 || b.cat === 5 || b.cat === 8;
  const heading = modern ? "Arial, sans-serif" : "Georgia, serif";
  const directions = esc(maps(b)),
    call = b.phone && phoneURL(b).length > 5;
  const art = img?.startsWith("data:image/jpeg;base64,") ? esc(img) : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(b.name)} — Design concept</title><style>
 *{box-sizing:border-box}html{scroll-behavior:smooth}body{--paper:${reverse ? ink : paper};--ink:${reverse ? paper : ink};margin:0;color:var(--ink);background:var(--paper);font:16px Arial,sans-serif;overflow-wrap:anywhere}h1,h2,h3,b{font-family:${heading};letter-spacing:-.055em;font-weight:${modern ? 750 : 400};margin:0;line-height:1.01}header,footer,nav{display:flex;align-items:center;justify-content:space-between;gap:20px}header,footer{padding:23px 5vw}header b{font-size:clamp(23px,3.1vw,45px);max-width:60%}a{color:inherit;text-decoration:none}.btn{display:inline-flex;gap:20px;align-items:center;padding:16px 24px;color:var(--paper);background:var(--ink);border-radius:${modern ? "4px" : "99px"};transition:.3s}.btn:hover{transform:translateY(-4px)}small{text-transform:uppercase;letter-spacing:.16em;font-size:11px;line-height:1.5}
 main{display:grid;grid-template-columns:1.05fr 1fr;align-items:center;padding:3vw 5vw 6vw;gap:4vw;min-height:80svh}main>div{animation:in 1s both}figure{margin:0;position:relative;overflow:hidden;height:70svh;min-height:360px;border-radius:${[0, 2, 6].includes(b.cat) ? "48% 48% 8px 8px" : b.cat === 5 ? "40px" : "3px"}}img{height:100%;width:100%;object-fit:cover;animation:zoom 18s ease-in-out infinite alternate}h1{font-size:clamp(55px,7.6vw,128px);margin:28px 0 42px;${b.cat === 1 ? "text-transform:uppercase;font-style:italic;" : ""}}
 ${[1, 7, 4].includes(b.cat) ? 'main{position:relative;isolation:isolate;color:white;min-height:82svh;display:flex}main>div{max-width:760px}figure{position:absolute;inset:0;height:100%;z-index:-1;min-height:0}figure:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#090a0be3,transparent 130%)}main .btn{color:' + ink + ";background:" + paper + "}" : ""}
 section{padding:7vw 5vw;border-top:1px solid color-mix(in srgb,var(--ink) 30%,transparent)}h2{font-size:clamp(42px,6vw,96px);margin-bottom:4vw}article{border-top:1px solid currentColor;padding:25px 0;display:grid;grid-template-columns:10% 40% 1fr;align-items:center;transition:padding .35s}article:hover{padding-left:2vw}h3{font-size:clamp(28px,3vw,60px)}p{line-height:1.6;max-width:520px}#contact{background:var(--ink);color:var(--paper)}#contact a{border-bottom:1px solid;display:inline-block;margin:12px 22px 12px 0;padding-bottom:5px}footer{font-size:12px} @keyframes in{from{opacity:0;transform:translateY(35px)}}@keyframes zoom{to{transform:scale(1.13)}}@media(max-width:680px){main{grid-template-columns:1fr;padding:54px 6vw}figure{height:50svh}nav a:first-child{display:none}nav .btn{font-size:13px;padding:12px}article{grid-template-columns:15% 1fr}article p{grid-column:2}section{padding:58px 6vw}footer{display:block}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
 </style></head><body id="top"><header><b>${esc(b.name)}</b><nav><a href="#offer">${label}</a><a href="#contact" class="btn">Contact ↗</a></nav></header>
 <main><div><small>${categories[b.cat]} &nbsp; / &nbsp; ${esc(b.area)}</small><h1>${titleText}</h1><a href="#offer" class="btn">${action} ↓</a></div><figure><img src="${art}" alt="Illustrative category photograph"></figure></main>
 <section id="offer"><h2>${label}</h2>${items
   .split("|")
   .map(
     (x, i) =>
       "<article><small>0" +
       (i + 1) +
       "</small><h3>" +
       x +
       "</h3><p>" +
       descriptions.split("|")[i] +
       "</p></article>",
   )
   .join("")}</section>
 <section id="contact"><h2>${b.cat === 7 ? "Plan your stay." : "Get in touch."}</h2><p>${esc(b.address || b.area)}</p>${call ? '<a href="' + phoneURL(b) + '">Call ' + esc(b.phone) + "</a>" : ""}${validEmail(b.email) && !b.emailSource ? '<a href="mailto:' + esc(b.email) + '">' + esc(b.email) + "</a>" : ""}<a href="${directions}" target="_blank" rel="noopener noreferrer">Directions ↗</a></section>
 <footer><p>Independent design concept for ${esc(b.name)}. Sample offerings and illustrative photography.</p><a href="#top">Back to top ↑</a></footer></body></html>`;
}
