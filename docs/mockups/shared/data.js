// Sample data, formatting and chart helpers shared by the three mockups.
// "Today" is fixed at 13.12.2026 so every mockup shows the same figures.
window.ACC = (() => {
  const TODAY = new Date(2026, 11, 13);
  const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
  const OPEN = STAGES.slice(0, 4);
  const PROB = { New: 10, Qualified: 20, Proposal: 40, Negotiation: 60, Won: 100, Lost: 0 };
  const STAGE_COLOR = {
    New: { fill: "#CFE8F0", ink: "#073B4C" },
    Qualified: { fill: "#8CC9DE", ink: "#073B4C" },
    Proposal: { fill: "#4AA8C8", ink: "#073B4C" },
    Negotiation: { fill: "#118AB2", ink: "#FFFFFF" },
    Won: { fill: "#06D6A0", ink: "#073B4C" },
    Lost: { fill: "#C9D3D6", ink: "#073B4C" },
  };
  const C = {
    seaGreen: "#06D6A0", marigold: "#FFC145", coral: "#F78C6B", cerulean: "#118AB2",
    raspberry: "#EF476F", midnight: "#073B4C", seaMist: "#CDD8DB", page: "#F0F4F5",
    muted: "#4E6B76", greenText: "#037A5C", marigoldText: "#7A5200", coralText: "#A8432A",
    ceruleanText: "#0D7194", raspberryText: "#B8234A", lost: "#C9D3D6", grid: "#E3EAEC",
  };

  const d = (s) => { const [dd, mm, yy] = s.split(".").map(Number); return new Date(yy, mm - 1, dd); };

  // [name, organization, main contact, stage, value, close date, probability set by hand]
  const rows = [
    ["Route planning pilot", "Halden Logistics", "Mara Lindqvist", "New", 18000, "26.02.2027"],
    ["Patient portal", "Brightwater Health", "Owen Achterberg", "New", 64000, "31.03.2027"],
    ["Store analytics", "Rivermint Retail", "Priya Natarajan", "New", 22500, "15.03.2027"],
    ["Shop-floor tablets", "Elmstead Tools", null, "New", 9800, "12.02.2027"],
    ["Policy admin review", "Pinecrest Insurance", "Daniel Okafor", "New", 41000, "30.04.2027"],
    ["Label printers", "Arcadia Print", "Sofia Brandt", "New", 6400, "20.01.2027"],
    ["Energy dashboard", "Nordlicht Energy", "Jonas Weber", "New", 27000, "09.04.2027"],
    ["Care rota software", "Solace Care Homes", "Hannah Price", "New", 15500, "05.12.2026"],
    ["Contract archive", "Fenwick Legal", "Leo Marchetti", "New", 12000, "19.03.2027"],
    ["Fleet telematics", "Copperline Freight", "Ruth Ellison", "Qualified", 88000, "27.02.2027"],
    ["E-commerce replatform", "Harbor & Vine", "Tomás Rivera", "Qualified", 120000, "30.03.2027"],
    ["Lab data integration", "Juniper Clinics", "Amara Osei", "Qualified", 46500, "22.01.2027"],
    ["Vision inspection cameras", "Vantor Robotics", "Felix Hartmann", "Qualified", 73000, "16.02.2027"],
    ["Payroll consolidation", "Greyfield Partners", "Nina Kowalski", "Qualified", 31000, "28.11.2026"],
    ["Cold-chain sensors", "Saltmarsh Foods", "Ben Castillo", "Qualified", 39500, "11.03.2027"],
    ["Clinic scheduling", "Lumen Dental", "Grace Liu", "Qualified", 17800, "29.01.2027"],
    ["Analytics seats", "Bluepeak Analytics", null, "Qualified", 8200, "18.12.2026"],
    ["Warehouse scanners", "Halden Logistics", "Mara Lindqvist", "Proposal", 54000, "15.01.2027"],
    ["Line automation phase 2", "Ferro & Lane Manufacturing", "Ivan Petrov", "Proposal", 215000, "26.03.2027"],
    ["Claims workflow", "Pinecrest Insurance", "Daniel Okafor", "Proposal", 96000, "10.12.2026"],
    ["POS hardware refresh", "Orchard Retail Group", "Chloe Martin", "Proposal", 142000, "12.02.2027"],
    ["Support renewal 2027", "Kestrel Software", "Ravi Menon", "Proposal", 28000, "31.12.2026"],
    ["Packaging line sensors", "Atlas Packaging", "Elena Novak", "Proposal", 61500, "05.02.2027"],
    ["Print fleet lease", "Arcadia Print", "Sofia Brandt", "Proposal", 23400, "22.12.2026"],
    ["Group-wide CRM rollout", "Marlow Advisory", "Isabel Fry", "Negotiation", 178000, "20.01.2027", 70],
    ["Freight API licence", "Cobalt Freight", "Marcus Doyle", "Negotiation", 67000, "18.12.2026"],
    ["Clinic network upgrade", "Juniper Clinics", "Amara Osei", "Negotiation", 112000, "02.12.2026"],
    ["Robot cell maintenance", "Vantor Robotics", "Felix Hartmann", "Negotiation", 49000, "08.01.2027"],
    ["Store Wi-Fi refresh", "Rivermint Retail", "Priya Natarajan", "Negotiation", 38500, "29.12.2026"],
    ["Quarry telemetry", "Quarry Works", "Sam Whitfield", "Negotiation", 54800, "14.01.2027"],
    // Won, most recent first
    ["Robot cell install", "Vantor Robotics", "Felix Hartmann", "Won", 61200, "04.12.2026"],
    ["Claims portal", "Pinecrest Insurance", "Daniel Okafor", "Won", 83900, "18.11.2026"],
    ["Advisory retainer", "Greyfield Partners", "Nina Kowalski", "Won", 25000, "30.10.2026"],
    ["Imaging archive", "Brightwater Health", "Owen Achterberg", "Won", 27000, "15.10.2026"],
    ["Fleet tablets", "Halden Logistics", "Mara Lindqvist", "Won", 58500, "02.10.2026"],
    ["Tooling inventory", "Elmstead Tools", null, "Won", 30000, "25.09.2026"],
    ["Cold storage audit", "Saltmarsh Foods", "Ben Castillo", "Won", 44100, "10.09.2026"],
    ["Resident app", "Solace Care Homes", "Hannah Price", "Won", 35000, "26.08.2026"],
    ["Line sensors", "Ferro & Lane Manufacturing", "Ivan Petrov", "Won", 61400, "05.08.2026"],
    ["Kiosk rollout", "Orchard Retail Group", "Chloe Martin", "Won", 52300, "16.07.2026"],
    ["Document portal", "Fenwick Legal", "Leo Marchetti", "Won", 34000, "22.06.2026"],
    ["Smart meters pilot", "Nordlicht Energy", "Jonas Weber", "Won", 54000, "03.06.2026"],
    ["Lease renewal", "Arcadia Print", "Sofia Brandt", "Won", 25000, "29.05.2026"],
    ["Depot scanners", "Copperline Freight", "Ruth Ellison", "Won", 39800, "12.05.2026"],
    ["Training days", "Marlow Advisory", "Isabel Fry", "Won", 23000, "27.04.2026"],
    ["Annual licences", "Kestrel Software", "Ravi Menon", "Won", 48200, "08.04.2026"],
    ["Website rebuild", "Harbor & Vine", "Tomás Rivera", "Won", 36000, "19.03.2026"],
    ["Barcode labels", "Atlas Packaging", "Elena Novak", "Won", 27000, "24.02.2026"],
    ["Scheduling module", "Lumen Dental", "Grace Liu", "Won", 31500, "06.02.2026"],
    ["Data warehouse setup", "Bluepeak Analytics", null, "Won", 42000, "14.01.2026"],
    // Lost, most recent first
    ["Tablet refresh", "Lumen Dental", "Grace Liu", "Lost", 9500, "08.12.2026"],
    ["Packaging ERP", "Atlas Packaging", "Elena Novak", "Lost", 48000, "12.11.2026"],
    ["Solar monitoring", "Nordlicht Energy", "Jonas Weber", "Lost", 36500, "21.10.2026"],
    ["HR suite", "Marlow Advisory", "Isabel Fry", "Lost", 57000, "28.09.2026"],
    ["Clinic kiosks", "Juniper Clinics", "Amara Osei", "Lost", 22000, "04.09.2026"],
    ["Print MIS", "Arcadia Print", "Sofia Brandt", "Lost", 31000, "23.07.2026"],
    ["Plant survey", "Quarry Works", "Sam Whitfield", "Lost", 12000, "09.06.2026"],
    ["Loyalty app", "Rivermint Retail", "Priya Natarajan", "Lost", 44000, "16.04.2026"],
    ["Van tracking", "Cobalt Freight", "Marcus Doyle", "Lost", 26500, "11.03.2026"],
    ["Call centre seats", "Pinecrest Insurance", null, "Lost", 19000, "21.01.2026"],
  ];

  const deals = rows.map(([name, org, contact, stage, value, close, prob], i) => {
    const closeDate = d(close);
    const open = OPEN.includes(stage);
    return {
      id: i + 1, name, org, contact, stage, value, close: closeDate,
      prob: prob ?? PROB[stage], open, late: open && closeDate < TODAY,
    };
  });
  deals.forEach((x) => { x.expected = (x.value * x.prob) / 100; });
  const byStage = (s) => deals.filter((x) => x.stage === s);
  const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);

  const openDeals = deals.filter((x) => x.open);
  const won = byStage("Won");
  const lost = byStage("Lost");

  // Last 12 months: January to December 2026, by close date.
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const months = MONTHS.map((m, i) => {
    const inMonth = (x) => x.close.getFullYear() === 2026 && x.close.getMonth() === i;
    const w = won.filter(inMonth);
    return { label: `${m} 26`, short: m, revenue: sum(w, (x) => x.value), won: w.length, lost: lost.filter(inMonth).length };
  });

  const kpi = {
    openValue: sum(openDeals, (x) => x.value),
    openCount: openDeals.length,
    expected: sum(openDeals, (x) => x.expected),
    wonRevenue: sum(won, (x) => x.value),
    wonCount: won.length,
    lostCount: lost.length,
    winRate: Math.round((won.length / (won.length + lost.length)) * 100),
    lateCount: openDeals.filter((x) => x.late).length,
  };

  // Funnel: each open or won deal counts at its stage and every stage before it.
  const reach = ["New", "Qualified", "Proposal", "Negotiation", "Won"];
  const funnel = reach.map((s, i) => {
    const xs = deals.filter((x) => x.stage !== "Lost" && reach.indexOf(x.stage) >= i);
    return { stage: s, value: sum(xs, (x) => x.value), count: xs.length };
  });
  funnel.forEach((f, i) => { f.share = i === 0 ? 100 : Math.round((f.value / funnel[i - 1].value) * 100); });

  const columns = STAGES.map((s) => {
    const xs = byStage(s);
    return { stage: s, deals: xs, value: sum(xs, (x) => x.value), expected: sum(xs, (x) => x.expected) };
  });

  const followUps = [
    ["07.12.2026", "Send revised quote", "deal", "Claims workflow"],
    ["09.12.2026", "Call back about budget sign-off", "contact", "Hannah Price"],
    ["11.12.2026", "Chase signed order form", "deal", "Clinic network upgrade"],
    ["13.12.2026", "Book demo for the finance team", "contact", "Nina Kowalski"],
    ["13.12.2026", "Confirm delivery dates", "deal", "Freight API licence"],
    ["15.12.2026", "Share case study", "contact", "Tomás Rivera"],
    ["16.12.2026", "Prepare negotiation pack", "deal", "Group-wide CRM rollout"],
    ["18.12.2026", "Check site survey results", "deal", "Line automation phase 2"],
    ["21.12.2026", "Intro call with new IT lead", "contact", "Chloe Martin"],
    ["05.01.2027", "Renewal reminder", "deal", "Support renewal 2027"],
  ].map(([date, text, kind, link]) => {
    const dt = d(date);
    const group = dt < TODAY ? "Overdue" : dt.getTime() === TODAY.getTime() ? "Today" : "Upcoming";
    return { date: dt, text, kind, link, group };
  });

  // [date and time, type, text, kind, link]
  const activity = [
    ["13.12.2026 10:42", "stage", ["Proposal", "Negotiation"], "deal", "Quarry telemetry"],
    ["13.12.2026 09:15", "call", "Agreed scope for phase 1, pricing next week.", "contact", "Ruth Ellison"],
    ["12.12.2026 16:30", "email", "Sent proposal v2 with a three-year option.", "deal", "POS hardware refresh"],
    ["12.12.2026 11:05", "stage", ["Qualified", "Proposal"], "deal", "Print fleet lease"],
    ["11.12.2026 14:20", "note", "Budget approved for Q1, decision by end of January.", "deal", "Fleet telematics"],
    ["10.12.2026 17:45", "call", "Legal are reviewing the licence terms.", "deal", "Freight API licence"],
    ["09.12.2026 13:10", "email", "Introduced us to their operations director.", "contact", "Mara Lindqvist"],
    ["08.12.2026 15:00", "stage", ["Negotiation", "Lost"], "deal", "Tablet refresh"],
    ["07.12.2026 10:20", "note", "Prefers quarterly invoicing.", "contact", "Isabel Fry"],
    ["04.12.2026 12:00", "stage", ["Negotiation", "Won"], "deal", "Robot cell install"],
  ].map(([when, type, text, kind, link]) => ({ when, type, text, kind, link }));

  // Formatting
  const eur = (n) => "€" + Math.round(n).toLocaleString("en-US");
  const eurShort = (n) => {
    if (n >= 1e6) return "€" + (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M";
    if (n >= 1e3) return "€" + Math.round(n / 1e3) + "K";
    return eur(n);
  };
  const pad = (n) => String(n).padStart(2, "0");
  const date = (x) => `${pad(x.getDate())}.${pad(x.getMonth() + 1)}.${x.getFullYear()}`;
  const todayText = date(TODAY);

  const ICON_PATHS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    organizations: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    deals: '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    pipeline: '<path d="M6 5v11"/><path d="M12 5v6"/><path d="M18 5v14"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    stage: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  };
  const icon = (name, size = 18, stroke = 2) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

  const NAV = [
    ["dashboard", "Dashboard"], ["organizations", "Organizations"], ["contacts", "Contacts"],
    ["deals", "Deals"], ["pipeline", "Pipeline"],
  ];

  // Charts, drawn as SVG strings
  const niceMax = (v) => {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const m = v / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  };
  const FONT_MONO = "JetBrains Mono, monospace";

  function lineChart({ w, h, values, labels, color = C.seaGreen, fill = true, fmt = eurShort, ticks = 4, dots = true, lineWidth = 2.5 }) {
    const L = 56, R = 24, T = 12, B = 28;
    const max = niceMax(Math.max(...values) * 1.1);
    const x = (i) => L + (i * (w - L - R)) / (values.length - 1);
    const y = (v) => T + (h - T - B) * (1 - v / max);
    let s = `<svg width="100%" viewBox="0 0 ${w} ${h}" role="img" aria-label="Line chart">`;
    for (let i = 0; i <= ticks; i++) {
      const v = (max * i) / ticks, yy = y(v);
      s += `<line x1="${L}" x2="${w - R}" y1="${yy}" y2="${yy}" stroke="${C.grid}"/>`;
      s += `<text x="${L - 8}" y="${yy + 4}" text-anchor="end" font-size="11" fill="${C.muted}" font-family="${FONT_MONO}">${fmt(v)}</text>`;
    }
    labels.forEach((l, i) => { s += `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" font-size="11" fill="${C.muted}" font-family="${FONT_MONO}">${l}</text>`; });
    const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
    if (fill) {
      const id = "g" + Math.random().toString(36).slice(2, 8);
      s += `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0.28"/><stop offset="1" stop-color="${color}" stop-opacity="0.02"/></linearGradient></defs>`;
      s += `<polygon points="${x(0)},${y(0)} ${pts} ${x(values.length - 1)},${y(0)}" fill="url(#${id})"/>`;
    }
    s += `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${lineWidth}" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (dots) values.forEach((v, i) => { s += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="#fff" stroke="${color}" stroke-width="2"/>`; });
    return s + "</svg>";
  }

  function barChart({ w, h, series, labels, ticks = 4, barW = 9, gap = 3, radius = 3 }) {
    const L = 30, R = 8, T = 12, B = 28;
    const max = Math.max(4, Math.ceil(Math.max(...series.flatMap((s) => s.values)) + 1));
    const slot = (w - L - R) / labels.length;
    const y = (v) => T + (h - T - B) * (1 - v / max);
    let s = `<svg width="100%" viewBox="0 0 ${w} ${h}" role="img" aria-label="Bar chart">`;
    for (let i = 0; i <= ticks; i++) {
      const v = Math.round((max * i) / ticks), yy = y(v);
      s += `<line x1="${L}" x2="${w - R}" y1="${yy}" y2="${yy}" stroke="${C.grid}"/>`;
      s += `<text x="${L - 8}" y="${yy + 4}" text-anchor="end" font-size="11" fill="${C.muted}" font-family="${FONT_MONO}">${v}</text>`;
    }
    const groupW = series.length * barW + (series.length - 1) * gap;
    labels.forEach((l, i) => {
      const cx = L + slot * i + slot / 2;
      series.forEach((sr, j) => {
        const v = sr.values[i]; if (!v) return;
        const bx = cx - groupW / 2 + j * (barW + gap);
        s += `<rect x="${bx}" y="${y(v)}" width="${barW}" height="${y(0) - y(v)}" rx="${radius}" fill="${sr.color}"/>`;
      });
      s += `<text x="${cx}" y="${h - 8}" text-anchor="middle" font-size="11" fill="${C.muted}" font-family="${FONT_MONO}">${l}</text>`;
    });
    return s + "</svg>";
  }

  function sparkline({ w, h, values, color = C.seaGreen }) {
    const max = Math.max(...values), min = Math.min(...values);
    const x = (i) => (i * w) / (values.length - 1);
    const y = (v) => 3 + (h - 6) * (1 - (v - min) / (max - min || 1));
    const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function renderNav(el, active, opts = {}) {
    el.innerHTML = NAV.map(([key, label]) => {
      const href = key === "dashboard" || key === "pipeline" ? `#${key}` : "#" + active;
      return `<a class="nav-item${key === active ? " active" : ""}" href="${href}">${icon(key, opts.iconSize || 18)}<span>${label}</span></a>`;
    }).join("");
  }

  function route(render) {
    const go = () => render(location.hash === "#pipeline" ? "pipeline" : "dashboard");
    window.addEventListener("hashchange", go);
    go();
  }

  return {
    TODAY, STAGES, OPEN, PROB, STAGE_COLOR, C, deals, openDeals, won, lost, months, kpi, funnel,
    columns, followUps, activity, eur, eurShort, date, todayText, icon, lineChart, barChart,
    sparkline, renderNav, route,
  };
})();
