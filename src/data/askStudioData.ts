export type ProjectCategory = 'Residential' | 'Commercial' | 'Residential Complexes' | 'Bungalows';

export interface AskProject {
  slug: string;
  index: string;
  title: string;
  category: ProjectCategory;
  location: string;
  scope: string[];
  summary: string;
  visualStatus: string;
  heroImage: string;
  galleryImages: { src: string; alt: string; caption: string }[];
  floorplanSvg?: string;
  planningNotes: string;
}

export const ASK_STUDIO = {
  name: 'ASK Architectural Studio',
  shortName: 'ASK',
  tagline: 'Thoughtful Architecture. Timeless Spaces.',
  heroHeadline: 'Architecture Designed Around Life.',
  established: '2020',
  industry: 'Architecture and Design',
  locations: 'Dhar, Madhya Pradesh · Projects in Bilaspur, Chhattisgarh',
  addressPlaceholder: 'Dhar, Madhya Pradesh (Official office address to be confirmed)',
  emailPlaceholder: 'enquiry@askarchitecturalstudio.example (Official email to be confirmed)',
  phonePlaceholder: '+91 00000 00000 (Official phone number to be confirmed)',
};

export const ASK_SERVICES = [
  {
    id: 'architectural-design',
    index: '01',
    title: 'Architectural Design',
    description:
      'Comprehensive spatial design shaped around site orientation, climate response, and everyday human circulation.',
    capabilities: ['Concept massing', 'Spatial zoning', 'Envelope articulation'],
    image: '/assets/cinema/hero-sunlit-ridge.webp',
  },
  {
    id: 'residential-planning',
    index: '02',
    title: 'Residential Planning',
    description:
      'Thoughtful planning for independent homes, bungalows, and multi-storey residential complexes, including Vastu-oriented residential planning where applicable.',
    capabilities: ['Vastu-oriented layouts', 'Daylight & ventilation', 'Multi-family planning'],
    image: '/assets/projects/gautham-residence.webp',
  },
  {
    id: 'commercial-design',
    index: '03',
    title: 'Commercial Design',
    description:
      'Functional, durable commercial environments balancing operational efficiency, structural clarity, and clear street presence.',
    capabilities: ['Commercial zoning', 'Facade systems', 'Structural coordination'],
    image: '/assets/cinema/hero-cantilever-pool.webp',
  },
  {
    id: '3d-visualisation',
    index: '04',
    title: '3D Visualisation',
    description:
      'Photorealistic 3D architectural visualisation and lighting studies allowing clients to review spatial proportions and materials prior to construction.',
    capabilities: ['Exterior & interior renders', 'Day & twilight studies', 'Material previews'],
    image: '/assets/d5/d5-golden-aerial.webp',
  },
  {
    id: 'structural-planning',
    index: '05',
    title: 'Structural Planning & Design',
    description:
      'Coordinated structural planning and technical drawings integrated directly with architectural intent for safe, efficient execution.',
    capabilities: ['Structural framing layouts', 'Working drawings', 'Column & slab grids'],
    image: '/assets/d5/d5-night-pool.webp',
  },
  {
    id: 'floor-plans-elevations',
    index: '06',
    title: 'Floor Plans & 3D Elevations',
    description:
      'Clear, build-ready floor plans paired with articulated 3D elevations that express proportion, shadow lines, and material honesty.',
    capabilities: ['Detailed floor plans', '3D facade elevations', 'Dimensioned layouts'],
    image: '/assets/d5/d5-curvilinear-soffit.webp',
  },
];

