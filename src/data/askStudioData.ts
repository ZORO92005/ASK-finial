export type ProjectCategory = 'Residential' | 'Commercial' | 'Residential Complexes' | 'Bungalows';

export type ProjectBuildStatus = 'Concept' | 'In Progress' | 'Under Construction' | 'Completed';
export type ProjectVisibility = 'visible' | 'hidden';
export type PublicationStatus = 'Published' | 'Draft';

export const BLUEPRINT_CATEGORIES = [
  'Floor Plans',
  'Elevations',
  'Sections',
  'Site Plans',
  'Structural Drawings',
  'Electrical Layouts',
  'Plumbing Layouts',
] as const;

export type BlueprintCategory = (typeof BLUEPRINT_CATEGORIES)[number];
export type BlueprintFormat = 'PDF' | 'PNG' | 'JPG' | 'SVG';

export interface BlueprintDocument {
  id: string;
  title: string;
  category: BlueprintCategory;
  format: BlueprintFormat;
  url: string;
  sheetCode: string;
  scale: string;
  revision: string;
  downloadAllowed: boolean;
  notes?: string;
}

export interface ProjectCoordinates {
  lat: number;
  lng: number;
  address: string;
  district: string;
}

export interface ProjectModel3D {
  standardUrl: string;
  highQualityUrl?: string;
  lods?: {
    high?: string;
    medium?: string;
    low?: string;
    mobile?: string;
    manifestUrl?: string;
    version?: string;
  };
  format: 'GLB' | 'GLTF';
  standardSize: string;
  highQualitySize?: string;
  polyCount: string;
  notes?: string;
}

