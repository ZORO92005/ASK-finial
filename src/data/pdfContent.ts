// Structured content sourced strictly from:
// "WEBSITE STRATEGY & BUILD DOCUMENTATION — A premium website blueprint for your firm" (18 December 2026)

export const DOC_META = {
  eyebrow: 'Website Strategy & Build Documentation',
  title: 'A premium website blueprint for your firm',
  subtitle:
    'A structured guide to the sitemap, page hierarchy, content, user journeys, visual direction and implementation requirements.',
  referenceWebsite: 'Telha Clarke — telhaclarke.com.au',
  documentPurpose:
    'Use this document as the planning brief for a designer, developer, content writer and photography team. It describes a recommended adaptation, not a pixel-for-pixel copy.',
  prepared: '18 December 2026',
  status: 'Initial strategic specification — firm details to be confirmed',
};

export const EXECUTIVE_SUMMARY = {
  index: '01',
  title: 'Executive summary',
  paragraphs: [
    'The reference website presents an architecture and design practice through a restrained editorial experience: strong project photography, minimal navigation, generous whitespace, clear typography and dedicated pages for work, studio, process and contact.',
    "The recommended website should borrow these design principles while expressing your firm's own services, credentials, voice and portfolio. The objective is not simply to look similar. The website must help the right visitor understand what the firm does, assess the quality of its work and make a relevant enquiry.",
  ],
  objectives: [
    {
      label: 'Positioning',
      text: "Communicate the firm's specialism, point of view and geographic market quickly.",
    },
    {
      label: 'Proof',
      text: 'Use selected projects and detailed case studies to demonstrate capability rather than relying on broad claims.',
    },
    {
      label: 'Conversion',
      text: 'Make it easy for a prospective client, collaborator or candidate to contact the firm.',
    },
    {
      label: 'Trust',
      text: 'Present the people, process, qualifications and project information that reduce perceived risk.',
    },
  ],
  adaptationRule:
    'The reference is an architecture/interior design practice. If your firm operates in another industry, retain the overall information architecture but replace architecture-specific language, project fields, services and proof points. Do not publish services, awards, credentials or project outcomes that the firm cannot substantiate.',
};

export const SITEMAP_ROWS = [
  {
    area: 'Home',
    purpose: 'Introduce the firm and direct visitors to key content',
    coreContent: 'Hero, firm introduction, services, selected work, approach, process, team/credibility, CTA',
    route: '/',
  },
  {
    area: 'Work',
    purpose: 'Show the breadth and quality of completed or active work',
    coreContent: 'Project filters, portfolio grid/list, project cards',
    route: '/projects',
  },
  {
    area: 'Project detail (template)',
    purpose: 'Explain each project as a case study',
    coreContent: 'Overview, brief, challenge, response, imagery, facts, credits, next project',
    route: '/projects',
  },
  {
    area: 'Studio',
    purpose: 'Explain who the firm is and why it can be trusted',
    coreContent: 'About, story, leadership, team, values, awards/press where applicable',
    route: '/about',
  },
  {
    area: 'Process',
    purpose: 'Explain how a client engagement works',
    coreContent: 'Stages, deliverables, responsibilities, collaboration and quality controls',
    route: '/architecture',
  },
  {
    area: 'Contact',
    purpose: 'Turn interest into a qualified enquiry',
    coreContent: 'Contact details, enquiry form, location, social links',
    route: '/contact',
  },
  {
    area: 'Legal / utility',
    purpose: 'Support trust, compliance and usability',
    coreContent: 'Privacy policy, terms where applicable, accessibility statement if adopted, 404 page',
    route: '/contact',
  },
];

