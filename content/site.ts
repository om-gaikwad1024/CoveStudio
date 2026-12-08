// ─────────────────────────────────────────────────────────────────────────────
//  COVE STUDIO — every word, link and project on the site lives in this file.
//
//  Edit anything here and the whole site follows (every page is rebuilt from
//  it; in `npm run dev` the server restarts and the page reloads by itself).
//
//  Lines marked  REPLACE  hold placeholders that should become your real
//  details before launch. Everything else is finished copy you can keep or
//  rewrite.
//
//  Images: paths are under /public (e.g. "/img/stills/still-03.webp"). Each
//  still has a small twin ("-sm") used on phones automatically.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * A film: one YouTube video on the site. The admin panel (/admin) edits these
 * live; the lists below are only what the site shows before the first save
 * there (and if the live list can't be reached).
 */
export interface Film {
  /** short id (letters, numbers, dashes) */
  id: string
  /** the YouTube link (any form: youtu.be/…, youtube.com/watch?v=…, youtube.com/shorts/…), or "" */
  url: string
  title: string
  /** the kind of client, or the client's name once you can share it */
  client: string
  category: "Campaign" | "Brand" | "Reels" | "Social" | "Web"
  year: string
  /** "tall" for a Short (9:16), "wide" for a normal video (16:9) */
  shape: "tall" | "wide"
  /** "" for YouTube's own thumbnail, a still ("/img/stills/still-03.webp"), or an uploaded image */
  thumb: string
}

export interface Service {
  title: string
  /** one line for the home index */
  line: string
  /** a short paragraph for the Studio page */
  text: string
  deliverables: string[]
  image: string
}

export const site = {
  // ── brand ──────────────────────────────────────────────────────────────────
  brand: {
    name: "Cove Studio",
    tagline: "Creating with character.",
    /** used for the page titles: "Work — Cove Studio" */
    titleSuffix: "Cove Studio",
    url: "https://covestudio.vercel.app", // REPLACE with your domain once you have it
    description:
      "Cove Studio is a marketing studio for modern brands: brand identity, websites, content creation, reels and social media management, made in each brand's own voice.",
    ogImage: "/img/og.jpg",
  },

  // ── navigation ─────────────────────────────────────────────────────────────
  nav: [
    { label: "Work", href: "/work" },
    { label: "Studio", href: "/studio" },
    { label: "Contact", href: "/contact" },
  ],
  /** the pill at the end of the inner pages' header */
  navCta: { label: "Let's talk", href: "/contact" },

  // ── contact details (used in the footer, the contact page and the form) ───
  contact: {
    email: "hello@covestudio.com", // REPLACE with your inbox
    phone: "", // REPLACE (optional, e.g. "+91 98765 43210"); leave "" to hide it
    city: "India", // REPLACE with your city
    /** your clock, shown live in the footer: an IANA zone name */
    timezone: "Asia/Kolkata", // REPLACE if you are elsewhere
    hours: "Mon–Sat, 10:00–19:00",
    socials: [
      // REPLACE the handles with yours; remove any you don't use
      { label: "Instagram", href: "https://www.instagram.com/covestudio" },
      { label: "YouTube", href: "https://www.youtube.com/@covestudio" },
    ],
  },

  // ── home: hero ─────────────────────────────────────────────────────────────
  hero: {
    scrollHint: "Scroll to experience",
    services: ["Brand identity", "Websites", "Content & reels", "Social management"],
  },

  // ── home: the Works section ────────────────────────────────────────────────
  works: {
    /** the two big words (the A, S and O are drawn as pixel letters) */
    heading: ["MARKETING", "STUDIO"] as [string, string],
    blurb: "Brands, websites and content that sound like you. Strategy, design and production under one roof.",
    tag: "Marketing studio — est. with character",
    barLinks: [
      { label: "Projects", href: "/work" },
      { label: "Services", href: "/studio#services" },
      { label: "Studio", href: "/studio" },
    ],
    barContact: { label: "Contact", href: "/contact" },
    selectedLabel: "Selected Projects",
    allLabel: "All Projects",
  },

  // ── home: after the cards ──────────────────────────────────────────────────
  manifesto: {
    label: "The studio",
    /**
     * The big statement. Words light up as you scroll. `[img:N]` drops in a
     * small rounded picture (still N from /img/stills) between the words.
     */
    text: "We make brands people [img:3] remember. Identity, websites, films and the daily feed [img:8] — built in your voice, not ours, and made to be impossible to ignore [img:1].",
    link: { label: "Inside the studio", href: "/studio" },
  },

  servicesIntro: {
    label: "What we do",
    heading: "Five things, done properly.",
  },

  services: [
    {
      title: "Brand identity",
      line: "Names, marks, systems and voice.",
      text: "We find what is true about you and give it a shape: a mark, a type system, colour, motion and a voice that holds together from a business card to a billboard.",
      deliverables: ["Strategy & positioning", "Logo & identity system", "Tone of voice", "Brand guidelines"],
      image: "/img/stills/still-01.webp",
    },
    {
      title: "Websites",
      line: "Sites that feel like the brand.",
      text: "Design and development in one team. Fast, accessible, animated where it earns it and easy for you to update — this site is one of ours.",
      deliverables: ["UX & art direction", "Design systems", "Development", "Performance & SEO"],
      image: "/img/stills/still-12.webp",
    },
    {
      title: "Content production",
      line: "Photo, film and 3D, end to end.",
      text: "From the idea to the final grade: concepts, shoots, 3D and motion that give your brand a look nobody else has.",
      deliverables: ["Concept & scripting", "Photo & film shoots", "3D & motion design", "Post-production"],
      image: "/img/stills/still-05.webp",
    },
    {
      title: "Reels & editing",
      line: "Short-form that stops the thumb.",
      text: "Hooks in the first second, rhythm to the last frame. Reels and shorts cut for each platform and built to be watched twice.",
      deliverables: ["Reels & shorts", "Editing & sound design", "Captions & graphics", "Series formats"],
      image: "/img/stills/still-08.webp",
    },
    {
      title: "Social management",
      line: "A feed that keeps its promise.",
      text: "Planning, publishing and community, every week. We run your channels like a newsroom and report on what actually moves the needle.",
      deliverables: ["Content calendar", "Publishing & community", "Paid social", "Monthly reporting"],
      image: "/img/stills/still-11.webp",
    },
  ] as Service[],

  /** Numbers — REPLACE with your real figures (they count up on the page). */
  stats: [
    { value: 33, suffix: "", label: "Projects delivered" },
    { value: 5, suffix: "", label: "Disciplines in-house" },
    { value: 24, suffix: "h", label: "Reply time" },
    { value: 100, suffix: "%", label: "Made in your voice" },
  ],

  /** Industries we have told stories for — the moving band on the home page. */
  industries: ["Automotive", "Grooming", "Healthcare", "Fashion", "Creators", "Real estate", "Retail", "Food & drink"],

  process: {
    label: "How we work",
    heading: "From first call to final cut.",
    steps: [
      { title: "Listen", text: "A working session to understand the business, the audience and what success looks like. No templates." },
      { title: "Shape", text: "Strategy and direction you can see: moodboards, scripts, prototypes. You sign off before anything is made." },
      { title: "Make", text: "Design, shoot, build and edit in one team, with weekly check-ins and nothing lost in hand-offs." },
      { title: "Grow", text: "Launch, publish, measure and refine. The work keeps working after it ships." },
    ],
  },

  /**
   * Quotes from clients. Shown only when there is at least one — add real
   * ones only, e.g.
   *   { quote: "…", name: "Priya S.", role: "Founder, Example Co." },
   */
  testimonials: [] as { quote: string; name: string; role: string }[],

  cta: {
    label: "Start a project",
    heading: "Let's make something with character.",
    button: "Let's talk",
    href: "/contact",
  },

  footer: {
    note: "Marketing studio for modern brands.",
    legal: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
    copyright: "Cove Studio",
  },

  // ── films: the home page's five cards and the Work page ──────────────────
  // Managed live from the admin panel (/admin, or the secret entry in the
  // contact form). These are the starting lists, used until the first save.
  films: {
    cards: [
      { id: "impossible-to-ignore", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "Impossible to Ignore", client: "Automotive", category: "Campaign", year: "2026", shape: "tall", thumb: "" },
      { id: "every-profession", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "Every Profession Has a Story", client: "Grooming", category: "Brand", year: "2026", shape: "tall", thumb: "" },
      { id: "lets-tell-yours", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "Let's Tell Yours", client: "Creator", category: "Reels", year: "2026", shape: "tall", thumb: "" },
      { id: "the-checkup", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "The Check-up", client: "Healthcare", category: "Social", year: "2025", shape: "tall", thumb: "" },
      { id: "get-seen", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "Get Seen. Get Remembered.", client: "Retail", category: "Campaign", year: "2025", shape: "tall", thumb: "" },
    ] as Film[],
    work: [
      { id: "impossible-to-ignore-w", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "Impossible to Ignore", client: "Automotive", category: "Campaign", year: "2026", shape: "tall", thumb: "" },
      { id: "every-profession-w", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "Every Profession Has a Story", client: "Grooming", category: "Brand", year: "2026", shape: "tall", thumb: "" },
      { id: "lets-tell-yours-w", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "Let's Tell Yours", client: "Creator", category: "Reels", year: "2026", shape: "tall", thumb: "" },
      { id: "the-checkup-w", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "The Check-up", client: "Healthcare", category: "Social", year: "2025", shape: "tall", thumb: "" },
      { id: "get-seen-w", url: "https://youtube.com/shorts/WKvAsz3RoRE", title: "Get Seen. Get Remembered.", client: "Retail", category: "Campaign", year: "2025", shape: "tall", thumb: "" },
      { id: "turn-heads", url: "", title: "Who Says Only Cars Turn Heads", client: "Automotive", category: "Reels", year: "2025", shape: "wide", thumb: "/img/stills/still-02.webp" },
      { id: "colour-study", url: "", title: "Colour Study", client: "Studio", category: "Brand", year: "2025", shape: "wide", thumb: "/img/stills/still-03.webp" },
      { id: "bloom", url: "", title: "Bloom", client: "Studio", category: "Social", year: "2025", shape: "wide", thumb: "/img/stills/still-05.webp" },
      { id: "city-in-hand", url: "", title: "City in Hand", client: "Real estate", category: "Web", year: "2024", shape: "wide", thumb: "/img/stills/still-07.webp" },
    ] as Film[],
  },

  // ── the Work page ──────────────────────────────────────────────────────────
  workPage: {
    heading: "Work",
    intro: "Campaigns, brands, reels and websites. Every one of them in someone else's voice.",
    filtersLabel: "Filter",
    allFilter: "All",
    empty: "Nothing in this category yet.",
    watch: "Watch",
  },

  // ── the Studio page ────────────────────────────────────────────────────────
  studioPage: {
    heading: "Studio",
    statement: "A small, senior team that makes brands sound like themselves — and look like nobody else.",
    about: [
      "Cove Studio is a marketing studio for modern brands. We sit where strategy, design and production meet, so the idea you approve is the idea that ships.",
      "We work with founders and teams who care how they come across: from a first identity to a website, a film, or the feed that keeps it all alive.",
    ],
    images: ["/img/stills/still-09.webp", "/img/stills/still-07.webp", "/img/stills/still-03.webp"],
    servicesLabel: "Services",
    principlesLabel: "What we hold to",
    principles: [
      { title: "Your voice, not ours", text: "Every brand we make sounds like the people behind it. Our style shows up in the craft, never in the costume." },
      { title: "Senior hands", text: "The people you meet are the people who make the work. No hand-offs to juniors you never met." },
      { title: "Made to be used", text: "Systems, files and sites you can run without us. We document what we build." },
      { title: "Measured, then better", text: "We look at what the work did, not just how it looked, and fold it into what comes next." },
    ],
    /** team members — shown only when there is at least one */
    team: [] as { name: string; role: string; image: string }[],
  },

  // ── the Contact page ───────────────────────────────────────────────────────
  contactPage: {
    heading: "Let's talk",
    intro: "Tell us about the brand, the problem or the idea. We reply within a day.",
    form: {
      name: "Your name",
      email: "Email",
      company: "Company (optional)",
      servicesLabel: "What do you need? (optional)",
      budgetLabel: "Budget (optional)",
      budgets: ["Under ₹1L", "₹1–3L", "₹3–8L", "₹8L+", "Not sure yet"],
      message: "Tell us about your project (optional)",
      submit: "Send message",
      sending: "Sending…",
      success: "Thank you — your message is in. We'll be in touch within a day.",
      error: "That didn't go through. Please try again, or email us directly.",
      consent: "By sending this you agree to our privacy policy.",
    },
    detailsLabel: "Direct",
    faqLabel: "Questions",
    faq: [
      { q: "How soon can you start?", a: "Usually within two weeks. For launches with a fixed date, tell us the date in your first message and we'll say honestly whether we can make it." },
      { q: "Do you work with small brands?", a: "Yes — many of our favourite projects start small. We'll suggest a scope that fits where you are." },
      { q: "Can you take over our social media?", a: "Yes. We plan, produce, publish and report every month, and we can start from your existing channels or from scratch." },
      { q: "Do you work outside India?", a: "Yes. We work remotely with teams anywhere and keep calls in your working hours." },
      { q: "What does a project cost?", a: "It depends on scope. After a first call we send a clear proposal with fixed prices, not hourly guesses." },
    ],
  },

  // ── legal ──────────────────────────────────────────────────────────────────
  // REPLACE: have these reviewed for your business and jurisdiction.
  privacy: {
    heading: "Privacy",
    updated: "November 2026",
    sections: [
      { title: "What we collect", text: "When you use the contact form we receive your name, email, company (if given), the services and budget you choose and your message. We collect nothing else about you, and this site sets no tracking or advertising cookies." },
      { title: "Why", text: "Only to reply to you and, if we work together, to run the project. We never sell or share your details for marketing." },
      { title: "Embedded videos", text: "Our films are hosted on YouTube and embedded in its privacy-enhanced mode. The films on the home page start playing, muted, as you scroll to them, and a film on the Work page loads when you press play; at that point YouTube receives data about your visit." },
      { title: "How long we keep it", text: "Enquiries that don't become projects are deleted after 12 months. You can ask us to delete yours at any time." },
      { title: "Your rights", text: "You can ask what we hold about you, ask us to correct it or delete it. Write to the email address on our contact page." },
    ],
  },
  terms: {
    heading: "Terms",
    updated: "November 2026",
    sections: [
      { title: "Using this site", text: "This site shows our work and lets you contact us. You may browse and share links to it freely." },
      { title: "Our work", text: "All work shown is the property of Cove Studio or our clients and is shown with permission. Please don't reuse it without asking." },
      { title: "No offer", text: "Nothing on this site is a binding offer. Every project is agreed in its own written proposal." },
      { title: "Links", text: "We link to platforms such as YouTube and Instagram. We are not responsible for their content or policies." },
      { title: "Contact", text: "Questions about these terms? Write to the email address on our contact page." },
    ],
  },

  // ── 404 ────────────────────────────────────────────────────────────────────
  notFound: {
    heading: "Lost the plot.",
    text: "This page wandered off. The good stuff is still here.",
    links: [
      { label: "Home", href: "/" },
      { label: "See the work", href: "/work" },
      { label: "Contact", href: "/contact" },
    ],
  },

  // ── search engines and link previews, per page ────────────────────────────
  seo: {
    home: { title: "Cove Studio — Creating with character", description: "" },
    work: { title: "Work", description: "Campaigns, brands, reels and websites by Cove Studio." },
    studio: { title: "Studio", description: "A small, senior marketing studio: brand identity, websites, content, reels and social." },
    contact: { title: "Contact", description: "Start a project with Cove Studio. We reply within a day." },
    privacy: { title: "Privacy", description: "How Cove Studio handles your information." },
    terms: { title: "Terms", description: "Terms of use for the Cove Studio website." },
    notFound: { title: "Page not found", description: "This page wandered off." },
  },
}

export type Site = typeof site
