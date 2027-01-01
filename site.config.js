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
    { label: "Quant Strategies", href: "strategies" },
    { label: "Research", href: "research" },
    { label: "Option Chain", href: "option-chain" },
    { label: "Academy", href: "academy" }, { label: "Tools", href: "tools" },
    { label: "About", href: "about" },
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
    visual: "tape",
    // Three facts under the picture (no performance figures: those are shown only after a disclosure)
    facts: [["15+", "Years in the markets"], ["2", "Rules-based systems"], ["Free", "Daily market statistics"]],
    // Founder line under the hero numbers (click opens the About pop-up). Set to null to hide.
    founder: { name: "Ruchin Tejawat", photo: "assets/team/ruchin.jpg", line: "Founder · Alumnus, IIT Kanpur · Former Research Associate, IIM Udaipur" },
  },

  // Band under the home hero: how the firm works, in four steps (title, one line)
  strip: [
    ["Measure", "Study how NIFTY and SENSEX really move, from years of 1-minute data."],
    ["Price", "A probability model sets a fair value for every strike, every day."],
    ["Protect", "Each short option is hedged, with its stop-loss placed in advance."],
    ["Close", "Every position is closed the same day, and every day is recorded."],
  ],

  performance: {
    badge: "Performance",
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

  // Top of the Quant Strategies page (hero style, text only).
  strategiesHero: {
    line1: "Two systems.",
    line2: "Run by rules.",        // accent colour
    line3: "Closed by",
    line4: "3:20 PM.",             // second colour
    text: "Every entry, stop-loss and exit is decided by written rules and placed on a fixed schedule. No overnight positions, no gut calls, and risk is set before the market opens.",
    stats: [["2", "Rules-based systems"], ["0", "Overnight positions"], ["9:20 → 3:20", "Trading window (IST)"]],
  },

  strategy: {
    badge: "Quant Strategies",
    eyebrow: "01 · Index options",
    titleA: "A single, focused",
    titleB: "quant strategy.",
    intro: "One rules-based system on NIFTY and SENSEX index options, instead of many ideas at once. Entries follow a fixed schedule through the day, and risk limits are set before the market opens.",
    name: "Statistical Quant System",
    text: "Data-driven, rules-based trading system built on statistical edges, rigorous backtests and disciplined risk management.",
    features: [
      { icon: "bars", strong: "NIFTY 50", text: "+ BSE SENSEX" },
      { icon: "sun", strong: "", text: "Pure Intraday · No overnight risk" },
      { icon: "shield", strong: "", text: "Research-backed quant strategy" },
    ],
    // How a trading day works, shown under the features.
    how: [
      ["Entries", "Small entries spread from 9:20 AM to 2:45 PM"],
      ["Hedge", "Protective option bought before each short option is sold"],
      ["Stop loss", "Set in advance on every short option, placed automatically"],
      ["Exit", "All short positions closed before the market closes"],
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

  // Second card on the Quant Strategies page. Its numbers stay hidden until a visitor accepts the notice.
  stocksV4: {
    eyebrow: "02 · NSE stocks",
    name: "Intraday Stock System",
    text: "A rules-based intraday system on NSE stocks. A scanner picks the stock, the direction, the stop-loss and the target at fixed times through the day.",
    features: [
      { icon: "bars", strong: "NSE stocks", text: "· Buy or sell" },
      { icon: "sun", strong: "", text: "Pure Intraday · No overnight risk" },
      { icon: "shield", strong: "", text: "Same fixed risk on every entry" },
    ],
    how: [
      ["Entries", "Up to 12 a day: 9:20 AM, 9:30 AM, then every 30 minutes to 2:30 PM"],
      ["Risk", "Quantity set so every stop-loss loses the same fixed amount"],
      ["Repeats", "The same stock can be picked again later, with its own stop-loss"],
      ["Exit", "Stop-loss, target, or everything closed at 3:20 PM"],
    ],
    sideLabel: "System record",
    sideNote: "Simulated trades · shown after a regulatory notice",
    facts: [["Entries a day", "Up to 12"], ["Square-off", "3:20 PM"]],
    hidden: ["Net result", "Profit factor", "Max DD"],
    cta: "View the record",
    more: "intraday-stocks",
  },

  academy: {
    // Animation beside the Academy heading ("probability" = bell-curve engine). Set to "" to hide.
    visual: "probability",
    // "Your mentor" card under the course card. Set to null to hide.
    mentor: {
      photo: "assets/team/ruchin-academy.jpg",
      label: "Your mentor",
      name: "Learn directly from Ruchin Tejawat",
      text: "Every session is taught by the person who designed and trades the flagship strategy. You learn the same statistical framework, with past trades as examples.",
      points: ["Alumnus — IIT Kanpur", "Former Research Associate — IIM Udaipur", "15 years in live markets"],
      cta: "Meet the team",
    },
    visualCaption: "Every trade is one draw from a distribution. Watch the law of large numbers build the bell curve: about 68% of outcomes land within ±1σ and 95% within ±2σ.",
    overviewTitle: "Overview",
    overviewText: "Free webinars, live classes and a recorded course on the statistics behind options trading.",
    topicsTitle: "What you will learn",        // the list comes from the curriculum modules below
    overviewCta: "See the next free webinar", overviewCta2: "See live classes",
    pickTitle: "Choose how you want to learn",
    recordedTitle: "Courses",
    recordedText: "Recorded, so you can learn at your own pace.",
    badge: "Proption Academy",
    titleA: "Learn options from",
    titleB: "the people who trade them.",
    tag: "Flagship · Beginner to Advanced",
    name: "Statistical Options Trading Program",
    text: "A structured, statistics-first program built for serious traders who want to move beyond guesswork. Learn the exact framework — probability, volatility, Greeks, position sizing and disciplined risk management — that runs our live flagship strategy.",
    features: [
      { icon: "play", strong: "Recorded", text: "· at your own pace" },
      { icon: "users", strong: "", text: "Community for doubts" },
      { icon: "shield", strong: "", text: "Taught by the strategy's designer" },
    ],
    fee: "",            // leave empty to hide the fee; e.g. "₹20,000"
    feeNote: "",        // e.g. "+ GST · one-time"
    details: [
      ["Modules", "6"],
      ["Level", "Basics → Advanced"],
      ["Mode", "Online · Recorded"],
    ],
    // ─── "View Curriculum" pop-up ───────────────────────────────────────
    curriculum: {
      title: "Statistical Options Trading Program",
      subtitle: "Basics to Advanced · 6 Modules",
      facts: [
        ["Modules", "6"],
        ["Level", "Basics → Advanced"],
        ["Format", "Recorded"],
      ],
      benefits: [
        "Recorded sessions with Ruchin Tejawat",
        "Past trade examples, at least 30 days old",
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
      // Shown when the curriculum is opened from a paid live session
      liveNote: "This live class covers all 6 modules of our Statistical Options Trading Program.",
      enrollLabel: "Enroll Now",
      enrollLink: "https://superprofile.bio/course/a46d738e-80c2-464f-8db3-c65ad39a0d3c",
    },
    cta: "View Curriculum",
  },

  // ─── Live sessions, shown on the Academy page (proption.in/academy) ──
  // The sessions themselves come from the private "Learn" Google Sheet (see README).
  learn: {
    webinars: {
      title: "Webinars", more: "More webinars", past: "Past webinars",
      text: "Free live sessions, one topic at a time. Register here, and your personal page and email will take you into the session.",
      empty: "No webinar is scheduled right now. Message us on WhatsApp and we will tell you when the next one opens.",
      ask: "Hi, please tell me when your next webinar is scheduled.",
    },
    classes: {
      title: "Live classes", more: "More live classes", past: "Past batches",
      text: "The full program, taught live in small batches.",
      empty: "No live batch is scheduled right now. Message us on WhatsApp and we will tell you when the next one opens.",
      ask: "Hi, please tell me when your next live batch starts.",
    },
    priceNote: "including GST",
    // Razorpay payment page for paid live batches. Used while online checkout (API keys) is not set up.
    // Students pay there; then add them in the Registrations tab and the script emails their link.
    payLink: "https://rzp.io/rzp/StatisticalOptionsTrading",
    payNote: "After paying, please send a screenshot of your payment on WhatsApp to +91 93214 74231 so that we can book your seat.",
    batchText: "Shared as the batch goes on. One link works for every class.",
    scheduleNote: "One link works for every class.",   // shown under the class dates, once more than one is in the sheet
    // Who teaches. The first person is used when "Taught by" is empty in the Sessions tab.
    // To use another person listed here, type their name in "Taught by". For a guest, also fill in "About the teacher".
    teachers: [
      { name: "Ruchin Tejawat", photo: "assets/team/ruchin.jpg", thumb: "assets/team/ruchin-academy.jpg", role: "Founder, Proption Fintech",   // thumb: photo used in drawn thumbnails
        intro: "IIT Kanpur alumnus and former Research Associate at IIM Udaipur, with 15 years in live markets. He designs and trades rules-based options systems." },
      { name: "Kishore Kumar", photo: "assets/team/kishore-kumar.jpg", role: "Senior Software Engineer, Proption Fintech",
        intro: "Over 15 years of building automated trading systems, with earlier work at Wipro and Honeywell. He specialises in broker APIs and trade execution." },
    ],
    note: "Sessions are for education only. Examples use market data that is at least 30 days old. We do not give buy or sell recommendations, and nothing taught here is investment advice. Options trading carries a high risk of loss.",
  },

  // ─── "About" pop-up (opens from the About link in the menu and footer) ──
  // To add a photo: put the image in assets/team/ and set photo: "assets/team/name.jpg"
  // About Us page: the text is in about.html; the team is here.
  about: {
    // Photos: square pictures in assets/team, used by the website and the brochure.
    // To replace one, upload it under a NEW file name and change the name here, so browsers do not show the old one.
    // Order here = order on the site. Everyone is shown the same size.
    team: [
      {
        name: "Ruchin Tejawat", exp: "15 years of experience",
        role: "Real-Time Trading Strategist | Quant Research", photo: "assets/team/ruchin.jpg",
        points: ["Alumnus — IIT Kanpur", "Former Research Associate — IIM Udaipur", "Statistical Designing of Options Trading Systems", "Managing Different Risk Profiles"],
        bio: "An IIT Kanpur alumnus and former Research Associate at IIM Udaipur, Ruchin combines academic rigor with 15 years of live-market experience. His expertise lies in the statistical design of options trading systems, dynamic risk profiling, and translating quantitative research into real-time execution.",
      },
      {
        name: "Kishore Kumar", exp: "15+ years of experience",
        role: "Senior Software Engineer | Trading Systems & Infrastructure", photo: "assets/team/kishore-kumar.jpg",
        points: ["Ex — Wipro / Honeywell", "Deep experience with broker APIs", "Designed distributed algo execution", "Strong DevOps exposure"],
        bio: "Kishore brings over 15 years of deep hands-on experience in designing, building, and maintaining automated trading infrastructure. Having worked at global technology leaders like Wipro and Honeywell, he specializes in broker API integrations, distributed algorithmic execution engines, and robust DevOps practices that keep mission-critical trading systems running 24/7.",
      },
    ],
  },

  // ─── "Research" page (research.html → proption.in/research) ─────────
  // The live record is in the Performance section of the home page.
  system: {
    badge: "Research",
    title: "Inside the Proption Quant Intraday System",
    text: "How we price an option, how a position is built, and the limits that control risk.",
    // The six steps of the model
    flow: [
      ["Read the market", "Index, synthetic future, VIX, time left and the option chain"],
      ["Scale volatility", "VIX adjusted to the time left until expiry"],
      ["Build the curve", "A probability for every closing level"],
      ["Price each strike", "Probability times payoff, added up"],
      ["Measure the gap", "Market price against model price"],
      ["Check the risk", "Hedges, stops and the worst case"],
    ],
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
      ["About Us", "about"], ["Quant Strategies", "strategies"], ["Statistical Quant System", "statistical-quant-system"], ["Intraday Stock System", "intraday-stocks"], ["Research", "research"],
      ["Academy", "academy"], ["Free Tools", "tools"], ["Option Chain", "option-chain"], ["Market Statistics", "research#market-stats"], ["Contact", "legal/contact.html"],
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