export const HOMEPAGE_SECTIONS = [
  { order: '01', section: 'Header', communicates: 'Where visitors are and how to navigate', required: 'Logo, Work, Studio, Process, Contact; responsive menu; sticky or transparent treatment as appropriate.' },
  { order: '02', section: 'Hero', communicates: 'Who the firm is and its positioning', required: 'Strong authentic image/video, concise headline, one supporting sentence, optional location/specialism and scroll cue. Avoid a paragraph-heavy hero.' },
  { order: '03', section: 'Studio introduction', communicates: 'What the firm does and who it serves', required: 'Short introduction, base/location, core disciplines, differentiator and link to Studio.' },
  { order: '04', section: 'Services', communicates: 'What a client can engage the firm to do', required: 'Only real service lines; short descriptions; links to service detail or relevant projects.' },
  { order: '05', section: 'Selected work', communicates: 'Evidence of capability', required: '4–8 strong projects, image, title, type, location, year/status and link to case study. Link to full Work page.' },
  { order: '06', section: 'Values / philosophy', communicates: 'What principles guide decisions', required: "Three or four specific values with short explanations. Avoid generic claims such as 'passionate about excellence'." },
  { order: '07', section: 'Design / delivery approach', communicates: 'How the firm thinks and makes decisions', required: 'Short narrative supported by process imagery, sketches, models or material details.' },
  { order: '08', section: 'Process preview', communicates: 'What working with the firm looks like', required: 'A short sequence of stages and link to the full Process page.' },
  { order: '09', section: 'Team / leadership', communicates: 'Who is accountable for the work', required: 'Real portraits, names, roles and concise biographies. Keep this proportionate to the actual team.' },
  { order: '10', section: 'Recognition / proof', communicates: 'Why the firm is credible', required: 'Verified awards, publications, registrations, testimonials or partner credentials. Omit the section if there is no genuine evidence.' },
  { order: '11', section: 'Contact CTA', communicates: 'What the visitor should do next', required: 'Direct invitation, concise supporting text and a prominent link to Contact.' },
  { order: '12', section: 'Footer', communicates: 'How to find and follow the firm', required: 'Contact details, address, social links, secondary navigation, legal links and copyright.' },
];

export const HOMEPAGE_RULES = [
  'Lead with a clear positioning statement, not a vague slogan.',
  'Use real project imagery wherever possible. Clearly label concept, visualisation, work-in-progress and completed work.',
  'Keep the homepage selective. Detailed explanations belong on the relevant inner pages.',
  'Repeat a clear contact route at appropriate points without turning every section into a sales pitch.',
  'Use consistent project metadata so visitors can compare projects quickly.',
];

export const WORK_STRUCTURE = [
  { label: 'Page introduction', text: "Title such as 'Selected Work' and a short description of the firm's portfolio." },
  { label: 'Category filters', text: "Use only categories that match the firm's actual work (for example Residential, Commercial, Hospitality, Interiors or Institutional)." },
  { label: 'Portfolio display', text: 'Image-led grid with consistent card proportions and clear titles. A grid/list toggle is optional, not essential.' },
  { label: 'Project metadata', text: 'Project type, location, year and status, where useful.' },
  { label: 'Pagination or load more', text: 'Use when the portfolio becomes large; avoid loading dozens of high-resolution images at once.' },
];

export const PROJECT_TEMPLATE_SECTIONS = [
  { order: '01', section: 'Project hero', purpose: 'Project title, lead image and concise descriptor.', image: '/assets/cinema/hero-cantilever-pool.webp' },
  { order: '02', section: 'Project facts', purpose: 'Location, year, project type, area/scale if publishable, status and firm role.', image: '/assets/projects/gautham-residence.webp' },
  { order: '03', section: 'Overview / brief', purpose: 'Client need, context and project scope.', image: '/assets/d5/d5-oval-courtyard.webp' },
  { order: '04', section: 'Challenge', purpose: 'The key constraints or problem the project needed to solve.', image: '/assets/d5/d5-night-pool.webp' },
  { order: '05', section: 'Concept / response', purpose: 'The design or professional approach and the reasoning behind it.', image: '/assets/d5/d5-curvilinear-soffit.webp' },
  { order: '06', section: 'Outcome', purpose: 'What was delivered and any measurable result that can be verified.', image: '/assets/projects/cannes-sunset.webp' },
  { order: '07', section: 'Gallery', purpose: 'Curated completed-project photographs, drawings, details or process imagery.', image: '/assets/panoramas/courtyard-terrace.webp' },
  { order: '08', section: 'Credits', purpose: 'Client, consultants, collaborators, photographer and project team as appropriate.', image: '/assets/d5/d5-radial-living.webp' },
  { order: '09', section: 'Related / next project', purpose: 'A route to another relevant case study.', image: '/assets/projects/ncube-villa.webp' },
  { order: '10', section: 'Enquiry CTA', purpose: 'Invite visitors to discuss a comparable project.', image: '/assets/cinema/hero-crimson-terrace.webp' },
];

export const STUDIO_SECTIONS = [
  { order: '01', section: 'Studio hero', include: 'A concise positioning statement and a strong studio/project image.' },
  { order: '02', section: 'About the firm', include: 'Established date if relevant, location, disciplines, client types and geographic reach.' },
  { order: '03', section: 'Origin / story', include: 'Why the firm was founded and how its focus has developed.' },
  { order: '04', section: 'Leadership', include: 'Founder/principal/directors, roles and concise relevant biographies.' },
  { order: '05', section: 'Team', include: 'Real team members and responsibilities; update when staffing changes.' },
  { order: '06', section: 'Values', include: 'Three or four principles expressed in practical terms.' },
  { order: '07', section: 'Recognition', include: 'Verified awards, publications, memberships, registrations and certifications.' },
  { order: '08', section: 'CTA', include: 'Contact or explore selected work.' },
];