export const ASK_PROJECTS: AskProject[] = [
  {
    slug: 'commercial-design-industrial-area-tifra',
    index: '01',
    title: 'Commercial Design — Industrial Area, Tifra',
    category: 'Commercial',
    location: 'Industrial Area, Tifra, Bilaspur',
    scope: ['Commercial architecture', 'Architectural and structural design'],
    summary:
      'A commercial architecture commission in Industrial Area, Tifra combining functional spatial planning with coordinated architectural and structural design.',
    visualStatus: 'Representative Architectural Visual — Replace with Project Photography',
    heroImage: '/assets/cinema/hero-cantilever-pool.webp',
    galleryImages: [
      {
        src: '/assets/d5/d5-curvilinear-soffit.webp',
        alt: 'Representative commercial facade visualization',
        caption: 'Representative exterior volume study',
      },
      {
        src: '/assets/panoramas/entrance-foyer.webp',
        alt: 'Representative commercial lobby visualization',
        caption: 'Representative circulation threshold',
      },
    ],
    planningNotes:
      'Developed around clear structural spans, efficient service access, and durable exterior framing suited to commercial operations in Tifra.',
  },
  {
    slug: 'residential-complex-new-bus-stand-tifra',
    index: '02',
    title: 'Residential Complex — New Bus Stand, Tifra',
    category: 'Residential Complexes',
    location: 'New Bus Stand, Tifra, Bilaspur',
    scope: ['Multi-storey residential design', '3D visualisation', 'Structural planning'],
    summary:
      'A multi-storey residential complex near New Bus Stand, Tifra integrating architectural planning, 3D visualisation, and structural planning.',
    visualStatus: 'Representative Architectural Visual — Replace with Project Photography',
    heroImage: '/assets/projects/terrace-cascades.webp',
    galleryImages: [
      {
        src: '/assets/d5/d5-golden-aerial.webp',
        alt: 'Representative multi-storey aerial visualization',
        caption: 'Representative multi-storey massing study',
      },
      {
        src: '/assets/d5/d5-night-pool.webp',
        alt: 'Representative twilight courtyard visualization',
        caption: 'Representative twilight lighting study',
      },
    ],
    planningNotes:
      'Focused on stacked vertical circulation, natural cross-ventilation across dwelling units, and a disciplined structural grid.',
  },
  {
    slug: 'residential-design-chilhati',
    index: '03',
    title: 'Residential Design — Chilhati',
    category: 'Residential',
    location: 'Chilhati, Bilaspur',
    scope: ['Architectural design', 'Residential planning'],
    summary:
      'A bespoke residential design in Chilhati balancing quiet architectural proportions with practical day-to-day family living.',
    visualStatus: 'Representative Architectural Visual — Replace with Project Photography',
    heroImage: '/assets/projects/gautham-residence.webp',
    galleryImages: [
      {
        src: '/assets/cinema/hero-sunlit-ridge.webp',
        alt: 'Representative residential daylight elevation',
        caption: 'Representative facade and daylight study',
      },
      {
        src: '/assets/panoramas/living-room.webp',
        alt: 'Representative residential living space',
        caption: 'Representative interior living volume',
      },
    ],
    planningNotes:
      'Organised to bring natural light into primary living zones while maintaining privacy along the street edge.',
  },
  {
    slug: 'residential-design-mahaveer-city-bilaspur',
    index: '04',
    title: 'Residential Design — Mahaveer City, Bilaspur',
    category: 'Residential',
    location: 'Mahaveer City, Bilaspur',
    scope: ['Architectural design', 'Residential planning'],
    summary:
      'A contemporary residence designed for Mahaveer City, Bilaspur, pairing clean exterior lines with functional interior zoning.',
    visualStatus: 'Representative Architectural Visual — Replace with Project Photography',
    heroImage: '/assets/projects/ncube-villa.webp',
    galleryImages: [
      {
        src: '/assets/d5/d5-oval-courtyard.webp',
        alt: 'Representative courtyard residential study',
        caption: 'Representative courtyard composition',
      },
      {
        src: '/assets/panoramas/dining-kitchen.webp',
        alt: 'Representative dining and kitchen space',
        caption: 'Representative interior dining zone',
      },
    ],
    planningNotes:
      'Planned for clear separation between social entertaining spaces and private family quarters.',
  },
  {
    slug: 'residential-design-mahima-nagar-sirgitti',
    index: '05',
    title: 'Residential Design — Mahima Nagar, Sirgitti',
    category: 'Residential',
    location: 'Mahima Nagar, Sirgitti, Bilaspur',
    scope: ['Floor plans', '3D elevations', 'Structural drawings'],
    summary:
      'A residential project in Mahima Nagar, Sirgitti delivered with detailed floor plans, 3D elevations, and coordinated structural drawings.',
    visualStatus: 'Representative Architectural Visual — Replace with Project Photography',
    heroImage: '/assets/cinema/hero-twilight-fins.webp',
    galleryImages: [
      {
        src: '/assets/d5/d5-twilight-skylight.webp',
        alt: 'Representative 3D elevation twilight study',
        caption: 'Representative 3D elevation lighting study',
      },
      {
        src: '/assets/panoramas/courtyard-terrace.webp',
        alt: 'Representative terrace space',
        caption: 'Representative upper terrace threshold',
      },
    ],
    floorplanSvg: '/assets/floorplans/indore-ground-floor.svg',
    planningNotes:
      'Includes coordinated floor plan layouts, 3D facade articulation, and structural drawing sets prepared for construction.',
  },
  {
    slug: 'residential-bungalow-nehru-nagar-mangla',
    index: '06',
    title: 'Residential Bungalow — Nehru Nagar, Mangla',
    category: 'Bungalows',
    location: 'Nehru Nagar, Mangla, Bilaspur',
    scope: ['Vastu-oriented planning', '3D elevation'],
    summary:
      'An independent residential bungalow in Nehru Nagar, Mangla developed with Vastu-oriented spatial planning and a tailored 3D elevation.',
    visualStatus: 'Representative Architectural Visual — Replace with Project Photography',
    heroImage: '/assets/projects/cannes-sunset.webp',
    galleryImages: [
      {
        src: '/assets/cinema/hero-crimson-terrace.webp',
        alt: 'Representative bungalow terrace elevation',
        caption: 'Representative sunset elevation study',
      },
      {
        src: '/assets/panoramas/master-suite.webp',
        alt: 'Representative bungalow master suite',
        caption: 'Representative interior suite study',
      },
    ],
    floorplanSvg: '/assets/floorplans/indore-first-floor.svg',
    planningNotes:
      'Room orientations, entry sequence, and natural daylighting align with Vastu-oriented residential planning principles.',
  },
  {
    slug: 'residential-design-swarnima-era-bahtrai',
    index: '07',
    title: 'Residential Design — Swarnima Era, Bahtrai',
    category: 'Residential',
    location: 'Swarnima Era, Bahtrai, Bilaspur',
    scope: ['Architectural design', 'Residential planning'],
    summary:
      'A residential design in Swarnima Era, Bahtrai focused on clean geometry, functional room proportions, and lasting material character.',
    visualStatus: 'Representative Architectural Visual — Replace with Project Photography',
    heroImage: '/assets/projects/matte-pavilion.webp',
    galleryImages: [
      {
        src: '/assets/cinema/hero-sunken-timber.webp',
        alt: 'Representative timber soffit architectural detail',
        caption: 'Representative material and soffit detail',
      },
      {
        src: '/assets/d5/d5-radial-living.webp',
        alt: 'Representative interior living room',
        caption: 'Representative living zone visualization',
      },
    ],
    planningNotes:
      'Designed to maximise usable floor area while preserving visual calm and natural cross-ventilation.',
  },
  {
    slug: 'residential-design-vivekanand-colony-mopka',
    index: '08',
    title: 'Residential Design — Vivekanand Colony, Mopka',
    category: 'Residential',
    location: 'Vivekanand Colony, Mopka, Bilaspur',
    scope: ['Architectural design', 'Residential planning'],
    summary:
      'A residential commission in Vivekanand Colony, Mopka crafted with balanced proportions, natural ventilation, and contemporary elevation detailing.',
    visualStatus: 'Representative Architectural Visual — Replace with Project Photography',
    heroImage: '/assets/projects/villa-cantilever.webp',
    galleryImages: [
      {
        src: '/assets/cinema/hero-curved-canopy.webp',
        alt: 'Representative exterior canopy study',
        caption: 'Representative shaded overhang study',
      },
      {
        src: '/assets/d5/desert-pavilion-interior.webp',
        alt: 'Representative interior gallery space',
        caption: 'Representative interior light study',
      },
    ],
    planningNotes:
      'Crafted around shaded outdoor thresholds and compact, efficient circulation.',
  },
];

