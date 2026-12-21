/*
 * UniFi Flow Card – UniFi-Netzwerk (Gateway, Switches, Access Points) als animiertes Schema für Home Assistant
 * https://github.com/pumabaer/HA-Unifi-Card
 * MIT License
 */
const CARD_VERSION = "2026.12.3";
const TAG = "unifi-flow-card";

/* Entitätsnamen, die sich aus "prefix" ergeben (deutsche Namen der Integration UniFi Network+) */
const BY_PREFIX = {
  gateway: { cpu: "cpu", ram: "arbeitsspeicher" },
  switch: { uplink: "uplink", active_ports: "aktive_ports", poe: "poe_leistung" },
  ap: { uplink: "uplink", clients: "clients", band24: "wifi0_kanalauslastung", band5: "wifi1_kanalauslastung", satisfaction: "zufriedenheit" },
  /* Port am Switch, aus Sicht der Clients: UniFi Network+ nennt "Download", was der Switch vom AP empfängt – also vertauscht */
  port: { download: "upload", upload: "download" },
  line: { download: "upload", upload: "download", link: "verbindungsgeschwindigkeit" },
};

const TEXT = {
  de: {
    title: "Netzwerk", online: "Online", offline: "Offline", nodata: "Keine Daten", backup: "Backup aktiv", backupOf: (n) => `${n}-Backup aktiv`,
    download: "Download", upload: "Upload", latency: "Latenz", clients: "Clients", protection: "SCHUTZ",
    threats: (n) => (n === 1 ? "1 Angriff" : `${n} Angriffe`), lastHour: "letzte Stunde", ready: "bereit", active: "aktiv", down: "gestört",
    radioOff: "aus", ports: "Ports", fwOk: "Firmware aktuell", fwNew: "Update verfügbar", wired: (n) => `Weitere Ports · ${n}`,
  },
  en: {
    title: "Network", online: "Online", offline: "Offline", nodata: "No data", backup: "Backup active", backupOf: (n) => `${n} backup active`,
    download: "Download", upload: "Upload", latency: "Latency", clients: "Clients", protection: "SECURITY",
    threats: (n) => (n === 1 ? "1 threat" : `${n} threats`), lastHour: "last hour", ready: "standby", active: "active", down: "down",
    radioOff: "off", ports: "ports", fwOk: "Firmware up to date", fwNew: "Update available", wired: (n) => `Other ports · ${n}`,
  },
};

const GONE = ["unavailable", "unknown", "none", ""];
const ONLINE = ["on", "connected", "online", "home", "up", "true", "1"];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cut = (s, n) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
/* Laufzeit der Punkte: 0 Mbit/s = 4 s, ab 1 Gbit/s = 0,6 s */
const pace = (v) => Math.max(0.6, 4 - 1.13 * Math.log10(1 + v));
const load = (v) => (v < 40 ? "#22c55e" : v < 70 ? "#f59e0b" : "#ef4444");
/* Faktor nach Mbit/s */
const RATE = { "bit/s": 1e-6, "kbit/s": 1e-3, "Mbit/s": 1, "Gbit/s": 1e3, "B/s": 8e-6, "kB/s": 8e-3, "MB/s": 8, "GB/s": 8e3, "KiB/s": 0.008192, "MiB/s": 8.388608, "GiB/s": 8589.934592 };

const ICON = {
  globe: `<circle r="7"/><ellipse rx="3" ry="7"/><path d="M-7,0H7M-6,-3.6H6M-6,3.6H6"/>`,
  lte: `<path d="M0,-1V8M-3,8H3M-3.4,-4.4a4.6,4.6 0 0 0 0,6.6M3.4,-4.4a4.6,4.6 0 0 1 0,6.6M-6,-7a8.4,8.4 0 0 0 0,11.8M6,-7a8.4,8.4 0 0 1 0,11.8"/><circle cy="-1.2" r="1.3" class="fill"/>`,
};
const CHIPS = [
  ["download", "#38bdf8", "M12 3v13m0 0-5-5m5 5 5-5M5 21h14"],
  ["upload", "#a78bfa", "M12 17V4m0 0L7 9m5-5 5 5M5 21h14"],
  ["latency", "#22c55e", "M2 12h4l3-8 5 16 3-8h5"],
  ["clients", "#f59e0b", "M4 17V6h16v11M2 20h20"],
];

/* ---------- SVG-Bausteine ---------- */
const cable = (id, d) => `<g class="pipe off" id="${id}"><path class="ps" d="${d}"/><path class="pt" d="${d}"/><path class="pg" d="${d}"/><path class="pf" d="${d}"/></g>`;
/* Portreihe wie am Gerät: ungerade oben, gerade unten */
function portGrid(id, x, y, n, width) {
  const p = Math.min(11, width / Math.ceil(n / 2));
  return Array.from({ length: n }, (_, i) => `<rect id="${id}-${i + 1}" x="${(x + (i >> 1) * p).toFixed(1)}" y="${y + (i & 1) * 9}" width="${(p * 0.77).toFixed(1)}" height="6.5" rx="1.4" class="port"/>`).join("");
}
const box = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#dev)" class="devb" filter="url(#sh)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#gloss)" opacity=".4"/>`;
const meter = (id, x, y, l, c) => `<g id="${id}"><text x="${x}" y="${y}" class="d-s">${l}</text><rect x="${x + 22}" y="${y - 5}" width="52" height="5" rx="2.5" class="trk2"/><rect id="${id}-b" x="${x + 22}" y="${y - 5}" width="0" height="5" rx="2.5" fill="${c}" class="bar"/><text id="${id}-v" x="${x + 79}" y="${y}" class="d-v"></text></g>`;
function apSvg(id, x, y, name, rate) {
  const o = rate ? RATE_H : 0;
  const band = (k, yy, l) => `<g id="${id}-${k}"><text x="${x - 37}" y="${yy + 3}" class="b-t">${l}</text><rect x="${x - 22}" y="${yy - 1.6}" width="30" height="4" rx="2" class="trk"/><rect id="${id}-${k}-b" x="${x - 22}" y="${yy - 1.6}" width="0" height="4" rx="2" class="bar"/><text id="${id}-${k}-v" x="${x + 37}" y="${yy + 3}" text-anchor="end" class="b-t"></text></g>`;
  return `<g class="ap" id="${id}" data-e="${id}"><circle cx="${x}" cy="${y}" r="21" class="wave"/><circle cx="${x}" cy="${y}" r="21" class="wave w2"/>
    <circle cx="${x}" cy="${y}" r="21" fill="url(#apG)" class="apb" filter="url(#sh)"/><circle cx="${x}" cy="${y}" r="13.5" class="ring"/>
    <text id="${id}-n" x="${x}" y="${y + 4}" text-anchor="middle" class="ap-n"></text>
    <text x="${x}" y="${y + 33}" text-anchor="middle" class="ap-t">${esc(cut(name, 15))}</text>
    ${rate ? `<g id="${id}-r" data-e="${id}-r"><rect x="${x - 38}" y="${y + 36}" width="76" height="9" fill="transparent"/><text x="${x}" y="${y + 43.5}" text-anchor="middle" class="r-t"><tspan class="r-d">↓</tspan> <tspan id="${id}-dl"></tspan><tspan class="r-u" dx="5">↑</tspan> <tspan id="${id}-ul"></tspan><tspan id="${id}-u" class="r-e" dx="2.5"></tspan></text></g>` : ""}
    ${band("b24", y + 41 + o, "2,4")}${band("b5", y + 50 + o, "5")}
    <g id="${id}-q" class="q" data-e="${id}-q" style="display:none"><rect x="${x + 9}" y="${y - 25}" width="28" height="12" rx="6"/><text id="${id}-q-v" x="${x + 23}" y="${y - 16.4}" text-anchor="middle"></text></g></g>`;
}

const hasRate = (a) => !!(a.download || a.upload);

/* ---------- Anordnung ----------
 * Jeder Switch bekommt so viele Spalten, wie seine APs brauchen; es kommen Reihen dazu, bis alles in vier Spalten passt. */
const LEFT = 12, WIDTH = 464, GAP = 8, SW_Y = 196, AP_Y = 289, RATE_H = 11;
function layout(switches) {
  const o = switches.some((s) => s.aps.some(hasRate)) ? RATE_H : 0, ROW_H = 91 + o;
  const max = Math.max(4, switches.length);
  const cols = (rows) => switches.map((s) => Math.max(1, Math.ceil(s.aps.length / rows)));
  let rows = 1;
  while (cols(rows).reduce((a, b) => a + b, 0) > max) rows++;
  const c = cols(rows), cw = WIDTH / Math.max(1, c.reduce((a, b) => a + b, 0));
  let x = LEFT;
  const sw = switches.map((s, i) => {
    const w = c[i] * cw - GAP, r = { x, w, cx: x + w / 2 };
    r.aps = s.aps.map((_, j) => {
      const row = Math.floor(j / c[i]), col = j % c[i];
      return { row, x: x + col * cw + (cw - GAP) / 2, y: AP_Y + row * ROW_H, lane: x + col * cw + (cw - GAP) / 2 + Math.min(47 + (row - 1) * 5, 57, cw < 110 ? (cw - GAP) / 2 - 3 : 57) };
    });
    x += c[i] * cw;
    return r;
  });
  const used = Math.max(0, ...sw.flatMap((s) => s.aps.map((a) => a.row + 1)));
  return { sw, height: !switches.length ? 162 : used ? AP_Y + (used - 1) * ROW_H + 58 + o : SW_Y + 58 };
}

