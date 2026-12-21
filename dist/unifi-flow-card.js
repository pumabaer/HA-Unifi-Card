/*
 * UniFi Flow Card – UniFi-Netzwerk (Gateway, Switches, Access Points) als animiertes Schema für Home Assistant
 * https://github.com/pumabaer/HA-Unifi-Card
 * MIT License
 */
const CARD_VERSION = "2026.12.1";
const TAG = "unifi-flow-card";

/* Entitätsnamen, die sich aus "prefix" ergeben (deutsche Namen der Integration UniFi Network+) */
const BY_PREFIX = {
  gateway: { cpu: "cpu", ram: "arbeitsspeicher" },
  switch: { uplink: "uplink", active_ports: "aktive_ports", poe: "poe_leistung" },
  ap: { uplink: "uplink", clients: "clients", band24: "wifi0_kanalauslastung", band5: "wifi1_kanalauslastung", satisfaction: "zufriedenheit" },
  /* Port am Switch, aus Sicht der Clients: UniFi Network+ nennt "Download", was der Switch vom AP empfängt – also vertauscht */
  port: { download: "upload", upload: "download" },
};

const TEXT = {
  de: {
    title: "Netzwerk", online: "Online", offline: "Offline", nodata: "Keine Daten", backup: "Backup aktiv", backupOf: (n) => `${n}-Backup aktiv`,
    download: "Download", upload: "Upload", latency: "Latenz", clients: "Clients", protection: "SCHUTZ",
    threats: (n) => (n === 1 ? "1 Angriff" : `${n} Angriffe`), lastHour: "letzte Stunde", ready: "bereit", active: "aktiv", down: "gestört",
    radioOff: "aus", ports: "Ports", fwOk: "Firmware aktuell", fwNew: "Update verfügbar",
  },
  en: {
    title: "Network", online: "Online", offline: "Offline", nodata: "No data", backup: "Backup active", backupOf: (n) => `${n} backup active`,
    download: "Download", upload: "Upload", latency: "Latency", clients: "Clients", protection: "SECURITY",
    threats: (n) => (n === 1 ? "1 threat" : `${n} threats`), lastHour: "last hour", ready: "standby", active: "active", down: "down",
    radioOff: "off", ports: "ports", fwOk: "Firmware up to date", fwNew: "Update available",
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
    ${rate ? `<g id="${id}-r" data-e="${id}-r"><rect x="${x - 38}" y="${y + 36}" width="76" height="9" fill="transparent"/><text x="${x}" y="${y + 43.5}" text-anchor="middle" class="r-t"><tspan class="r-d">↓</tspan> <tspan id="${id}-dl"></tspan><tspan class="r-u" dx="5">↑</tspan> <tspan id="${id}-ul"></tspan></text></g>` : ""}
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
.port{fill:#475569;transition:fill .5s}.port.u{fill:#0ea5e9}
.trk{fill:rgba(127,127,127,.25)}.trk2{fill:rgba(87,83,78,.22)}.bar{transition:width .8s,fill .8s}
.scr{font-size:9px;font-weight:700;fill:#fff}.gau{fill:none;stroke:rgba(255,255,255,.14);stroke-width:2.4}
.gav{fill:none;stroke:var(--led,#38bdf8);stroke-width:2.4;stroke-linecap:round;stroke-dasharray:28 82;transform-box:fill-box;transform-origin:center;animation:spin 6s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.fwd{fill:#16a34a}.new .fwd{fill:#f59e0b}
.apb{stroke:#a8a29e;stroke-width:.8}.ring{fill:none;stroke:#a8a29e;stroke-width:2.2;transition:stroke .5s}
.ap-n{font-size:12px;font-weight:700;fill:#78716c}
.ap.on .ring{stroke:#0ea5e9}.ap.on .ap-n{fill:#292524}.ap.dead .ring{stroke:#ef4444}.ap.dead .ap-n{fill:#dc2626}
.ap-t{font-size:8.6px;font-weight:700;fill:var(--primary-text-color);paint-order:stroke;stroke:var(--bg);stroke-width:3px;stroke-linejoin:round}
.r-t{font-size:7.2px;font-weight:700;fill:var(--primary-text-color);paint-order:stroke;stroke:var(--bg);stroke-width:2.5px}.r-d{fill:#38bdf8}.r-u{fill:#a78bfa}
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
  static getStubConfig() { return { entities: {}, gateway: { name: "Gateway" }, wans: [{ name: "WAN" }], switches: [] }; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  getCardSize() { return 9; }

  setConfig(c) {
    const wans = list(c.wans, "wans");
    if (wans.length > 2) throw new Error("wans: höchstens zwei / two at most");
    this._c = {
      ...c, wans, entities: c.entities ?? {}, wlans: list(c.wlans, "wlans"), tiles: list(c.tiles, "tiles"),
      gateway: expand("gateway", c.gateway ?? {}),
      switches: list(c.switches, "switches").map((s) => ({ ...expand("switch", s), aps: list(s.aps, "aps").map((a) => expand("ap", a)) })),
    };
    this._hold = (c.hold ?? 180) * 1000;
    this._last = {};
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
  _temp(id) { const v = this._n(id); return v == null ? "" : `${Math.round(v)} ${this._s(id).attributes.unit_of_measurement ?? "°C"}`; }

  _build() {
    const c = this._c, e = c.entities, t = this._txt;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card>
      <div class="head"><div class="title">${esc(c.title ?? t.title)}</div><div class="mode" id="mode"><span class="dot"></span><span id="mode-t"></span></div></div>
      <div class="chips">${CHIPS.map(([k, col, d]) => `<div class="chip" data-e="${k}" style="--ic:${col}"><div class="v"><svg viewBox="0 0 24 24"><path d="${d}"/></svg><span id="c-${k}">–</span></div><div class="k">${t[k]}</div></div>`).join("")}</div>
      <div id="sc">${schematic(c, t)}</div>
      ${c.tiles.length ? `<div class="tiles">${c.tiles.map((x, i) => `<div class="chip" data-e="tile${i}"><div class="v" id="tile${i}">–</div><div class="k">${esc(x.name ?? x.entity)}</div></div>`).join("")}</div>` : ""}
    </ha-card>`;

    const more = { ...e, gw: c.gateway.entity ?? c.gateway.temp ?? c.gateway.cpu };
    c.wans.forEach((w, i) => (more[`wan${i}`] = w.link ?? w.info));
    c.wlans.forEach((w, i) => (more[`wl${i}`] = w.entity));
    c.tiles.forEach((x, i) => (more[`tile${i}`] = x.entity ?? x.entities?.[0]));
    c.switches.forEach((s, i) => {
      more[`sw${i}`] = s.state ?? s.active_ports;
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
    const mbit = (v) => (v == null ? "–" : v >= 1000 ? `${this._num(v / 1000, 1)} Gbit` : `${this._num(v, v < 100 ? 1 : 0)} Mbit`);
    txt("c-download", mbit(down));
    txt("c-upload", mbit(up));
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
      const on = alive !== false && (alive === true || ports != null);
      cls(`up${i}`, { on, off: !on });

      const used = new Set(list(s.used_ports, "used_ports"));
      s.aps.forEach((a, j) => {
        const id = `ap${i}_${j}`, st = this._on(a.state), n = this._n(a.clients);
        const dead = st === false, ok = !dead && (st === true || n != null);
        cls(id, { on: ok && n > 0, dead });
        txt(`${id}-n`, dead ? "!" : n == null ? "–" : `${n}`);
        cls(`c${i}_${j}`, { on: ok && on, off: !(ok && on) });
        if (hasRate(a)) {
          const dl = dead ? null : this._rate(a.download), ul = dead ? null : this._rate(a.upload);
          const short = (v) => (v == null ? "–" : v >= 1000 ? `${this._num(v / 1000, 1)}G` : v < 0.05 ? "0" : this._num(v, v < 10 ? 1 : 0));
          txt(`${id}-dl`, short(dl));
          txt(`${id}-ul`, short(ul));
          /* In halben Sekunden, damit die Animation nicht bei jeder kleinen Änderung springt */
          $(`c${i}_${j}`).style.setProperty("--fd", `${Math.max(0.5, Math.round(pace((dl ?? 0) + (ul ?? 0)) * 2) / 2)}s`);
        }
        const q = dead ? null : this._n(a.satisfaction), bad = q != null && n > 0 && q < (c.satisfaction_warn ?? 80);
        show(`${id}-q`, bad);
        if (bad) txt(`${id}-q-v`, `${Math.round(q)} %`);
        const p = this._s(a.uplink)?.attributes.port;
        if (p != null && ok) used.add(+p);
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
      for (let p = 1; p <= (s.ports ?? 0); p++) cls(`sp${i}-${p}`, { u: used.has(p) });
    });
    for (let p = 1; p <= (g.ports ?? 0); p++) cls(`gwp-${p}`, { u: gwPorts.has(p) });

    c.tiles.forEach((x, i) => txt(`tile${i}`, this._tile(x)));
  }

  _tile(x) {
    const ids = x.entities ?? [x.entity], v = ids.map((id) => this._n(id));
    if (v.every((n) => n == null)) return this._s(ids[0])?.state ?? "–";
    let u = x.unit ?? this._s(ids[v.findIndex((n) => n != null)]).attributes.unit_of_measurement ?? "";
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

if (!customElements.get(TAG)) customElements.define(TAG, UnifiFlowCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === TAG)) {
  window.customCards.push({ type: TAG, name: "UniFi Flow Card", description: "UniFi-Netzwerk mit Gateway, Switches und Access Points als animiertes Schema", preview: false, documentationURL: "https://github.com/pumabaer/HA-Unifi-Card" });
}
console.info(`%c UNIFI-FLOW-CARD %c ${CARD_VERSION} `, "background:#0ea5e9;color:#fff;font-weight:700", "background:#334155;color:#fff");