export const PROCESS_STAGES = [
  {
    stage: '01 Discovery',
    whatHappens: 'Understand objectives, users, site/context, constraints, budget and timing.',
    outputs: 'Brief, initial scope, feasibility questions.',
    media: '/assets/floorplans/indore-ground-floor.svg',
    isSvg: true,
  },
  {
    stage: '02 Research & concept',
    whatHappens: 'Review context, requirements, options and design direction.',
    outputs: 'Research, concept options, early diagrams.',
    media: '/assets/d5/d5-twilight-skylight.webp',
    isSvg: false,
  },
  {
    stage: '03 Design development',
    whatHappens: 'Develop the selected direction and coordinate key inputs.',
    outputs: 'Developed design, material/technical direction.',
    media: '/assets/d5/d5-radial-living.webp',
    isSvg: false,
  },
  {
    stage: '04 Documentation',
    whatHappens: 'Prepare agreed drawings, specifications and submissions.',
    outputs: 'Drawings, schedules, specifications, submission documents.',
    media: '/assets/floorplans/atelier-penthouse-plan.svg',
    isSvg: true,
  },
  {
    stage: '05 Delivery / coordination',
    whatHappens: 'Coordinate with consultants, suppliers or contractors within the agreed appointment.',
    outputs: 'Responses, coordination records, site input where contracted.',
    media: '/assets/d5/d5-oval-courtyard.webp',
    isSvg: false,
  },
  {
    stage: '06 Completion',
    whatHappens: 'Review agreed deliverables and close out the engagement.',
    outputs: 'Handover information, close-out items.',
    media: '/assets/panoramas/courtyard-terrace.webp',
    isSvg: false,
  },
];

export const CONTACT_PAGE_ORDER = [
  'Contact headline and a short invitation.',
  'Business email and telephone number, with working links.',
  'Office address and map only if visitors can actually attend the location.',
  'Enquiry form with a clear submit action and privacy notice.',
  'Relevant social profiles and footer.',
];

export const CONTACT_FORM_FIELDS = [
  { field: 'Full name', guidance: 'Required' },
  { field: 'Email', guidance: 'Required; validate format' },
  { field: 'Phone', guidance: 'Optional unless needed for the enquiry process' },
  { field: 'Organisation', guidance: 'Optional' },
  { field: 'Enquiry type / service', guidance: 'Dropdown based on real services' },
  { field: 'Project location', guidance: 'Useful for location-dependent work' },
  { field: 'Budget / timeframe', guidance: "Optional; explain why requested and allow 'not sure'" },
  { field: 'Message', guidance: 'Required; provide enough room for context' },
  { field: 'File upload', guidance: 'Optional; set file types and size limits' },
];

export const VISUAL_PALETTE = [
  { role: 'Warm white', hex: '#F4F2ED', usage: 'Main page background' },
  { role: 'Stone', hex: '#D9D5CD', usage: 'Subtle panels and separators' },
  { role: 'Muted grey', hex: '#77746E', usage: 'Secondary text and metadata' },
  { role: 'Charcoal', hex: '#242421', usage: 'Primary text, footer and contrast' },
];

export const USER_JOURNEYS = [
  { intent: 'Assess capability', journey: 'Home → Selected Work → Project detail → Contact', measure: 'Relevant enquiry submitted' },
  { intent: 'Understand services', journey: 'Home → Services / Studio → Process → Contact', measure: 'Service enquiry or meeting request' },
  { intent: 'Check credibility', journey: 'Home → Studio → Team / Recognition → Work', measure: 'Visitor proceeds to contact' },
  { intent: 'Find contact details', journey: 'Header/Footer → Contact', measure: 'Email, call or form submission' },
];

export const TECHNICAL_REQUIREMENTS = {
  responsive: [
    'Design and test at mobile, tablet and desktop widths; do not simply shrink the desktop layout.',
    'Use a mobile navigation pattern with a clear open/close state and keyboard support.',
    'Ensure project cards, filters and forms work with touch input.',
    'Check image crops at narrow widths so important project details are not cut off.',
  ],
  accessibility: [
    'Use semantic page structure and logical heading order.',
    'Ensure keyboard access, visible focus indicators and labelled form fields.',
    'Provide sufficient text/background contrast and do not rely on colour alone to communicate state.',
    'Give meaningful images useful alternative text.',
    'Use descriptive link names and accessible error/success messages.',
    'Test with keyboard navigation and at least one screen reader.',
  ],
  performance: [
    'Optimise image dimensions, compression and responsive delivery; lazy-load below-the-fold images.',
    'Avoid unnecessary third-party scripts and oversized animation libraries.',
    'Set unique page titles, meta descriptions, canonical URLs and social sharing metadata.',
    'Use descriptive, stable URL slugs (for example /work/project-name/).',
    'Add structured data only where accurate and appropriate; keep the sitemap and robots directives correct.',
    'Set up analytics and conversion tracking with appropriate consent and privacy controls.',
  ],
  security: [
    'Use HTTPS, secure form handling, spam protection and software/plugin updates.',
    'Limit admin access and use strong authentication.',
    'Back up the site and test restoration, not just backup creation.',
    'Document who owns domain, hosting, CMS, analytics and form delivery.',
    'Establish a process for updating projects, staff profiles, contact details and legal policies.',
  ],
};

