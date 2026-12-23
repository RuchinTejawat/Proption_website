// ═══════════════════════════════════════════════════════════════════════════
//  PROPTION WEBSITE — EDIT YOUR CONTENT HERE
//  Change any text, price, link or list below, commit to GitHub, and
//  Cloudflare redeploys the site in about a minute.
//  Numbers like return %, Sharpe, win rate come LIVE from the Google Sheet —
//  you don't type those here (see README → "Live numbers").
// ═══════════════════════════════════════════════════════════════════════════
window.SITE = {
  // Site look: "light" (white, navy, blue, green) or "dark" (black with neon green)
  theme: "light",

  brand: {
    name: "Proption Fintech",
    tagline: "Quant-led research and education firm. See regulatory disclosure below.",
  },

  // Buttons and links used across the site
  links: {
    bookCall: "https://wa.me/919321474231?text=Hi%2C%20I%27d%20like%20to%20book%20a%20call%20with%20Proption%20Fintech",
    watchDemo: "https://www.youtube.com/@RuchinTejawat92/videos",   // Watch Demo button
    curriculum: "#curriculum",                        // "#curriculum" opens the pop-up; or put a PDF / form link
    // Button next to the performance chart
    performanceLink: "https://docs.google.com/spreadsheets/d/17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs/edit?gid=874859976#gid=874859976",
    performanceLabel: "View Performance",
  },

  nav: [
    { label: "Performance", href: "#performance" },
    { label: "Quant Strategies", href: "#strategies" },
    { label: "Methodology", href: "methodology" },
    { label: "Academy", href: "#academy" },
    { label: "About", href: "#about" },
  ],

  // ─── Homepage hero ───────────────────────────────────────────────────
  // visual: "curve" draws your live equity curve; set to "" for no animation.
  hero: {
    badge: "Quant-led research & market education",
    line1: "Compound your",
    line2: "capital.",           // green
    line3: "Master the",
    line4: "markets.",           // orange
    text: "A quant research and education firm from Udaipur, founded by an IIT Kanpur alumnus. We trade a rules-based intraday options system on NIFTY and SENSEX, and teach the statistics behind it.",
    primaryCta: "Explore Strategies",
    secondaryCta: "Watch Demo",
    visual: "curve",
    // Founder line under the hero numbers (click opens the About pop-up). Set to null to hide.
    founder: { name: "Ruchin Tejawat", photo: "assets/team/ruchin.jpg", line: "Founder · Alumnus, IIT Kanpur · Research Associate, IIM Udaipur" },
  },

  performance: {
    badge: "Live Performance",
    titleA: "Every trading day,",
    titleB: "on the record.",
    text: "Cumulative net returns of our flagship strategy since 1 January 2026, after all charges, including every losing day. Past performance is not indicative of future results.",
    seriesName: "Proption Quant Strategy",
    // Earlier years. The current year is added from the live sheet.
    // ret = system return %, dd = max drawdown %, nifty = Nifty 50 price index %
    history: [
      { year: "2019", ret: 24.9, dd: 3.5, nifty: 12.0, note: "February to December; Nifty is the full year" },
      { year: "2020", ret: 23.4, dd: 6.0, nifty: 14.9 },
      { year: "2021", ret: 43.2, dd: 5.4, nifty: 24.1 },
      { year: "2022", ret: 39.8, dd: 3.2, nifty: 4.3 },
      { year: "2023", ret: 28.9, dd: 4.0, nifty: 20.0 },
      { year: "2024", ret: 36.9, dd: 6.0, nifty: 8.8 },
      { year: "2025", ret: 26.8, dd: 6.3, nifty: 10.5 },
    ],
  },

  strategy: {
    badge: "Quant Strategies",
    titleA: "A single, focused",
    titleB: "quant strategy.",
    tag: "Flagship · Intraday Options",
    name: "Statistical Quant System",
    text: "Data-driven, rules-based trading system built on statistical edges, rigorous backtests and disciplined risk management.",
    features: [
      { icon: "bars", strong: "NIFTY 50", text: "+ BSE SENSEX" },
      { icon: "sun", strong: "", text: "Pure Intraday · No overnight risk" },
      { icon: "shield", strong: "", text: "Research-backed quant strategy" },
    ],
    minCapital: "₹25 Lakhs",
    // Animations shown above the strategy card ("tape" = intraday candles, "chain" = option chain).
    // Remove an entry to hide it.
    visuals: [
      { type: "tape", title: "Pure intraday", caption: "Positions open and close the same day on NIFTY 50 and SENSEX. Nothing is carried overnight." },
      { type: "chain", title: "Rules pick the strikes", caption: "Open interest, implied volatility and the expected move decide where we sell. No gut calls." },
    ],
    cta: "Book a Call",
  },

  academy: {
    // Animation beside the Academy heading ("probability" = bell-curve engine). Set to "" to hide.
    visual: "probability",
    // "Your mentor" card under the course card. Set to null to hide.
    mentor: {
      photo: "assets/team/ruchin-academy.jpg",
      label: "Your mentor",
      name: "Learn directly from Ruchin Tejawat",
      text: "Every session is taught by the person who designed and trades the flagship strategy. You learn the same statistical framework, with real trades from live accounts as examples.",
      points: ["Alumnus — IIT Kanpur", "Research Associate — IIM Udaipur", "12+ years in live markets"],
      cta: "Meet the team",
    },
    visualCaption: "Every trade is one draw from a distribution. Watch the law of large numbers build the bell curve: about 68% of outcomes land within ±1σ and 95% within ±2σ.",
    badge: "Proption Academy",
    titleA: "Learn options from",
    titleB: "the people who trade them.",
    tag: "Flagship · Beginner to Advanced",
    name: "Statistical Options Trading Program",
    text: "A structured, statistics-first program built for serious traders who want to move beyond guesswork. Learn the exact framework — probability, volatility, Greeks, position sizing and disciplined risk management — that runs our live flagship strategy.",
    features: [
      { icon: "play", strong: "2 weeks", text: "· Live + Recorded" },
      { icon: "users", strong: "", text: "Cohort + community" },
      { icon: "shield", strong: "", text: "Taught by the strategy's designer" },
    ],
    fee: "",            // leave empty to hide the fee; e.g. "₹20,000"
    feeNote: "",        // e.g. "+ GST · one-time"
    details: [
      ["Duration", "2 weeks"],
      ["Modules", "6"],
      ["Level", "Basics → Advanced"],
      ["Mode", "Online · Live"],
    ],
    // ─── "View Curriculum" pop-up ───────────────────────────────────────
    curriculum: {
      title: "Statistical Options Trading Program",
      subtitle: "Basics to Advanced · 6 Modules · 2 Weeks",
      facts: [
        ["Duration", "2 Weeks"],
        ["Level", "Basics → Advanced"],
        ["Format", "Live + Recorded"],
      ],
      benefits: [
        "Live + recorded sessions with Ruchin Tejawat",
        "Real trade examples from our live strategy",
        "Statistical & probability-driven approach (not chart guessing)",
        "Hands-on with option chain, Greeks, IV and position sizing",
        "Lifetime access to recordings & curriculum updates",
        "Community access for doubt resolution",
      ],
      modules: [
        { title: "Basics of Options", topics: [
          "Call vs Put Options", "Strike Price, Premium, Expiry",
          "Option Buyer vs Seller: Rights & Obligations", "Intrinsic Value & Time Value",
          "Moneyness: ITM, ATM, OTM" ] },
        { title: "Analysis of Options", topics: [
          "Option Chain Analysis", "Concept of Open Interest", "Concept of PCR, Max Pain",
          "Option Greeks (Delta, Theta, Vega, Gamma, Rho)", "India VIX and IV", "IV Percentile & IV Rank" ] },
        { title: "Statistical Parameters", topics: [
          "Normal Distribution", "Z-Score and how it's calculated", "Standard Deviation",
          "Calculating Probability of Winning", "Volatility", "Expected Value", "Edge Factor",
          "Law of Large Numbers in Options", "Win Rate vs Risk-Reward vs Drawdown" ] },
        { title: "Option Strategies (Directional)", topics: ["System 1", "System 2"] },
        { title: "Option Strategies (Non-Directional)", topics: ["System 1", "System 2"] },
        { title: "Risk Management & Position Sizing", topics: [
          "Daily Risk Assessment", "Portfolio Management", "Drawdown Control",
          "Hedging", "Stop Loss & Trail SL Mechanics" ] },
      ],
      note: "Options trading involves market risk. The program teaches a statistical framework — past performance and educational examples do not guarantee future returns.",
      enrollLabel: "Enroll Now",
      enrollLink: "https://superprofile.bio/course/a46d738e-80c2-464f-8db3-c65ad39a0d3c",
    },
    cta: "View Curriculum",
  },

  // ─── "About" pop-up (opens from the About link in the menu and footer) ──
  // To add a photo: put the image in assets/team/ and set photo: "assets/team/name.jpg"
  about: {
    badge: "About",
    titleA: "Built by",
    titleB: "quants, for traders.",
    text: "Proption Fintech is a quantitative research and trading technology firm from Udaipur. We research systematic options strategies, build the software that runs them, and teach the statistics behind them. Our focus is Indian index derivatives.",
    facts: [
      ["30,000+", "backtest runs in one research programme"],
      ["8 years", "of options data used in our research"],
      ["NIFTY + SENSEX", "index options, traded by rules"],
    ],
    workTitle: "What we do",
    work: [
      { icon: "chart", title: "Quantitative research", text: "We test strike selection, days to expiry, volatility, stops and profit locks on historical data, with charges and slippage included. We study drawdowns, losing streaks and worst months as closely as profits." },
      { icon: "bars", title: "Automated execution", text: "Software picks the expiry and strike, places and modifies orders, and tracks every position until it is closed. Strategy logic is kept separate from order handling." },
      { icon: "users", title: "Many accounts, many strategies", text: "Several strategies can run side by side across accounts and brokers. Each account has its own settings, limits and records, so a fault in one is less likely to affect the others." },
      { icon: "shield", title: "Risk control", text: "Position size, stops, exposure and daily loss limits are set before the first order. New orders stop when market data looks unreliable." },
    ],
    flowTitle: "How the system fits together",
    flow: [
      ["Market data", "Live prices and option chains"],
      ["Strategy", "Signals, strikes and exits"],
      ["Risk checks", "Size, exposure and loss limits"],
      ["Execution", "Orders placed and tracked"],
      ["Monitoring", "Health, trades and daily P&L"],
    ],
    teamTitle: "The team",
    // Order here = order on the site. featured: one large card on top; lead: two-card row; the rest: three-card row.
    team: [
      {
        featured: true,   // shown large at the top
        name: "Ruchin Tejawat", exp: "12+ years of experience",
        role: "Real-Time Trading Strategist | Quant Research", photo: "assets/team/ruchin.jpg",
        points: ["Alumnus — IIT Kanpur", "Research Associate — IIM Udaipur", "Statistical Designing of Options Trading Systems", "Managing Different Risk Profiles"],
        bio: "An IIT Kanpur alumnus and Research Associate at IIM Udaipur, Ruchin combines academic rigor with 12+ years of live-market experience. His expertise lies in the statistical design of options trading systems, dynamic risk profiling, and translating quantitative research into profitable, real-time execution strategies.",
      },
      {
        lead: true,       // shown in the two-card row
        name: "CA Prachi Mehta", exp: "8+ years of experience",
        role: "Chartered Accountant | SEBI Registered Research Analyst", photo: "",
        points: ["SEBI RA — INH000017879", "Ex. Hedge Fund Admin (Citco, Morgan Stanley)", "Expertise in Cash Market Portfolios", "Designing Swing & Long-Term Investing Systems"],
        bio: "A Chartered Accountant and SEBI Registered Research Analyst (INH000017879), Prachi has spent over 8 years at the intersection of finance, compliance, and fund administration. Her prior roles at Citco and Morgan Stanley gave her an insider's view into hedge fund operations, cash-market portfolio construction, and the design of disciplined swing and long-term investing frameworks.",
      },
      {
        lead: true,
        name: "Kishore Kumar", exp: "15+ years of experience",
        role: "Senior Software Engineer | Trading Systems & Infrastructure", photo: "",
        points: ["Ex — Wipro / Honeywell", "Deep experience with broker APIs", "Designed distributed algo execution", "Strong DevOps exposure"],
        bio: "Kishore brings over 15 years of deep hands-on experience in designing, building, and maintaining automated trading infrastructure. Having worked at global technology leaders like Wipro and Honeywell, he specializes in broker API integrations, distributed algorithmic execution engines, and robust DevOps practices that keep mission-critical trading systems running 24/7.",
      },
      {
        name: "Aviroop", exp: "2 years of experience",
        role: "Developer | Front End & Backend", photo: "",
        points: ["MongoDB, Express, Redis, Node.js", "Experience in AI/ML Projects"],
        bio: "Aviroop is a full-stack developer who builds the dashboards, data pipelines and client-facing tools behind Proption's research and execution systems. Working across MongoDB, Express, Redis and Node.js, he turns trading logic into fast, reliable software, and brings hands-on experience from AI/ML projects to the team's analytics work.",
      },
      {
        name: "SoumyaDeep", exp: "2 years of experience",
        role: "Developer | Front End & Backend", photo: "",
        points: ["MongoDB, Express, Redis, Node.js"],
        bio: "SoumyaDeep is a full-stack developer focused on building clean, responsive interfaces and dependable back-end services. Using MongoDB, Express, Redis and Node.js, he helps ship and maintain the platforms that clients and the research team rely on every trading day.",
      },
      {
        name: "Anurag", exp: "4–5 years of experience",
        role: "Developer | Front End & Backend", photo: "",
        points: ["MongoDB, Express, Redis, Node.js"],
        bio: "With 4–5 years of full-stack development experience, Anurag designs and builds scalable web applications and APIs on MongoDB, Express, Redis and Node.js. He focuses on performance, stability and clean architecture, keeping Proption's systems fast and dependable as they grow.",
      },
    ],
  },

  // ─── "Methodology" page (methodology.html → proption.in/methodology) ─────────
  // The live record is in the Performance section of the home page.
  system: {
    badge: "Methodology",
    title: "Inside the Proption Quant Intraday System",
    text: "How we price an option, how a position is built, and the limits that control risk.",
    // Starting values in the pricing lab
    lab: {
      NIFTY: { spot: 25465, vix: 13.38, days: 7, step: 50 },
      SENSEX: { spot: 82832, vix: 13.38, days: 2, step: 100 },
    },
    // Worked example: closing prices against the model (index points)
    example: {
      title: "Sensex, 22 December 2026 close, 24 December expiry",
      spot: 82831.56, vix: 13.38, days: 2,
      rows: [ // strike, call price, put price
        [82400, 650.8, 153.6], [82500, 582.3, 184.0], [82600, 516.0, 219.0], [82700, 457.0, 255.25], [82800, 399.9, 301.9],
        [82900, 345.0, 347.6], [83000, 295.05, 395.3], [83100, 254.4, 451.3], [83200, 215.8, 514.5], [83300, 177.1, 573.0],
      ],
    },
    // Risk table: parameter, rule, what it protects against
    risk: [
      ["Daily loss limit", "1.7% of capital", "One bad day doing lasting damage"],
      ["Stop loss", "Set in advance on every short option, placed automatically", "A losing leg running on"],
      ["Hedge first", "Protective option bought before each short option is sold", "Sudden, very large index moves"],
      ["Position size", "Lots per entry set from the stop distance and the daily risk budget", "Too much capital behind one entry"],
      ["Entry timing", "Small entries spread from 9:20 AM to 2:45 PM", "Poor timing on a single entry"],
      ["Worst case", "Maximum hedged loss worked out with stops ignored", "Hidden exposure across many positions"],
      ["Same-day exit", "All short positions closed before the market closes", "Overnight and weekend gaps"],
      ["Data-feed guard", "No new orders if the Nifty or Sensex price feed stops", "Trading on stale prices"],
      ["Instruments", "Nifty and Sensex index options only", "Thin trading and single-stock shocks"],
    ],
  },

  cta: {
    titleA: "Ready to trade with",
    titleB: "research-backed",
    titleC: "conviction?",
    text: "Schedule a 30-minute consultation with our team. No obligations.",
    button: "Book Free Consultation",
  },

  contact: {
    address: "803, Classic Tower, Navratan Complex, Udaipur, Rajasthan",
    email: "proptionfintech@gmail.com",
    phone: "+91 93214 74231",
  },

  footer: {
    company: [
      ["About Us", "#about"], ["Performance", "#performance"], ["Quant Strategies", "#strategies"], ["Methodology", "methodology"],
      ["Academy", "#academy"], ["Contact", "legal/contact.html"],
    ],
    disclosures: [
      ["Investor Charter", "legal/investor-charter.html"],
      ["Standard Risk Disclosure", "legal/risk-disclosure.html"],
      ["Code of Conduct", "legal/code-of-conduct.html"],
      ["Conflict of Interest Policy", "legal/conflict-of-interest.html"],
      ["Complaints Status", "legal/complaints-status.html"],
    ],
    legal: [
      ["Terms of Service", "legal/terms.html"],
      ["Privacy Policy", "legal/privacy.html"],
      ["SEBI Disclosure", "legal/sebi-disclosure.html"],
      ["Grievance Redressal", "legal/grievance.html"],
      ["Refund Policy", "legal/refund.html"],
    ],
    regulatory: "<strong>Proption Fintech is NOT a SEBI-registered entity.</strong> Research on this platform is independently authored and backed by a SEBI Registered Research Analyst (CA Prachi Mehta, Reg. No. INH000017879).",
    standardDisclaimer: "Registration granted by SEBI, membership of BASL, and certification from NISM in no way guarantee performance or provide any assurance of returns to investors. Investments in securities markets are subject to market risks. Read all related documents carefully before investing. Past performance is not indicative of future results.",
  },
};