function schematic(c, t) {
  const L = layout(c.switches), wx = c.wans.length === 1 ? [225] : [160, 290];
  const drop = [215, 265];
  return `<svg viewBox="0 0 480 ${L.height}" xmlns="http://www.w3.org/2000/svg"><defs>
    <linearGradient id="dev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5f5f4"/><stop offset="1" stop-color="#d0d3d8"/></linearGradient>
    <radialGradient id="apG" cx=".4" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfd4da"/></radialGradient>
    <radialGradient id="scr"><stop offset="0" stop-color="#1e3a5f"/><stop offset="1" stop-color="#0b1220"/></radialGradient>
    <linearGradient id="gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".18" stop-color="#fff" stop-opacity=".5"/><stop offset=".34" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-opacity=".28"/></filter>
  </defs>
  ${c.entities.threats ? `<g data-e="threats"><text x="14" y="18" class="cap">${t.protection}</text><text x="14" y="33" class="big" id="thr"></text><text x="14" y="43" class="sub">${t.lastHour}</text></g>` : ""}
  ${c.wlans.length ? `<text x="474" y="18" text-anchor="end" class="cap">WLAN</text>${c.wlans.slice(0, 4).map((w, i) => `<g class="wl" id="wl${i}" data-e="wl${i}"><text x="465" y="${31 + i * 11.5}" text-anchor="end">${esc(cut(w.name ?? w.entity, 14))}<tspan id="wl${i}-n" class="wl-n" dx="3"></tspan></text><circle cx="471" cy="${28.4 + i * 11.5}" r="2.8"/></g>`).join("")}` : ""}
  ${c.wans.map((w, i) => {
    const d = c.wans.length === 1 ? `M${wx[i]},37 V84` : `M${wx[i]},37 V62 H${drop[i]} V84`;
    return `<g class="wan ${w.backup ? "bak" : ""}" id="wan${i}" data-e="wan${i}"><path class="e-line" d="${d}"/><path class="e-flow" d="${d}"/>
      <g transform="translate(${wx[i]},24)"><circle r="13" class="src-bg"/><g class="ico">${ICON[w.icon] ?? ICON[w.backup ? "lte" : "globe"]}</g><path d="M-7,-7L7,7M7,-7L-7,7" class="cross"/>
      <text x="18" y="-2" class="src-lbl">${esc(cut(w.name ?? `WAN ${i + 1}`, 16))}</text><text x="18" y="8.5" class="src-val" id="wan${i}-v"></text></g></g>`;
  }).join("")}
  ${L.sw.map((s, i) => {
    const gx = Math.max(110, Math.min(370, s.cx)), up = gx === s.cx ? `M${gx},148 V${SW_Y}` : `M${gx},148 V172 H${s.cx} V${SW_Y}`;
    return cable(`up${i}`, up) + s.aps.map((a, j) => cable(`c${i}_${j}`, a.row === 0 ? `M${a.x},${SW_Y + 46} V${a.y - 21}` : `M${a.lane},${SW_Y + 46} V${a.y - 8} H${a.x}`)).join("");
  }).join("")}
  <g data-e="gw">${box(90, 84, 300, 66, 10)}
    <g id="gw-t"><circle cx="123" cy="117" r="23" fill="url(#scr)" stroke="#94a3b8"/><circle cx="123" cy="117" r="17.5" class="gau"/><circle cx="123" cy="117" r="17.5" class="gav"/><text x="123" y="120.5" text-anchor="middle" class="scr" id="gw-temp"></text></g>
    <text x="158" y="103" class="d-T">${esc(cut(c.gateway.name ?? "Gateway", 20))}</text>
    ${meter("gw-cpu", 158, 120, "CPU", "#0ea5e9")}${meter("gw-ram", 158, 135, "RAM", "#8b5cf6")}
    ${portGrid("gwp", 290, 99, c.gateway.ports ?? 0, 88)}
    <g id="gw-fw"><text x="290" y="135" class="d-s" id="gw-fw-v"></text><circle cx="378" cy="132.5" r="3" class="fwd"/></g></g>
  ${L.sw.map((s, i) => {
    const w = c.switches[i], n = w.ports ?? 0, wide = s.w > 180;
    return `<g class="sw" id="sw${i}" data-e="sw${i}">${box(s.x, SW_Y, s.w, 46, 8)}
      <text x="${s.x + 10}" y="210" class="d-t">${esc(cut(w.name, wide ? 18 : 16))}</text>
      ${wide ? `<text x="${s.x + 10}" y="221" class="d-s" id="sw${i}-a"></text>${portGrid(`sp${i}`, s.x + 114, 211, n, s.w - 200)}
        <text x="${s.x + s.w - 10}" y="211" text-anchor="end" class="d-v" id="sw${i}-b"></text><text x="${s.x + s.w - 10}" y="224" text-anchor="end" class="d-s" id="sw${i}-c"></text>`
      : `<text x="${s.x + 10}" y="221" class="d-s" id="sw${i}-b"></text><text x="${s.x + 10}" y="232" class="d-s" id="sw${i}-c"></text>${s.w < 100 ? "" : portGrid(`sp${i}`, s.x + s.w - 50, 217, n, 43)}`}</g>`;
  }).join("")}
  ${L.sw.map((s, i) => s.aps.map((a, j) => apSvg(`ap${i}_${j}`, a.x, a.y, c.switches[i].aps[j].name, hasRate(c.switches[i].aps[j]))).join("")).join("")}
  </svg>`;
}