export interface AskProject {
  id: string;
  slug: string;
  index: string;
  title: string;
  category: ProjectCategory;
  location: string;
  status: ProjectBuildStatus;
  visibility: ProjectVisibility;
  publicationStatus: PublicationStatus;
  coordinates: ProjectCoordinates;
  model3d: ProjectModel3D;
  blueprints: BlueprintDocument[];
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
    id: 'ASK-01',
    slug: 'commercial-design-industrial-area-tifra',
    index: '01',
    title: 'Commercial Design — Industrial Area, Tifra',
    category: 'Commercial',
    location: 'Industrial Area, Tifra, Bilaspur',
    status: 'Under Construction',
    visibility: 'visible',
    publicationStatus: 'Published',
    coordinates: {
      lat: 22.0548,
      lng: 82.1384,
      address: 'Sector B, Industrial Area, Tifra, Bilaspur, Chhattisgarh 495223',
      district: 'Tifra · Bilaspur',
    },
    model3d: {
      standardUrl: '/assets/models/cantilever-villa-levels.glb',
      highQualityUrl: '/assets/models/cantilever-villa-levels.glb',
      format: 'GLB',
      standardSize: '1.2 MB',
      highQualitySize: '2.8 MB',
      polyCount: '42,500 tris',
      notes: 'Structural bay massing and cantilevered loading canopy study.',
    },
    blueprints: [
      {
        id: 'ASK-01-BP-01',
        title: 'Commercial Ground & Mezzanine Floor Plan',
        category: 'Floor Plans',
        format: 'PDF',
        url: '/assets/blueprints/ask-floor-plan.pdf',
        sheetCode: 'A-101',
        scale: '1:100',
        revision: 'Rev B',
        downloadAllowed: true,
        notes: 'Primary service bay circulation and office mezzanine layout.',
      },
      {
        id: 'ASK-01-BP-02',
        title: 'Column & Beam Structural Framing Grid',
        category: 'Structural Drawings',
        format: 'PDF',
        url: '/assets/blueprints/ask-structural.pdf',
        sheetCode: 'S-101',
        scale: '1:100',
        revision: 'Rev A',
        downloadAllowed: false,
        notes: 'Long-span RCC portal frame and foundation schedule (view-only).',
      },
      {
        id: 'ASK-01-BP-03',
        title: 'Industrial Plot Site & Setback Plan',
        category: 'Site Plans',
        format: 'PDF',
        url: '/assets/blueprints/ask-site-plan.pdf',
        sheetCode: 'A-001',
        scale: '1:200',
        revision: 'Rev A',
        downloadAllowed: true,
      },
    ],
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
    id: 'ASK-02',
    slug: 'residential-complex-new-bus-stand-tifra',
    index: '02',
    title: 'Residential Complex — New Bus Stand, Tifra',
    category: 'Residential Complexes',
    location: 'New Bus Stand, Tifra, Bilaspur',
    status: 'In Progress',
    visibility: 'visible',
    publicationStatus: 'Published',
    coordinates: {
      lat: 22.0589,
      lng: 82.1456,
      address: 'Near New Bus Stand, Tifra, Bilaspur, Chhattisgarh 495223',
      district: 'Tifra · Bilaspur',
    },
    model3d: {
      standardUrl: '/assets/models/indore-courtyard-pavilion.glb',
      highQualityUrl: '/assets/models/indore-courtyard-pavilion.glb',
      format: 'GLB',
      standardSize: '1.4 MB',
      highQualitySize: '3.1 MB',
      polyCount: '54,200 tris',
      notes: 'Multi-storey stacked dwelling massing and central lightwell.',
    },
    blueprints: [
      {
        id: 'ASK-02-BP-01',
        title: 'Typical Floor Plate — Multi-Unit Plan',
        category: 'Floor Plans',
        format: 'PDF',
        url: '/assets/blueprints/ask-floor-plan.pdf',
        sheetCode: 'A-102',
        scale: '1:100',
        revision: 'Rev C',
        downloadAllowed: true,
      },
      {
        id: 'ASK-02-BP-02',
        title: 'North & East Facade Elevations',
        category: 'Elevations',
        format: 'PDF',
        url: '/assets/blueprints/ask-elevation.pdf',
        sheetCode: 'A-201',
        scale: '1:100',
        revision: 'Rev B',
        downloadAllowed: true,
      },
      {
        id: 'ASK-02-BP-03',
        title: 'Longitudinal Core & Staircase Section',
        category: 'Sections',
        format: 'PDF',
        url: '/assets/blueprints/ask-section.pdf',
        sheetCode: 'A-301',
        scale: '1:50',
        revision: 'Rev A',
        downloadAllowed: true,
      },
      {
        id: 'ASK-02-BP-04',
        title: 'Common Riser & Electrical Distribution',
        category: 'Electrical Layouts',
        format: 'PDF',
        url: '/assets/blueprints/ask-electrical.pdf',
        sheetCode: 'E-101',
        scale: '1:100',
        revision: 'Rev A',
        downloadAllowed: false,
      },
    ],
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
    id: 'ASK-03',
    slug: 'residential-design-chilhati',
    index: '03',
    title: 'Residential Design — Chilhati',
    category: 'Residential',
    location: 'Chilhati, Bilaspur',
    status: 'Completed',
    visibility: 'visible',
    publicationStatus: 'Published',
    coordinates: {
      lat: 22.0785,
      lng: 82.1892,
      address: 'Chilhati Main Road, Bilaspur, Chhattisgarh 495006',
      district: 'Chilhati · Bilaspur',
    },
    model3d: {
      standardUrl: '/assets/models/indore-courtyard-pavilion.glb',
      format: 'GLB',
      standardSize: '1.1 MB',
      polyCount: '36,800 tris',
      notes: 'Daylight courtyard residence massing and roof overhang geometry.',
    },
    blueprints: [
      {
        id: 'ASK-03-BP-01',
        title: 'Ground Floor Living & Courtyard Plan',
        category: 'Floor Plans',
        format: 'SVG',
        url: '/assets/floorplans/indore-ground-floor.svg',
        sheetCode: 'A-101',
        scale: '1:100',
        revision: 'As-Built',
        downloadAllowed: true,
      },
      {
        id: 'ASK-03-BP-02',
        title: 'Plumbing & Rainwater Harvesting Layout',
        category: 'Plumbing Layouts',
        format: 'PDF',
        url: '/assets/blueprints/ask-plumbing.pdf',
        sheetCode: 'P-101',
        scale: '1:100',
        revision: 'Rev B',
        downloadAllowed: true,
      },
    ],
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
    id: 'ASK-04',
    slug: 'residential-design-mahaveer-city-bilaspur',
    index: '04',
    title: 'Residential Design — Mahaveer City, Bilaspur',
    category: 'Residential',
    location: 'Mahaveer City, Bilaspur',
    status: 'Completed',
    visibility: 'visible',
    publicationStatus: 'Published',
    coordinates: {
      lat: 22.0912,
      lng: 82.1321,
      address: 'Mahaveer City Phase II, Bilaspur, Chhattisgarh 495001',
      district: 'Mahaveer City · Bilaspur',
    },
    model3d: {
      standardUrl: '/assets/models/cantilever-villa-levels.glb',
      format: 'GLB',
      standardSize: '1.2 MB',
      polyCount: '40,100 tris',
    },
    blueprints: [
      {
        id: 'ASK-04-BP-01',
        title: 'Penthouse & Upper Suite Plan',
        category: 'Floor Plans',
        format: 'SVG',
        url: '/assets/floorplans/atelier-penthouse-plan.svg',
        sheetCode: 'A-104',
        scale: '1:100',
        revision: 'As-Built',
        downloadAllowed: true,
      },
      {
        id: 'ASK-04-BP-02',
        title: 'Courtyard Render & Elevation Reference',
        category: 'Elevations',
        format: 'JPG',
        url: '/assets/d5/d5-oval-courtyard.webp',
        sheetCode: 'A-204',
        scale: 'NTS',
        revision: 'Rev A',
        downloadAllowed: true,
      },
    ],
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
    id: 'ASK-05',
    slug: 'residential-design-mahima-nagar-sirgitti',
    index: '05',
    title: 'Residential Design — Mahima Nagar, Sirgitti',
    category: 'Residential',
    location: 'Mahima Nagar, Sirgitti, Bilaspur',
    status: 'Under Construction',
    visibility: 'visible',
    publicationStatus: 'Published',
    coordinates: {
      lat: 22.0491,
      lng: 82.1615,
      address: 'Mahima Nagar, Sirgitti, Bilaspur, Chhattisgarh 495004',
      district: 'Sirgitti · Bilaspur',
    },
    model3d: {
      standardUrl: '/assets/models/cantilever-villa-levels.glb',
      highQualityUrl: '/assets/models/cantilever-villa-levels.glb',
      format: 'GLB',
      standardSize: '1.2 MB',
      highQualitySize: '2.9 MB',
      polyCount: '44,800 tris',
    },
    blueprints: [
      {
        id: 'ASK-05-BP-01',
        title: 'Ground Floor Working Plan',
        category: 'Floor Plans',
        format: 'SVG',
        url: '/assets/floorplans/indore-ground-floor.svg',
        sheetCode: 'A-101',
        scale: '1:100',
        revision: 'Rev C',
        downloadAllowed: true,
      },
      {
        id: 'ASK-05-BP-02',
        title: 'Structural Column & Slab Schedule',
        category: 'Structural Drawings',
        format: 'PDF',
        url: '/assets/blueprints/ask-structural.pdf',
        sheetCode: 'S-102',
        scale: '1:100',
        revision: 'Rev B',
        downloadAllowed: true,
      },
      {
        id: 'ASK-05-BP-03',
        title: 'Front Facade Articulation Elevation',
        category: 'Elevations',
        format: 'PDF',
        url: '/assets/blueprints/ask-elevation.pdf',
        sheetCode: 'A-202',
        scale: '1:100',
        revision: 'Rev B',
        downloadAllowed: true,
      },
    ],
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
    id: 'ASK-06',
    slug: 'residential-bungalow-nehru-nagar-mangla',
    index: '06',
    title: 'Residential Bungalow — Nehru Nagar, Mangla',
    category: 'Bungalows',
    location: 'Nehru Nagar, Mangla, Bilaspur',
    status: 'In Progress',
    visibility: 'visible',
    publicationStatus: 'Published',
    coordinates: {
      lat: 22.0846,
      lng: 82.1185,
      address: 'Nehru Nagar, Mangla Chowk, Bilaspur, Chhattisgarh 495001',
      district: 'Mangla · Bilaspur',
    },
    model3d: {
      standardUrl: '/assets/models/indore-courtyard-pavilion.glb',
      highQualityUrl: '/assets/models/indore-courtyard-pavilion.glb',
      format: 'GLB',
      standardSize: '1.3 MB',
      highQualitySize: '3.0 MB',
      polyCount: '48,900 tris',
    },
    blueprints: [
      {
        id: 'ASK-06-BP-01',
        title: 'First Floor Vastu Suite Plan',
        category: 'Floor Plans',
        format: 'SVG',
        url: '/assets/floorplans/indore-first-floor.svg',
        sheetCode: 'A-102',
        scale: '1:100',
        revision: 'Rev B',
        downloadAllowed: true,
      },
      {
        id: 'ASK-06-BP-02',
        title: 'Bungalow Site & Landscape Setback',
        category: 'Site Plans',
        format: 'PDF',
        url: '/assets/blueprints/ask-site-plan.pdf',
        sheetCode: 'A-001',
        scale: '1:200',
        revision: 'Rev A',
        downloadAllowed: true,
      },
      {
        id: 'ASK-06-BP-03',
        title: 'Lighting & AC Conduit Electrical Layout',
        category: 'Electrical Layouts',
        format: 'PDF',
        url: '/assets/blueprints/ask-electrical.pdf',
        sheetCode: 'E-102',
        scale: '1:100',
        revision: 'Rev A',
        downloadAllowed: true,
      },
    ],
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
    id: 'ASK-07',
    slug: 'residential-design-swarnima-era-bahtrai',
    index: '07',
    title: 'Residential Design — Swarnima Era, Bahtrai',
    category: 'Residential',
    location: 'Swarnima Era, Bahtrai, Bilaspur',
    status: 'Concept',
    visibility: 'visible',
    publicationStatus: 'Published',
    coordinates: {
      lat: 22.1035,
      lng: 82.1542,
      address: 'Swarnima Era Colony, Bahtrai, Bilaspur, Chhattisgarh 495006',
      district: 'Bahtrai · Bilaspur',
    },
    model3d: {
      standardUrl: '/assets/models/cantilever-villa-levels.glb',
      format: 'GLB',
      standardSize: '1.2 MB',
      polyCount: '39,200 tris',
    },
    blueprints: [
      {
        id: 'ASK-07-BP-01',
        title: 'Concept Floor Plan & Zoning',
        category: 'Floor Plans',
        format: 'PDF',
        url: '/assets/blueprints/ask-floor-plan.pdf',
        sheetCode: 'A-101',
        scale: '1:100',
        revision: 'Concept',
        downloadAllowed: true,
      },
      {
        id: 'ASK-07-BP-02',
        title: 'Cross Section Through Living Atrium',
        category: 'Sections',
        format: 'PDF',
        url: '/assets/blueprints/ask-section.pdf',
        sheetCode: 'A-301',
        scale: '1:50',
        revision: 'Concept',
        downloadAllowed: true,
      },
    ],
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
    id: 'ASK-08',
    slug: 'residential-design-vivekanand-colony-mopka',
    index: '08',
    title: 'Residential Design — Vivekanand Colony, Mopka',
    category: 'Residential',
    location: 'Vivekanand Colony, Mopka, Bilaspur',
    status: 'Completed',
    visibility: 'visible',
    publicationStatus: 'Published',
    coordinates: {
      lat: 22.0964,
      lng: 82.1768,
      address: 'Vivekanand Colony, Mopka, Bilaspur, Chhattisgarh 495006',
      district: 'Mopka · Bilaspur',
    },
    model3d: {
      standardUrl: '/assets/models/indore-courtyard-pavilion.glb',
      format: 'GLB',
      standardSize: '1.1 MB',
      polyCount: '35,400 tris',
    },
    blueprints: [
      {
        id: 'ASK-08-BP-01',
        title: 'Ground & Canopy Floor Plan',
        category: 'Floor Plans',
        format: 'PDF',
        url: '/assets/blueprints/ask-floor-plan.pdf',
        sheetCode: 'A-101',
        scale: '1:100',
        revision: 'As-Built',
        downloadAllowed: true,
      },
      {
        id: 'ASK-08-BP-02',
        title: 'Plumbing & Septic Drainage Plan',
        category: 'Plumbing Layouts',
        format: 'PDF',
        url: '/assets/blueprints/ask-plumbing.pdf',
        sheetCode: 'P-101',
        scale: '1:100',
        revision: 'As-Built',
        downloadAllowed: true,
      },
    ],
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