export const ASSET_CHECKLIST = [
  { item: 'Firm name, logo and brand guidelines', owner: 'Firm', status: 'Pending' },
  { item: 'Positioning statement and company description', owner: 'Firm / writer', status: 'Pending' },
  { item: 'Service descriptions and scope boundaries', owner: 'Firm', status: 'Pending' },
  { item: 'Project list, facts and project roles', owner: 'Firm', status: 'Pending' },
  { item: 'Project photography and image permissions', owner: 'Firm / photographer', status: 'Pending' },
  { item: 'Project descriptions, challenges and outcomes', owner: 'Firm / writer', status: 'Pending' },
  { item: 'Founder and team names, roles, biographies, portraits', owner: 'Firm', status: 'Pending' },
  { item: 'Awards, press, memberships and credentials with evidence', owner: 'Firm', status: 'Pending' },
  { item: 'Business email, phone, address and social URLs', owner: 'Firm', status: 'Pending' },
  { item: 'Privacy policy and any required legal text', owner: 'Firm / legal adviser', status: 'Pending' },
  { item: 'Website domain, hosting and CMS access', owner: 'Firm / developer', status: 'Pending' },
];

export const BUILD_PHASES = [
  { phase: '1. Discovery', work: 'Confirm business goals, audience, services, differentiators, content and technical constraints.', criteria: 'Approved brief and sitemap.' },
  { phase: '2. Content & assets', work: 'Gather project facts, copy, photography, biographies, credentials and legal content.', criteria: 'Content inventory complete; rights confirmed.' },
  { phase: '3. UX / wireframes', work: 'Create page layouts and responsive behaviour before visual styling.', criteria: 'Desktop and mobile wireframes approved.' },
  { phase: '4. Visual design', work: 'Define typography, colours, spacing, image treatment and components.', criteria: 'Design system and page designs approved.' },
  { phase: '5. Development', work: 'Build templates, CMS, portfolio, forms, navigation and responsive layouts.', criteria: 'Feature-complete staging website.' },
  { phase: '6. QA', work: 'Test content, links, forms, mobile, accessibility, performance, SEO and security.', criteria: 'Issues resolved or documented and accepted.' },
  { phase: '7. Launch', work: 'Configure domain, redirects, analytics, backups and indexing.', criteria: 'Production site verified.' },
  { phase: '8. Ongoing care', work: 'Update projects, review analytics, patch software and refresh content.', criteria: 'Named owner and maintenance schedule.' },
];

export const PRIORITISATION = [
  { priority: 'Must have', items: 'Home, Work, project detail template, Studio, Contact, responsive navigation, working form, privacy information, analytics basics', reason: 'Core identity, proof and enquiry path.' },
  { priority: 'Should have', items: 'Process page, service detail content, team profiles, project filters, SEO refinements, performance monitoring', reason: 'Improves understanding, trust and discovery.' },
  { priority: 'Later / optional', items: 'Press archive, careers, journal, newsletter, advanced animation, multilingual support', reason: 'Add only when there is a clear audience or operational need.' },
];

export const DO_NOT_COPY = [
  'Do not copy wording or branding. Create original copy, identity, page titles and visual assets.',
  'Do not invent portfolio depth. A small number of well-documented projects is stronger than a large collection of thin entries.',
  'Do not publish unverified claims. Awards, credentials, sustainability claims, project outcomes and client logos need evidence and permission.',
  'Do not add every possible section. Team, awards, press and services should reflect real content and business goals.',
  'Do not prioritise visual effects over usability. A premium-looking site that loads slowly or hides contact information is not a successful site.',
];

export const DECISIONS_REQUIRED = [
  'Firm name, industry, location and target markets.',
  'Primary client types and the action the website should generate.',
  'Exact services offered and services explicitly excluded.',
  'Project inventory, publication permissions and available photography.',
  'Founder/team details and approved biographies.',
  'Verified credentials, awards, press and testimonials, if any.',
  'Preferred brand direction and any existing identity guidelines.',
  'Preferred CMS/hosting, budget, launch target and internal content owner.',
];