const CSS = `
ha-card{overflow:hidden;padding:14px 14px 12px;color:var(--primary-text-color);--bg:var(--ha-card-background,var(--card-background-color,#1c1c1e))}
.head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 2px 10px}
.title{font-size:1.2rem;font-weight:600;letter-spacing:.1px}
.mode{display:flex;align-items:center;gap:7px;font-size:.85rem;font-weight:600;padding:5px 12px;border-radius:999px;background:var(--mbg);color:var(--mfg);white-space:nowrap;transition:background .6s,color .6s}
.dot{width:8px;height:8px;border-radius:50%;background:currentColor;animation:pulse 1.6s ease-in-out infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 currentColor}70%{box-shadow:0 0 0 6px transparent}100%{box-shadow:0 0 0 0 transparent}}
.chips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:4px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin-top:8px}
.chip{cursor:pointer;background:var(--secondary-background-color,rgba(127,127,127,.12));border-radius:14px;padding:8px 6px 7px;text-align:center;min-width:0;transition:transform .15s}
.chip:hover{transform:translateY(-1px)}
.chip .v{display:flex;align-items:center;justify-content:center;gap:4px;font-size:.95rem;font-weight:650;white-space:nowrap}
.chip .u{font-size:.68rem;font-weight:600;margin-left:-1px;color:var(--secondary-text-color)}
.chip .k{font-size:.72rem;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
.chip svg{width:15px;height:15px;flex:none;fill:none;stroke:var(--ic);stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round}
#sc>svg{width:100%;height:auto;display:block}
[data-e]{cursor:pointer}
text{font-family:var(--primary-font-family,Roboto,sans-serif)}
.ps{fill:none;stroke:rgba(0,0,0,.3);stroke-width:6;stroke-linecap:round;stroke-linejoin:round}
.pt{fill:none;stroke:#0ea5e9;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;transition:stroke .8s,opacity .6s}
.pg{fill:none;stroke:rgba(255,255,255,.32);stroke-width:.8;stroke-linecap:round;stroke-linejoin:round;transform:translateY(-1px)}
.pf{fill:none;stroke:rgba(255,255,255,.92);stroke-width:1.8;stroke-linecap:round;stroke-dasharray:1.2 12.3;opacity:0;transition:opacity .6s}
.pipe.on .pf{opacity:1;animation:fl var(--fd,3s) linear infinite}
.pipe.off .pt{stroke:#6b7280;opacity:.45}.pipe.off .pg{opacity:.3}
@keyframes fl{to{stroke-dashoffset:-27}}
.cap{font-size:7px;font-weight:700;letter-spacing:1.4px;fill:var(--secondary-text-color);opacity:.85}
.big{font-size:11.5px;font-weight:700;fill:var(--primary-text-color)}.big.warn{fill:#ef4444}
.sub{font-size:7px;fill:var(--secondary-text-color)}
.wl text{font-size:7.6px;font-weight:600;fill:var(--secondary-text-color)}.wl circle{fill:#6b7280}
.wl .wl-n{font-weight:700;fill:#0ea5e9}
.wl.on text{fill:var(--primary-text-color)}.wl.on circle{fill:#22c55e}
.src-bg{fill:var(--secondary-background-color,rgba(127,127,127,.15));stroke:rgba(148,163,184,.5);stroke-width:1;transition:stroke .5s}
.ico{stroke:var(--primary-text-color);fill:none;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round}
.ico .fill{fill:var(--primary-text-color);stroke:none}
.wan{--w:#22c55e}.wan.bak{--w:#fb923c}
.wan.act .src-bg{stroke:var(--w);stroke-width:1.6}.wan.act .ico{stroke:var(--w)}.wan.act .ico .fill{fill:var(--w)}
.cross{stroke:#ef4444;stroke-width:2.6;stroke-linecap:round;display:none}.wan.down .cross{display:inline}.wan.down .ico{opacity:.4}
.src-lbl{font-size:6.8px;font-weight:600;fill:var(--secondary-text-color);letter-spacing:.3px}
.src-val{font-size:8px;font-weight:700;fill:var(--primary-text-color)}
.e-line{fill:none;stroke:rgba(148,163,184,.4);stroke-width:1.5;stroke-linejoin:round}
.e-flow{fill:none;stroke:var(--w);stroke-width:2.2;stroke-dasharray:2 7;stroke-linecap:round;opacity:0;transition:opacity .5s}
.wan.act .e-flow{opacity:1;animation:ef var(--ed,2s) linear infinite}
@keyframes ef{to{stroke-dashoffset:-18}}
.devb{stroke:#a8a29e}.d-T{font-size:10.5px;font-weight:700;fill:#292524}.d-t{font-size:9.5px;font-weight:700;fill:#292524}
.d-s{font-size:7.2px;fill:#57534e}.d-v{font-size:7.8px;font-weight:700;fill:#292524}.d-s.warn{fill:#c2410c;font-weight:700}
.sw.dead{opacity:.5}
.port{fill:#475569;transition:fill .5s}.port.u{fill:#0ea5e9}.port.u.hot{fill:#67e8f9;stroke:#0891b2;stroke-width:.6}
.lines{margin-top:8px;padding:8px 10px;border-radius:14px;background:var(--secondary-background-color,rgba(127,127,127,.12));font-size:.7rem}
.l-h{display:flex;justify-content:space-between;font-size:.66rem;font-weight:600;color:var(--secondary-text-color);margin-bottom:3px}
.l-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));column-gap:14px}
.line{display:grid;grid-template-columns:minmax(0,1fr) 3.1em 3.1em;gap:3px;padding:2.5px 0;white-space:nowrap}
.line .l-n{overflow:hidden;text-overflow:ellipsis;font-weight:600}
.line .l-v{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}.l-d::before{content:"↓\\2009";color:#38bdf8}.l-u::before{content:"↑\\2009";color:#a78bfa}
.line.idle{opacity:.55}
.trk{fill:rgba(127,127,127,.25)}.trk2{fill:rgba(87,83,78,.22)}.bar{transition:width .8s,fill .8s}
.scr{font-size:9px;font-weight:700;fill:#fff}.gau{fill:none;stroke:rgba(255,255,255,.14);stroke-width:2.4}
.gav{fill:none;stroke:var(--led,#38bdf8);stroke-width:2.4;stroke-linecap:round;stroke-dasharray:28 82;transform-box:fill-box;transform-origin:center;animation:spin 6s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.fwd{fill:#16a34a}.new .fwd{fill:#f59e0b}
.apb{stroke:#a8a29e;stroke-width:.8}.ring{fill:none;stroke:#a8a29e;stroke-width:2.2;transition:stroke .5s}
.ap-n{font-size:12px;font-weight:700;fill:#78716c}
.ap.on .ring{stroke:#0ea5e9}.ap.on .ap-n{fill:#292524}.ap.dead .ring{stroke:#ef4444}.ap.dead .ap-n{fill:#dc2626}
.ap-t{font-size:8.6px;font-weight:700;fill:var(--primary-text-color);paint-order:stroke;stroke:var(--bg);stroke-width:3px;stroke-linejoin:round}
.r-t{font-size:7.2px;font-weight:700;fill:var(--primary-text-color);paint-order:stroke;stroke:var(--bg);stroke-width:2.5px}.r-d{fill:#38bdf8}.r-u{fill:#a78bfa}.r-e{font-size:6px;font-weight:600;fill:var(--secondary-text-color)}
.q rect{fill:#f59e0b}.q text{font-size:7px;font-weight:700;fill:#1c1917}
.b-t{font-size:6.8px;font-weight:600;fill:var(--secondary-text-color)}
.wave{fill:none;stroke:#0ea5e9;stroke-width:1.2;transform-box:fill-box;transform-origin:center;opacity:0}
.ap.on .wave{animation:wv 3.6s ease-out infinite}.ap.on .w2{animation-delay:1.8s}
@keyframes wv{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.45);opacity:0}}
@media (prefers-reduced-motion:reduce){.dot,.pf,.e-flow,.gav,.wave{animation:none!important}}
`;

const expand = (kind, o) => {
  const out = { ...o };
  const fill = (p, names) => { if (p) for (const [k, suffix] of Object.entries(names)) out[k] ??= `sensor.${p}_${suffix}`; };
  fill(o.prefix, BY_PREFIX[kind]);
  if (kind === "ap") fill(o.port, BY_PREFIX.port);
  return out;
};
const list = (v, name) => { if (v != null && !Array.isArray(v)) throw new Error(`${name} muss eine Liste sein / must be a list`); return v ?? []; };

class UnifiFlowCard extends HTMLElement {
  /* Neue Karte: gleich mit den gefundenen UniFi-Geräten füllen */
  static async getStubConfig(hass) {
    try { return (await detect(hass)).config; } catch { return { entities: {}, gateway: { name: "Gateway" }, wans: [{ name: "WAN" }], switches: [] }; }
  }
  static async getConfigElement() { await loadForm(); return document.createElement(`${TAG}-editor`); }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  getCardSize() { return 9; }

  setConfig(c) {
    const wans = list(c.wans, "wans");
    if (wans.length > 2) throw new Error("wans: höchstens zwei / two at most");
    this._c = {
      ...c, wans, entities: c.entities ?? {}, wlans: list(c.wlans, "wlans"), tiles: list(c.tiles, "tiles"),
      gateway: expand("gateway", c.gateway ?? {}),
      switches: list(c.switches, "switches").map((s) => ({ ...expand("switch", s), aps: list(s.aps, "aps").map((a) => expand("ap", a)), port_list: list(s.port_list, "port_list").map((x) => expand("line", x)) })),
    };
    this._unit = c.rate_unit === "Mbit/s" ? "Mbit/s" : "MB/s";
    this._hold = (c.hold ?? 180) * 1000;
    this._last = {};
    this._up = {};
    this._b = false;
    if (this._h) this._r();
  }

  set hass(h) {
    const old = this._h;
    this._h = h;
    if (!this._c) return;
    /* Nur zeichnen, wenn sich eine eigene Entität geändert hat – spätestens alle 30 s, damit gehaltene Werte ablaufen */
    if (this._b && old && Date.now() - this._t < 30000 && old.language === h.language && this._ids.every((id) => old.states[id] === h.states[id])) return;
    this._r();
  }