export const ASK_PHILOSOPHY_PILLARS = [
  {
    index: '01',
    title: 'Thoughtful Planning',
    text: 'Draft editorial note: Every residence and commercial space begins with site orientation, circulation efficiency, and Vastu-oriented planning where requested.',
  },
  {
    index: '02',
    title: 'Structural Clarity',
    text: 'Draft editorial note: Architectural intent and structural planning are developed together so columns, spans, and elevations remain coherent.',
  },
  {
    index: '03',
    title: 'Visualisation Before Build',
    text: 'Draft editorial note: Detailed floor plans and 3D visualisations help clients understand proportion, daylight, and materiality before execution.',
  },
];

export const ASK_PROCESS_STAGES = [
  {
    stage: '01 Discovery & Brief',
    description: 'Review plot dimensions, site context, family or commercial requirements, and Vastu preferences where applicable.',
    deliverable: 'Initial brief & site assessment',
    media: '/assets/floorplans/indore-ground-floor.svg',
    isSvg: true,
  },
  {
    stage: '02 Floor Plans & Concept',
    description: 'Develop functional floor plans, circulation zoning, and early spatial massing options.',
    deliverable: 'Concept floor plans',
    media: '/assets/floorplans/indore-first-floor.svg',
    isSvg: true,
  },
  {
    stage: '03 3D Elevations & Visualisation',
    description: 'Articulate facade proportions, overhangs, and material palettes through 3D architectural visualisation.',
    deliverable: '3D elevations & exterior renders',
    media: '/assets/d5/d5-golden-aerial.webp',
    isSvg: false,
  },
  {
    stage: '04 Structural Planning',
    description: 'Coordinate structural framing, column layouts, and slab details alongside architectural drawings.',
    deliverable: 'Structural planning & drawings',
    media: '/assets/d5/d5-night-pool.webp',
    isSvg: false,
  },
  {
    stage: '05 Working Documentation',
    description: 'Prepare detailed architectural and structural drawing sets required for site execution.',
    deliverable: 'Working drawings & schedules',
    media: '/assets/floorplans/atelier-penthouse-plan.svg',
    isSvg: true,
  },
  {
    stage: '06 Review & Handover',
    description: 'Finalise drawing deliverables and support client review prior to construction.',
    deliverable: 'Complete project drawing package',
    media: '/assets/panoramas/courtyard-terrace.webp',
    isSvg: false,
  },
];