  /* Zustand lesen. Kurze Aussetzer der Integration überbrückt der letzte bekannte Wert (hold, Standard 180 s). */
  _s(id) {
    const s = id ? this._h.states[id] : undefined;
    if (!s) return undefined;
    if (!GONE.includes(String(s.state).toLowerCase())) return (this._last[id] = s);
    return Date.now() - Date.parse(s.last_changed) < this._hold ? this._last[id] : undefined;
  }
  _n(id) { const v = parseFloat(this._s(id)?.state); return isNaN(v) ? null : v; }
  /* true / false / null = unbekannt */
  _on(id) { const s = this._s(id); return s ? ONLINE.includes(String(s.state).toLowerCase()) : null; }
  _num(v, d) { return v.toLocaleString(this._lang, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false }); }
  _rate(id) {
    const v = this._n(id);
    return v == null ? null : v * (RATE[this._s(id).attributes.unit_of_measurement] ?? 1);
  }
  /* Mbit/s in der gewählten Anzeigeeinheit, ohne Einheit */
  _speed(v) {
    if (v == null) return "–";
    if (this._unit === "MB/s") v /= 8;
    return v < 0.005 ? "0" : this._num(v, v < 1 ? 2 : v < 100 ? 1 : 0);
  }
  /* Switches melden zwischendurch für beide Richtungen genau 0. Bis "hold" abläuft, gilt dann der letzte echte Wert. */
  _pair(d, u) {
    const v = [this._rate(d), this._rate(u)], key = `${d}|${u}`;
    if (v.some((n) => n > 0)) return (this._last[key] = v);
    if (v.every((n) => n == null)) return v;
    const since = Math.max(...[d, u].map((id) => Date.parse(this._h.states[id]?.last_changed) || 0));
    return Date.now() - since < this._hold ? this._last[key] ?? [null, null] : v;
  }
  /* Hängt etwas am Port? Ohne Verbindung meldet die Geschwindigkeit "unknown"; bei einem Ausfall gilt der letzte Stand. */
  _linked(x) {
    const s = this._h.states[x.link]?.state;
    if (!x.link) return true;
    if (s == null || s === "unavailable") return this._up[x.link] ?? false;
    return (this._up[x.link] = s !== "unknown" && !(parseFloat(s) === 0));
  }
  _temp(id) { const v = this._n(id); return v == null ? "" : `${Math.round(v)} ${this._s(id).attributes.unit_of_measurement ?? "°C"}`; }

  _build() {
    const c = this._c, e = c.entities, t = this._txt;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="head"><div class="title">${esc(c.title ?? t.title)}</div><div class="mode" id="mode"><span class="dot"></span><span id="mode-t"></span></div></div>
      <div class="chips">${CHIPS.map(([k, col, d]) => `<div class="chip" data-e="${k}" style="--ic:${col}"><div class="v"><svg viewBox="0 0 24 24"><path d="${d}"/></svg><span id="c-${k}">–</span><span class="u" id="c-${k}-u"></span></div><div class="k">${t[k]}</div></div>`).join("")}</div>
      <div id="sc">${schematic(c, t)}</div>
      ${c.show_ports === false ? "" : c.switches.map((s, i) => (!s.port_list.length ? "" : `<div class="lines" id="ln${i}"><div class="l-h"><span>${esc(t.wired(s.name ?? "Switch"))}</span><span>${this._unit}</span></div><div class="l-g">${s.port_list.map((x, j) => `<div class="line" id="ln${i}_${j}" data-e="ln${i}_${j}"><span class="l-n" id="ln${i}_${j}-n"></span><span class="l-v l-d" id="ln${i}_${j}-dl"></span><span class="l-v l-u" id="ln${i}_${j}-ul"></span></div>`).join("")}</div></div>`)).join("")}
      ${c.tiles.length ? `<div class="tiles">${c.tiles.map((x, i) => `<div class="chip" data-e="tile${i}"><div class="v" id="tile${i}">–</div><div class="k">${esc(x.name ?? x.entity)}</div></div>`).join("")}</div>` : ""}
    </ha-card>`;

    const more = { ...e, gw: c.gateway.entity ?? c.gateway.temp ?? c.gateway.cpu };
    c.wans.forEach((w, i) => (more[`wan${i}`] = w.link ?? w.info));
    c.wlans.forEach((w, i) => (more[`wl${i}`] = w.entity));
    c.tiles.forEach((x, i) => (more[`tile${i}`] = x.entity ?? x.entities?.[0]));
    c.switches.forEach((s, i) => {
      more[`sw${i}`] = s.state ?? s.active_ports;
      s.port_list.forEach((x, j) => (more[`ln${i}_${j}`] = x.download ?? x.upload ?? x.link));
      s.aps.forEach((a, j) => {
        const id = `ap${i}_${j}`;
        more[id] = a.clients ?? a.state;
        more[`${id}-r`] = a.download ?? a.upload;
        more[`${id}-q`] = a.satisfaction;
      });
    });
    /* Nur Anzeige: Antippen öffnet die Details, geschaltet wird nichts */
    this.shadowRoot.querySelectorAll("[data-e]").forEach((el) => el.addEventListener("click", (ev) => { ev.stopPropagation(); this._more(more[el.dataset.e]); }));

    const ids = new Set();
    (function walk(o) { for (const v of Object.values(o)) if (typeof v === "string") { if (/^[a-z_]+\.[a-z0-9_]+$/.test(v)) ids.add(v); } else if (v && typeof v === "object") walk(v); })(c);
    this._ids = [...ids];
    this._b = true;
  }
  _more(id) {
    if (!id) return;
    this.dispatchEvent(Object.assign(new Event("hass-more-info", { bubbles: true, composed: true }), { detail: { entityId: id } }));
  }

  _r() {
    this._t = Date.now();
    const lang = String(this._c.language ?? this._h.language ?? "de").slice(0, 2) === "de" ? "de" : "en";
    if (lang !== this._lang) { this._lang = lang; this._txt = TEXT[lang]; this._b = false; }
    if (!this._b) this._build();
    const c = this._c, e = c.entities, t = this._txt;
    const $ = (i) => this.shadowRoot.getElementById(i);
    const txt = (i, v) => { const el = $(i); if (el && el.textContent !== v) el.textContent = v; };
    const cls = (i, o) => { const el = $(i); if (el) for (const [k, v] of Object.entries(o)) el.classList.toggle(k, !!v); };
    const show = (i, v) => { const el = $(i); if (el) el.style.display = v ? "" : "none"; };

    /* Welche Leitung ist aktiv? 1. eigener Sensor, 2. Failover-Sensor, 3. Haupt-WAN getrennt und Backup verbunden, sonst Haupt-WAN */
    const link = c.wans.map((w) => this._on(w.link));
    const main = Math.max(0, c.wans.findIndex((w) => !w.backup)), bak = c.wans.findIndex((w) => w.backup);
    const flag = c.wans.findIndex((w) => this._on(w.active) === true);
    let act = main;
    if (flag >= 0) act = flag;
    else if (bak >= 0 && (this._on(e.failover) === true || (link[main] === false && link[bak] === true))) act = bak;
    const net = this._on(e.internet) ?? link[act] ?? null;
    const onBackup = bak >= 0 && act === bak;
    const mode = net == null ? ["nodata", "127,127,127", "var(--secondary-text-color)"] : !net ? ["offline", "239,68,68", "#ef4444"] : onBackup ? ["backup", "249,115,22", "#fb923c"] : ["online", "34,197,94", "#22c55e"];
    const short = c.wans[bak]?.short;
    txt("mode-t", mode[0] === "backup" && short ? t.backupOf(short) : t[mode[0]]);
    $("mode").style.setProperty("--mbg", `rgba(${mode[1]},.18)`);
    $("mode").style.setProperty("--mfg", mode[2]);
    $("sc").style.setProperty("--led", mode[0] === "online" ? "#38bdf8" : mode[2]);

    const down = this._rate(e.download), up = this._rate(e.upload);
    const unit = this._unit;
    txt("c-download", this._speed(down)); txt("c-download-u", unit);
    txt("c-upload", this._speed(up)); txt("c-upload-u", unit);
    const lat = this._n(e.latency), cl = this._n(e.clients);
    txt("c-latency", lat == null ? "–" : `${Math.round(lat)} ms`);
    txt("c-clients", cl == null ? "–" : `${cl}`);
    $("sc").style.setProperty("--ed", `${pace((down ?? 0) + (up ?? 0)).toFixed(1)}s`);

    c.wans.forEach((w, i) => {
      const a = i === act && net === true, bad = link[i] === false || (i === act && net === false);
      cls(`wan${i}`, { act: a, down: bad });
      const av = this._n(w.availability), info = this._s(w.info)?.state;
      const status = bad ? t.down : a ? (w.backup ? t.active : av != null ? `${this._num(av, 1)} %` : t.active) : link[i] == null ? "" : t.ready;
      /* Latenz nur an der Reserveleitung: die der aktiven steht schon oben */
      const ms = bad || a ? null : this._n(w.latency);
      txt(`wan${i}-v`, [bad ? "" : cut(String(info ?? "").replace(/ (Deutschland|GmbH|AG).*$/, ""), 12), status, ms != null && `${Math.round(ms)} ms`].filter(Boolean).join(" · ") || "–");
    });
    const th = this._n(e.threats);
    txt("thr", th == null ? "–" : t.threats(th));
    cls("thr", { warn: th > 0 });
    c.wlans.slice(0, 4).forEach((w, i) => {
      const on = this._on(w.entity), n = on ? this._n(w.clients) : null;
      cls(`wl${i}`, { on });
      txt(`wl${i}-n`, n == null ? "" : `${n}`);
    });

    const g = c.gateway;
    show("gw-t", g.temp); txt("gw-temp", this._temp(g.temp) || "–");
    ["cpu", "ram"].forEach((k) => {
      const v = this._n(g[k]);
      show(`gw-${k}`, g[k]);
      txt(`gw-${k}-v`, v == null ? "–" : `${Math.round(v)} %`);
      $(`gw-${k}-b`).setAttribute("width", (52 * Math.max(0, Math.min(100, v ?? 0))) / 100);
    });
    const fw = this._s(g.firmware)?.state;
    show("gw-fw", fw); cls("gw-fw", { new: fw === "on" }); txt("gw-fw-v", fw === "on" ? t.fwNew : t.fwOk);

    const warn = c.temp_warn ?? 70;
    const gwPorts = new Set(list(g.used_ports, "used_ports"));
    c.switches.forEach((s, i) => {
      const alive = this._on(s.state), ports = this._n(s.active_ports), poe = this._n(s.poe), temp = this._n(s.temp);
      cls(`sw${i}`, { dead: alive === false });
      const pt = ports == null ? "" : `${ports}/${s.ports ?? "?"}`, w = poe == null ? "" : `${this._num(poe, 1)} W`;
      if ($(`sw${i}-a`)) {
        txt(`sw${i}-a`, [s.model, pt && `${pt} ${t.ports}`].filter(Boolean).join(" · "));
        txt(`sw${i}-b`, w && `PoE ${w}`);
      } else txt(`sw${i}-b`, [w, pt].filter(Boolean).join(" · "));
      txt(`sw${i}-c`, this._temp(s.temp));
      cls(`sw${i}-c`, { warn: temp != null && temp >= warn });
      const upl = this._s(s.uplink)?.attributes.port;
      if (upl != null) gwPorts.add(+upl);
      /* Ohne eigene Entität (nur Gruppe) gilt der Switch als verbunden */
      const on = alive !== false && (alive === true || ports != null || !(s.state || s.active_ports));
      cls(`up${i}`, { on, off: !on });

      const used = new Set(list(s.used_ports, "used_ports")), rate = {};
      let shown = 0;
      s.port_list.forEach((x, j) => {
        const id = `ln${i}_${j}`, there = this._linked(x), [dl, ul] = there ? this._pair(x.download, x.upload) : [null, null];
        show(id, there);
        if (!there) return;
        shown++;
        if (x.port != null) { used.add(+x.port); rate[x.port] = (dl ?? 0) + (ul ?? 0); }
        const name = x.name ?? this._s(x.link)?.attributes.connected_device ?? `Port ${x.port ?? j + 1}`;
        txt(`${id}-n`, name);
        $(`${id}-n`)?.setAttribute("title", name);
        txt(`${id}-dl`, this._speed(dl));
        txt(`${id}-ul`, this._speed(ul));
        cls(id, { idle: !((dl ?? 0) + (ul ?? 0) >= 0.04) });
      });
      show(`ln${i}`, shown);
      s.aps.forEach((a, j) => {
        const id = `ap${i}_${j}`, st = this._on(a.state), n = this._n(a.clients);
        const dead = st === false, ok = !dead && (st === true || n != null);
        cls(id, { on: ok && n > 0, dead });
        txt(`${id}-n`, dead ? "!" : n == null ? "–" : `${n}`);
        cls(`c${i}_${j}`, { on: ok && on, off: !(ok && on) });
        if (hasRate(a)) {
          const [dl, ul] = dead ? [null, null] : this._pair(a.download, a.upload);
          txt(`${id}-dl`, this._speed(dl));
          txt(`${id}-ul`, this._speed(ul));
          txt(`${id}-u`, unit);
          /* In halben Sekunden, damit die Animation nicht bei jeder kleinen Änderung springt */
          $(`c${i}_${j}`).style.setProperty("--fd", `${Math.max(0.5, Math.round(pace((dl ?? 0) + (ul ?? 0)) * 2) / 2)}s`);
        }
        const q = dead ? null : this._n(a.satisfaction), bad = q != null && n > 0 && q < (c.satisfaction_warn ?? 80);
        show(`${id}-q`, bad);
        if (bad) txt(`${id}-q-v`, `${Math.round(q)} %`);
        const p = this._s(a.uplink)?.attributes.port;
        if (p != null && ok) {
          used.add(+p);
          if (hasRate(a)) rate[p] = this._pair(a.download, a.upload).reduce((x, y) => x + (y ?? 0), 0);
        }
        [["b24", a.band24], ["b5", a.band5]].forEach(([k, ent]) => {
          const v = dead ? null : this._n(ent), b = $(`${id}-${k}-b`);
          /* Funkmodul ohne Kanal = abgeschaltet */
          const off = v === 0 && this._s(ent).attributes.channel == null;
          show(`${id}-${k}`, ent);
          b.setAttribute("width", v == null || off ? 0 : Math.max(1.5, 0.3 * Math.min(100, v)));
          b.setAttribute("fill", load(v ?? 0));
          txt(`${id}-${k}-v`, v == null ? "–" : off ? t.radioOff : `${Math.round(v)} %`);
        });
      });
      for (let p = 1; p <= (s.ports ?? 0); p++) cls(`sp${i}-${p}`, { u: used.has(p), hot: rate[p] >= 8 }); /* hell ab 1 MB/s */
    });
    for (let p = 1; p <= (g.ports ?? 0); p++) cls(`gwp-${p}`, { u: gwPorts.has(p) });

    c.tiles.forEach((x, i) => txt(`tile${i}`, this._tile(x)));
  }

  _tile(x) {
    const ids = x.entities ?? [x.entity];
    /* Datenraten in die Anzeigeeinheit umrechnen, außer die Kachel hat eine eigene Einheit */
    const speed = x.unit == null && ids.every((id) => !this._s(id) || RATE[this._s(id).attributes.unit_of_measurement]);
    const v = ids.map((id) => (speed ? this._rate(id) : this._n(id))).map((n) => (speed && n != null && this._unit === "MB/s" ? n / 8 : n));
    if (v.every((n) => n == null)) return this._s(ids[0])?.state ?? "–";
    const u = speed ? this._unit : x.unit ?? this._s(ids[v.findIndex((n) => n != null)]).attributes.unit_of_measurement ?? "";
    if (!x.sum) return v.map((n) => (n == null ? "–" : this._size(n, u, x))).join(" / ") + (this._u ? ` ${this._u}` : "");
    /* Eine Summe mit fehlendem Summanden wäre falsch */
    return v.some((n) => n == null) ? "–" : `${this._size(v.reduce((a, b) => a + b, 0), u, x)}${this._u ? ` ${this._u}` : ""}`;
  }
  /* Große Datenmengen in TB, wenn keine eigene Einheit gesetzt ist */
  _size(n, u, x) {
    const tb = x.unit == null && u === "GB" && n >= 1000 && !x.entities;
    this._u = tb ? "TB" : u;
    return this._num(tb ? n / 1000 : n, x.decimals ?? (tb ? 2 : 1));
  }
}

/* ---------- Automatische Erkennung ----------
 * Liest die Entitätsliste von Home Assistant und verbindet die Integrationen über die MAC-Adresse.
 * np = UniFi Network+ (unifi_network_plus), u = UniFi (unifi), gw = UniFi Gateway (unifi_gateway_rest) */
const PLATFORM = { unifi_network_plus: "np", unifi: "u", unifi_gateway_rest: "gw" };
const MAC = /(?:[0-9a-f]{2}:){5}[0-9a-f]{2}/i;
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== "" && !(Array.isArray(v) && !v.length)));

async function registry(hass) {
  const [ents, devs] = await Promise.all(["entity", "device"].map((k) => hass.callWS({ type: `config/${k}_registry/list` })));
  const devices = new Map(devs.map((d) => [d.id, d])), macs = new Map(), site = {}, off = {};
  for (const e of ents) {
    const p = PLATFORM[e.platform];
    if (!p) continue;
    const uid = String(e.unique_id), m = uid.match(MAC)?.[0] ?? (p === "gw" ? uid.match(/^[0-9a-f]{12}(?=_)/i)?.[0] : null);
    const rest = m ? uid.split(m).map((x) => x.replace(/^[_-]|[_-]$/g, "")) : null;
    const key = `${p}:${!m ? (p === "np" ? uid.slice(uid.indexOf("_") + 1) : uid) : p === "u" ? rest[0] : rest[1]}`;
    if (!m) { if (!e.disabled_by) site[key] = e; continue; }
    const mac = m.replace(/:/g, "").toLowerCase();
    if (!macs.has(mac)) macs.set(mac, { mac, ids: {}, off: {}, devices: new Set() });
    const d = macs.get(mac);
    (e.disabled_by ? d.off : d.ids)[key] = e.entity_id;
    const pn = !e.disabled_by && key.match(/^np:port(\d+)_download$/)?.[1];
    if (pn) (d.portNames ??= {})[pn] = String(e.name || e.original_name || "").replace(/ Download$/i, "");
    /* Nicht mitnehmen: die Leitungen bei "gw" (eigene Geräte mit der MAC des Gateways) und Ports bei "u" (hängen am angeschlossenen Gerät) */
    if (e.device_id && !/^gw:(wan|sfp)/.test(key) && !(p === "u" && /^\d+$/.test(rest[1]))) d.devices.add(e.device_id);
  }
  for (const d of macs.values()) {
    const list = [...d.devices].map((id) => devices.get(id)).filter(Boolean);
    d.names = list.flatMap((x) => [x.name_by_user, x.name]).filter(Boolean);
    d.name = list.find((x) => x.name_by_user)?.name_by_user ?? d.names[0];
    d.model = list.find((x) => x.model)?.model;
    d.get = (...keys) => keys.map((k) => d.ids[k]).find(Boolean);
    d.has = (re) => Object.keys({ ...d.ids, ...d.off }).some((k) => re.test(k));
    d.ports = Math.max(0, ...Object.keys({ ...d.ids, ...d.off }).map((k) => +(k.match(/^np:port(\d+)_/)?.[1] ?? 0)));
  }
  return { macs: [...macs.values()], site: (...keys) => keys.map((k) => site[k]?.entity_id).find(Boolean), sites: site };
}

const uplinkOf = (hass, d) => { const s = hass.states[d.get("np:uplink")]; return { name: s?.state, port: s?.attributes.port }; };
const asGateway = (d) => clean({ name: d.name, cpu: d.get("np:cpu_percent", "gw:cpu", "u:cpu_utilization"), ram: d.get("np:memory_percent", "gw:memory", "u:memory_utilization"), temp: d.get("u:temperature-cpu", "gw:temp_cpu", "u:device_temperature"), firmware: d.get("np:firmware", "u:device_update"), ports: d.ports || null });
const asSwitch = (d) => clean({ name: d.name, model: d.model, state: d.get("u:device_state"), active_ports: d.get("np:active_ports"), poe: d.get("np:poe_power_watts"), temp: d.get("u:device_temperature"), uplink: d.get("np:uplink"), ports: d.ports || null });
function asAp(hass, reg, d) {
  const up = uplinkOf(hass, d), sw = reg.macs.find((x) => x !== d && x.names.includes(up.name)), port = `np:port${up.port}`;
  const band = {}, radios = Object.keys(d.ids).filter((k) => /^np:.*_channel_utilization$/.test(k)).sort();
  /* Band am Kanal erkennen; ein abgeschaltetes Funkmodul bekommt den Platz, der übrig bleibt */
  const rest = radios.filter((k) => { const ch = hass.states[d.ids[k]]?.attributes.channel; if (ch == null) return true; band[ch <= 14 ? "band24" : "band5"] ??= d.ids[k]; return false; });
  for (const k of rest) { const free = ["band24", "band5"].find((b) => !band[b]); if (free) band[free] = d.ids[k]; }
  return clean({
    name: d.name, state: d.get("u:device_state"), clients: d.get("np:client_count", "u:device_clients"), uplink: d.get("np:uplink"), band24: band.band24, band5: band.band5, satisfaction: d.get("np:satisfaction_percent"),
    /* Aus Sicht der Clients vertauscht, siehe BY_PREFIX.port */
    download: sw?.ids[`${port}_upload`], upload: sw?.ids[`${port}_download`],
  });
}

/* Ports ohne Access Point, deren Sensoren aktiviert sind. Verbindungen zu Gateway und anderen Switches bleiben weg. */
function asPorts(hass, d, taken, backbone) {
  const used_ports = [];
  const port_list = Object.keys(d.ids).map((k) => +(k.match(/^np:port(\d+)_download$/)?.[1] ?? 0)).filter((n) => n && !taken.has(n)).sort((a, b) => a - b).map((n) => {
    const link = d.ids[`np:port${n}_link_speed`], name = d.portNames?.[n];
    if (backbone.includes(hass.states[link]?.attributes.connected_device)) { used_ports.push(n); return null; }
    return clean({ port: n, name: /^(Port|SFP\+?) ?\d+$/i.test(name) ? null : name, download: d.ids[`np:port${n}_upload`], upload: d.ids[`np:port${n}_download`], link });
  }).filter(Boolean);
  return clean({ used_ports, port_list });
}

async function detect(hass) {
  const reg = await registry(hass), de = String(hass.language ?? "de").startsWith("de");
  const isAp = (d) => d.has(/^np:.*_channel_utilization$/), isSw = (d) => d.has(/^np:active_ports$/);
  const aps = reg.macs.filter(isAp), sws = reg.macs.filter((d) => isSw(d) && !isAp(d));
  const gw = reg.macs.find((d) => !isAp(d) && !isSw(d) && (d.has(/^gw:internet$/) || (d.has(/^np:cpu_percent$/) && !d.has(/^np:uplink$/))));
  if (!gw && !aps.length && !sws.length) throw new Error("unifi");
  const g = (...k) => gw?.get(...k), S = reg.site;
  let hidden = 0;
  const seen = new Set();
  const groups = sws.map((d) => {
    const mine = aps.map((a) => ({ a, up: uplinkOf(hass, a) })).filter((x) => !seen.has(x.a) && d.names.includes(x.up.name)).sort((x, y) => (x.up.port ?? 0) - (y.up.port ?? 0));
    mine.forEach((x) => { seen.add(x.a); if (["upload", "download"].some((k) => d.off[`np:port${x.up.port}_${k}`])) hidden++; });
    const taken = new Set(mine.map((x) => +x.up.port)), backbone = [gw, ...sws].flatMap((x) => x?.names ?? []);
    return { ...asSwitch(d), aps: mine.map((x) => asAp(hass, reg, x.a)), ...asPorts(hass, d, taken, backbone) };
  }).sort((a, b) => b.aps.length - a.aps.length);
  /* Ohne Access Points nur, solange Platz ist */
  const switches = groups.filter((s, i) => s.aps.length || i < 4);
  const loose = aps.filter((a) => !seen.has(a));
  if (loose.length) switches.push({ name: de ? "Direkt" : "Direct", aps: loose.map((a) => asAp(hass, reg, a)) });

  const link1 = g("gw:wan_up") ?? S("np:wan1_link"), link2 = g("gw:wan2_up") ?? S("np:wan2_link");
  const wans = [clean({ name: "INTERNET · WAN", link: link1, active: g("gw:wan_active"), info: S("np:isp_name") ?? g("gw:isp"), availability: S("np:wan_availability") ?? g("gw:wan_availability") })];
  if (link2) wans.push(clean({ name: "WAN2", short: "WAN2", backup: true, link: link2, active: g("gw:wan2_active"), latency: g("gw:wan2_latency") }));
  const wlans = Object.keys(reg.sites).filter((k) => /^np:wlan_/.test(k)).map((k) => ({ id: k.slice(8), e: reg.sites[k] }));
  if (!wlans.length) wlans.push(...Object.keys(reg.sites).filter((k) => /^u:wlan-/.test(k)).map((k) => ({ id: k.slice(7), e: reg.sites[k] })));
  const wlanName = (e) => String(e.name ?? e.original_name ?? "").replace(/^(WLAN|WiFi|Wi-Fi) /i, "") || hass.states[e.entity_id]?.attributes.friendly_name || e.entity_id;
  const poe = switches.map((s) => s.poe).filter(Boolean), speed = [S("np:speedtest_download") ?? g("gw:speedtest_download"), S("np:speedtest_upload") ?? g("gw:speedtest_upload")].filter(Boolean);
  const usage = S("np:monthly_usage");
  return {
    hidden,
    config: clean({
      entities: clean({ download: S("np:wan_download") ?? g("gw:wan_throughput_rx"), upload: S("np:wan_upload") ?? g("gw:wan_throughput_tx"), latency: S("np:wan_latency") ?? g("gw:internet_latency", "gw:wan_latency"), clients: S("np:connected_clients") ?? g("gw:clients"), internet: g("gw:internet"), failover: g("gw:failover"), threats: g("gw:ips_threats") }),
      wans, wlans: wlans.slice(0, 4).map(({ id, e }) => clean({ entity: e.entity_id, name: wlanName(e), clients: S(`u:wlan_clients-${id}`) })),
      gateway: gw ? asGateway(gw) : { name: "Gateway" }, switches,
      tiles: [speed.length && { name: "Speedtest", entities: speed, decimals: 0 }, usage && { name: de ? "Volumen Monat" : "Monthly usage", entity: usage }, poe.length && { name: de ? "PoE gesamt" : "PoE total", entities: poe, sum: true }].filter(Boolean),
    }),
  };
}

/* ---------- Editor ---------- */
/* ha-form wird von Home Assistant erst mit dem ersten eigenen Karteneditor geladen */
async function loadForm() {
  if (customElements.get("ha-form")) return;
  const h = await window.loadCardHelpers?.();
  const el = await h?.createCardElement({ type: "entity", entity: "sun.sun" });
  await el?.constructor.getConfigElement?.();
}

const ED = {
  de: {
    auto: "Automatisch einrichten", autoHint: "Sucht UniFi-Geräte und füllt die Karte. Am besten mit der Integration UniFi Network+.", replace: "Die jetzigen Einstellungen der Karte werden ersetzt. Fortfahren?",
    ok: (s, a) => `Gefunden: ${s} Switches, ${a} Access Points.`, hidden: (n) => ` Bei ${n} Access Points sind die Durchsatz-Sensoren am Switch-Port deaktiviert. Aktiviere sie in UniFi Network+ und richte die Karte danach noch einmal ein.`, none: "Keine UniFi-Geräte gefunden. Du kannst alles von Hand eintragen.", fail: "Die Geräteliste ließ sich nicht lesen. Dafür brauchst du ein Administratorkonto.",
    general: "Allgemein", internet: "Internet", wans: "Internetleitungen", wlans: "WLANs", gateway_s: "Gateway", switches: "Switches und Access Points", aps: "Access Points", port_list: "Weitere Ports", show_ports: "Weitere Ports anzeigen", port: "Portnummer", linkSpeed: "Verbindungsgeschwindigkeit (blendet leere Ports aus)", tiles: "Kacheln", add: "Hinzufügen", up: "Nach oben", down_: "Nach unten", del: "Entfernen", fresh: "Neu",
    device: "Gerät", deviceHint: "Gerät wählen, um die Felder darunter automatisch zu füllen", title: "Titel", rate_unit: "Einheit für Datenraten", language: "Sprache", temp_warn: "Switch-Temperatur orange ab", satisfaction_warn: "WLAN-Warnung unter", hold: "Letzten Wert halten",
    download: "Download", upload: "Upload", latency: "Latenz", clients: "Clients", internet_e: "Internet verbunden", failover: "Failover aktiv", threats: "Angriffe letzte Stunde",
    name: "Name", link: "Verbindung", active: "Leitung aktiv", info: "Zusatztext (z. B. Anbieter)", availability: "Verfügbarkeit", backup: "Reserveleitung", short: "Kurzname im Status", entity: "Entität", entities: "Entitäten",
    cpu: "CPU", ram: "RAM", temp: "Temperatur", firmware: "Firmware-Update", ports: "Anzahl Ports", used_ports: "Weitere belegte Ports (z. B. 8, 9)", model: "Modell", state: "Zustand", active_ports: "Aktive Ports", poe: "PoE-Leistung", uplink: "Uplink",
    band24: "Kanalauslastung 2,4 GHz", band5: "Kanalauslastung 5 GHz", satisfaction: "Zufriedenheit", sum: "Werte addieren", unit: "Eigene Einheit", decimals: "Nachkommastellen", apDl: "Download (Switch-Port: Upload)", apUl: "Upload (Switch-Port: Download)",
  },
  en: {
    auto: "Set up automatically", autoHint: "Finds UniFi devices and fills in the card. Works best with the UniFi Network+ integration.", replace: "This replaces the current settings of the card. Continue?",
    ok: (s, a) => `Found ${s} switches and ${a} access points.`, hidden: (n) => ` The throughput sensors of the switch port are disabled for ${n} access points. Enable them in UniFi Network+ and run the setup again.`, none: "No UniFi devices found. You can fill in everything by hand.", fail: "The device list could not be read. This needs an administrator account.",
    general: "General", internet: "Internet", wans: "Internet uplinks", wlans: "Wi-Fi networks", gateway_s: "Gateway", switches: "Switches and access points", aps: "Access points", port_list: "Other ports", show_ports: "Show other ports", port: "Port number", linkSpeed: "Link speed (hides empty ports)", tiles: "Tiles", add: "Add", up: "Move up", down_: "Move down", del: "Remove", fresh: "New",
    device: "Device", deviceHint: "Pick a device to fill in the fields below", title: "Title", rate_unit: "Unit for data rates", language: "Language", temp_warn: "Switch temperature orange from", satisfaction_warn: "Wi-Fi warning below", hold: "Keep last value for",
    download: "Download", upload: "Upload", latency: "Latency", clients: "Clients", internet_e: "Internet connected", failover: "Failover active", threats: "Threats last hour",
    name: "Name", link: "Link", active: "Uplink active", info: "Extra text (e.g. provider)", availability: "Availability", backup: "Backup uplink", short: "Short name in status", entity: "Entity", entities: "Entities",
    cpu: "CPU", ram: "RAM", temp: "Temperature", firmware: "Firmware update", ports: "Number of ports", used_ports: "Other ports in use (e.g. 8, 9)", model: "Model", state: "State", active_ports: "Active ports", poe: "PoE power", uplink: "Uplink",
    band24: "Channel utilization 2.4 GHz", band5: "Channel utilization 5 GHz", satisfaction: "Satisfaction", sum: "Add up values", unit: "Own unit", decimals: "Decimals", apDl: "Download (switch port: upload)", apUl: "Upload (switch port: download)",
  },
};

const F = {
  text: (name, label) => ({ name, label, selector: { text: {} } }),
  bool: (name) => ({ name, selector: { boolean: {} } }),
  num: (name, min, max, unit) => ({ name, selector: { number: { min, max, mode: "box", ...(unit && { unit_of_measurement: unit }) } } }),
  ent: (name, domain = "sensor", label) => ({ name, label, selector: { entity: { filter: [].concat(domain).map((d) => ({ domain: d })) } } }),
  pick: (name, options) => ({ name, selector: { select: { mode: "dropdown", options } } }),
  device: { name: "device", selector: { device: { filter: Object.keys(PLATFORM).map((integration) => ({ integration })) } } },
  grid: (...schema) => ({ type: "grid", name: "", schema }),
};
const YES = ["binary_sensor", "sensor"];
const SCHEMA = {
  general: [F.text("title"), F.grid(F.pick("rate_unit", ["MB/s", "Mbit/s"]), F.pick("language", [{ value: "de", label: "Deutsch" }, { value: "en", label: "English" }]), F.num("temp_warn", 0, 120, "°C"), F.num("satisfaction_warn", 0, 100, "%"), F.num("hold", 0, 3600, "s"), F.bool("show_ports"))],
  internet: [F.grid(F.ent("download"), F.ent("upload"), F.ent("latency"), F.ent("clients"), F.ent("internet", YES, "internet_e"), F.ent("failover", YES), F.ent("threats"))],
  wans: [F.grid(F.text("name"), F.text("short"), F.ent("link", YES), F.ent("active", YES), F.ent("info"), F.ent("availability"), F.ent("latency"), F.bool("backup"))],
  wlans: [F.ent("entity", ["switch", ...YES]), F.grid(F.text("name"), F.ent("clients"))],
  gateway: [F.device, F.grid(F.text("name"), F.ent("cpu"), F.ent("ram"), F.ent("temp"), F.ent("firmware", "update"), F.num("ports", 0, 52), F.text("used_ports"))],
  switches: [F.device, F.grid(F.text("name"), F.text("model"), F.ent("state", YES), F.ent("active_ports"), F.ent("poe"), F.ent("temp"), F.ent("uplink"), F.num("ports", 0, 52), F.text("used_ports"))],
  aps: [F.device, F.grid(F.text("name"), F.ent("state", YES), F.ent("clients"), F.ent("satisfaction"), F.ent("download", "sensor", "apDl"), F.ent("upload", "sensor", "apUl"), F.ent("band24"), F.ent("band5"), F.ent("uplink"))],
  port_list: [F.grid(F.text("name"), F.num("port", 1, 52), F.ent("download", "sensor", "apDl"), F.ent("upload", "sensor", "apUl")), F.ent("link", "sensor", "linkSpeed")],
  tiles: [F.text("name"), { name: "entities", selector: { entity: { multiple: true } } }, F.grid(F.bool("sum"), F.text("unit"), F.num("decimals", 0, 4))],
};
const DEFAULTS = { rate_unit: "MB/s", temp_warn: 70, satisfaction_warn: 80, hold: 180, show_ports: true };
const KIND = { gateway: "gateway", switches: "switch", aps: "ap", port_list: "line" };

const ED_CSS = `
:host{display:block}
.auto{display:flex;flex-direction:column;gap:8px;margin-bottom:14px}
.hint{font-size:.85rem;color:var(--secondary-text-color)}
button{font:inherit;color:var(--primary-color);background:none;border:1px solid var(--divider-color,rgba(127,127,127,.3));border-radius:10px;padding:8px 14px;cursor:pointer}
button:hover{background:var(--secondary-background-color,rgba(127,127,127,.12))}
button.main{background:var(--primary-color);color:var(--text-primary-color,#fff);border-color:transparent;font-weight:600}
button.i{padding:2px 9px;border:none;font-size:1.05rem;color:var(--secondary-text-color)}button:disabled{opacity:.3;cursor:default}
details{border:1px solid var(--divider-color,rgba(127,127,127,.3));border-radius:12px;margin:8px 0}
summary{display:flex;align-items:center;gap:4px;padding:10px 12px;cursor:pointer;font-weight:600;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"›";width:14px;font-size:1.2rem;line-height:1;transition:transform .15s;color:var(--secondary-text-color)}details[open]>summary::before{transform:rotate(90deg)}
summary span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.body{padding:4px 12px 12px}.sub{margin:14px 0 4px;font-weight:600}
`;

class UnifiFlowCardEditor extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._open = new Set(); this._forms = []; }
  set hass(h) { this._h = h; this._forms.forEach((f) => (f.el.hass = h)); if (this._cfg && !this._ready) this._draw(); }
  setConfig(c) {
    /* Eigene Änderung kommt zurück: nur Daten auffrischen, damit der Cursor im Feld bleibt */
    const same = JSON.stringify(c) === this._sent;
    this._cfg = c;
    if (this._h && !same) this._draw();
  }
  get _t() { return ED[String(this._h?.language ?? "de").startsWith("de") ? "de" : "en"]; }
  _emit(c, redraw) {
    this._cfg = c;
    this._sent = JSON.stringify(c);
    this.dispatchEvent(Object.assign(new Event("config-changed", { bubbles: true, composed: true }), { detail: { config: c } }));
    if (redraw) this._draw(); else this._forms.forEach((f) => (f.el.data = f.data()));
  }
  _get(path) { return path.reduce((o, k) => o?.[k], this._cfg); }
  /* Kopie der Einstellungen mit neuem Wert an der Stelle "path" */
  _set(path, value, redraw) {
    const put = (o, [k, ...rest]) => { const n = Array.isArray(o) ? [...o] : { ...o }; n[k] = rest.length ? put(n[k] ?? {}, rest) : value; return n; };
    this._emit(path.length ? put(this._cfg, path) : value, redraw);
  }
  /* prefix/port in einzelne Entitäten auflösen, damit der Editor sie zeigen und ändern kann */
  _plain(kind, o) {
    if (!o || !(o.prefix || o.port) || !KIND[kind]) return o ?? {};
    const { prefix, port, ...rest } = expand(KIND[kind], o);
    if (kind === "port_list" && port != null) rest.port = port;
    return Object.fromEntries(Object.entries(rest).filter(([k, v]) => k in o || this._h.states[v]));
  }

  _form(kind, path, label) {
    const el = document.createElement("ha-form"), t = this._t;
    const data = () => {
      const d = { ...(kind === "general" ? DEFAULTS : {}), ...this._plain(kind, this._get(path)) };
      if (Array.isArray(d.used_ports)) d.used_ports = d.used_ports.join(", ");
      if (kind === "tiles" && d.entity) { d.entities = [d.entity]; delete d.entity; }
      return d;
    };
    Object.assign(el, { hass: this._h, schema: SCHEMA[kind], data: data(), computeLabel: (s) => t[s.label ?? s.name] ?? s.name, computeHelper: (s) => (s.name === "device" ? t.deviceHint : undefined) });
    el.addEventListener("value-changed", async (ev) => {
      ev.stopPropagation();
      let { device, ...v } = ev.detail.value;
      if (device) v = { ...v, ...(await this._fromDevice(kind, device)) };
      if (v.used_ports != null) v.used_ports = Array.isArray(v.used_ports) ? v.used_ports : (String(v.used_ports).match(/\d+/g) ?? []).map(Number);
      if (kind === "tiles" && v.entities?.length === 1) { v.entity = v.entities[0]; delete v.entities; }
      if (kind === "general") for (const [k, x] of Object.entries(DEFAULTS)) if (v[k] === x && !(k in this._cfg)) delete v[k];
      const aps = v.aps, noUnit = kind === "tiles" && this._get(path)?.unit === "" && !v.unit;
      v = clean(v);
      if (noUnit) v.unit = "";
      if (v.backup === false) delete v.backup;
      if (v.sum === false) delete v.sum;
      if (aps) v.aps = aps;
      this._set(path, v, !!device);
      if (label) label.textContent = this._name(v);
    });
    this._forms.push({ el, data });
    return el;
  }
  async _fromDevice(kind, id) {
    try {
      const reg = await registry(this._h), d = reg.macs.find((x) => x.devices.has(id));
      return !d ? {} : kind === "aps" ? asAp(this._h, reg, d) : kind === "switches" ? asSwitch(d) : asGateway(d);
    } catch { return {}; }
  }
  _name(o) { return o?.name || o?.entity || (o?.port ? `Port ${o.port}` : this._t.fresh); }

  _section(key, title, ...children) {
    const d = document.createElement("details"), s = document.createElement("summary"), b = document.createElement("div"), l = document.createElement("span");
    l.textContent = title; b.className = "body"; s.append(l);
    d.open = this._open.has(key);
    /* Formulare erst beim Aufklappen bauen: bei vielen Geräten wären es sonst Hunderte Auswahlfelder */
    const fill = () => { if (d.open && !b.childNodes.length) b.append(...children.map((c) => c(l))); };
    d.addEventListener("toggle", () => { this._open[d.open ? "add" : "delete"](key); fill(); });
    fill();
    d.append(s, b);
    return d;
  }
  _button(text, fn, cls = "", tip) {
    const b = document.createElement("button");
    Object.assign(b, { type: "button", textContent: text, className: cls });
    if (tip) { b.title = tip; b.setAttribute("aria-label", tip); }
    b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); fn(); });
    return b;
  }
  _list(kind, path, max = Infinity) {
    const t = this._t, box = document.createElement("div"), items = this._get(path) ?? [], key = path.join(".");
    /* Aufgeklappte Einträge gehören zu ihrer Position; nach dem Umsortieren klappt alles darunter zu */
    const change = (list) => { [...this._open].forEach((k) => k.startsWith(`${key}.`) && this._open.delete(k)); this._set(path, list, true); };
    items.forEach((it, i) => {
      const p = [...path, i];
      const el = this._section(p.join("."), this._name(it), (l) => this._form(kind, p, l), ...(kind === "switches" ? [() => { const h = document.createElement("div"); h.className = "sub"; h.textContent = t.aps; return h; }, () => this._list("aps", [...p, "aps"]), () => { const h = document.createElement("div"); h.className = "sub"; h.textContent = t.port_list; return h; }, () => this._list("port_list", [...p, "port_list"])] : []));
      const swap = (j) => { const n = [...items]; [n[i], n[j]] = [n[j], n[i]]; change(n); };
      const up = this._button("↑", () => swap(i - 1), "i", t.up), dn = this._button("↓", () => swap(i + 1), "i", t.down_);
      up.disabled = !i; dn.disabled = i === items.length - 1;
      el.querySelector("summary").append(up, dn, this._button("✕", () => change(this._get(path).filter((_, j) => j !== i)), "i", t.del));
      box.append(el);
    });
    if (items.length < max) box.append(this._button(`+ ${t.add}`, () => {
      this._open.add(`${key}.${items.length}`);
      this._set(path, [...(this._get(path) ?? []), kind === "switches" ? { name: "Switch", aps: [] } : kind === "aps" ? { name: "Access Point" } : kind === "wans" ? { name: items.length ? "WAN2" : "WAN", ...(items.length && { backup: true }) } : kind === "tiles" ? { name: t.fresh, entities: [] } : {}], true);
    }));
    return box;
  }

  _draw() {
    this._ready = true;
    this._forms = [];
    const t = this._t, root = this.shadowRoot, css = document.createElement("style"), auto = document.createElement("div"), hint = document.createElement("div");
    css.textContent = ED_CSS;
    auto.className = "auto"; hint.className = "hint"; hint.id = "hint";
    hint.textContent = this._msg ?? t.autoHint;
    auto.append(this._button(t.auto, () => this._auto(), "main"), hint);
    const sec = (key, title, ...c) => this._section(key, title, ...c);
    root.replaceChildren(css, auto,
      sec("general", t.general, () => this._form("general", [])),
      sec("internet", t.internet, () => this._form("internet", ["entities"])),
      sec("wans", t.wans, () => this._list("wans", ["wans"], 2)),
      sec("wlans", t.wlans, () => this._list("wlans", ["wlans"], 4)),
      sec("gateway", t.gateway_s, () => this._form("gateway", ["gateway"])),
      sec("switches", t.switches, () => this._list("switches", ["switches"])),
      sec("tiles", t.tiles, () => this._list("tiles", ["tiles"])));
  }
  async _auto() {
    const t = this._t;
    if (this._cfg.switches?.length && !window.confirm(t.replace)) return;
    try {
      const { config, hidden } = await detect(this._h), keep = Object.fromEntries(["type", "title", "language", "rate_unit", "temp_warn", "satisfaction_warn", "hold", "show_ports", "grid_options", "layout_options", "view_layout", "visibility"].filter((k) => k in this._cfg).map((k) => [k, this._cfg[k]]));
      this._msg = t.ok(config.switches?.filter((s) => s.state || s.active_ports).length ?? 0, config.switches?.reduce((n, s) => n + s.aps.length, 0) ?? 0) + (hidden ? t.hidden(hidden) : "");
      this._open.clear();
      this._emit({ ...keep, ...config }, true);
    } catch (e) {
      this._msg = e?.message === "unifi" ? t.none : t.fail;
      this._draw();
    }
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, UnifiFlowCard);
if (!customElements.get(`${TAG}-editor`)) customElements.define(`${TAG}-editor`, UnifiFlowCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === TAG)) {
  window.customCards.push({ type: TAG, name: "UniFi Flow Card", description: "UniFi-Netzwerk mit Gateway, Switches und Access Points als animiertes Schema", preview: true, documentationURL: "https://github.com/pumabaer/HA-Unifi-Card" });
}
console.info(`%c UNIFI-FLOW-CARD %c ${CARD_VERSION} `, "background:#0ea5e9;color:#fff;font-weight:700", "background:#334155;color:#fff");
