export interface ServiceStage {
  id: string;
  index: string;
  title: string;
  shortTitle: string;
  description: string;
  deliverable: string;
  mediaType: 'image' | 'svg';
  mediaSrc: string;
  mediaAlt: string;
}

export const SERVICE_STAGES: ServiceStage[] = [
  {
    id: 'schematic',
    index: '01',
    title: 'Schematic Design & Site Strategy',
    shortTitle: 'Schematic Design',
    description:
      'Every commission begins with solar path studies, wind-rose analysis, and spatial massing—establishing proportions that respond directly to climate and topography.',
    deliverable: 'Massing Studies · Site Plan · Spatial Program',
    mediaType: 'svg',
    mediaSrc: '/assets/floorplans/indore-ground-floor.svg',
    mediaAlt: 'Ground floor architectural schematic plan',
  },
  {
    id: 'visualization',
    index: '02',
    title: 'Real-Time Architectural Visualization',
    shortTitle: '3D & D5 Visualization',
    description:
      'Physically accurate lighting simulations allow clients to experience morning glare, twilight reflections, and material patinas before a single foundation is poured.',
    deliverable: 'D5 Cinema Films · Daylight Studies · 360° Views',
    mediaType: 'image',
    mediaSrc: '/assets/d5/d5-twilight-skylight.webp',
    mediaAlt: 'Twilight skylight architectural D5 render',
  },
  {
    id: 'interiors',
    index: '03',
    title: 'Interior Architecture & Joinery',
    shortTitle: 'Interior Architecture',
    description:
      'We design interiors as an indivisible continuation of the structural frame—detailing bespoke millwork, acoustic ceilings, and integrated architectural lighting.',
    deliverable: 'Bespoke Millwork · Lighting · Spatial Flow',
    mediaType: 'image',
    mediaSrc: '/assets/d5/d5-radial-living.webp',
    mediaAlt: 'Radial living room interior architecture',
  },
  {
    id: 'materials',
    index: '04',
    title: 'Material Curation & Tactility',
    shortTitle: 'Material Curation',
    description:
      'From Gran Pietra stone and troweled mineral plaster to quarter-sawn oak, we assemble enduring material palettes that age with dignity.',
    deliverable: 'Sample Boards · Stone & Timber Schedules',
    mediaType: 'image',
    mediaSrc: '/assets/materials/gran-pietra-stone-1024.webp',
    mediaAlt: 'Gran Pietra architectural stone finish',
  },
  {
    id: 'landscape',
    index: '05',
    title: 'Courtyard & Landscape Integration',
    shortTitle: 'Landscape Design',
    description:
      'Reflecting pools, shaded colonnades, and native planting soften monolithic volumes while creating passive microclimates around living spaces.',
    deliverable: 'Water Courts · Hardscape · Native Planting',
    mediaType: 'image',
    mediaSrc: '/assets/d5/d5-oval-courtyard.webp',
    mediaAlt: 'Oval landscaped courtyard render',
  },
  {
    id: 'documentation',
    index: '06',
    title: 'Construction Documentation',
    shortTitle: 'Technical Documentation',
    description:
      'Rigorous technical drawings, structural coordination, and on-site architectural supervision ensure design intent is preserved through final handover.',
    deliverable: 'GFC Drawings · Junction Details · Site Audits',
    mediaType: 'svg',
    mediaSrc: '/assets/floorplans/atelier-penthouse-plan.svg',
    mediaAlt: 'Technical architectural floorplan drawing',
  },
];

export const MATERIAL_PLATES = [
  {
    name: 'Gran Pietra Stone',
    origin: 'Honed Basalt Finish',
    image: '/assets/materials/gran-pietra-stone-1024.webp',
  },
  {
    name: 'Walnut Timber',
    origin: 'Quarter-Sawn Joinery',
    image: '/assets/materials/walnut-timber-1024.webp',
  },
  {
    name: 'Mineral Plaster',
    origin: 'Hand-Troweled Lime',
    image: '/assets/materials/mineral-plaster-1024.webp',
  },
  {
    name: 'Brushed Metal',
    origin: 'Anodized Architectural Trim',
    image: '/assets/materials/brushed-metal-1024.webp',
  },
  {
    name: 'Carrara Marble',
    origin: 'Matte Honed Slab',
    image: '/assets/materials/carrara-marble-1024.webp',
  },
  {
    name: 'Warm Oak',
    origin: 'Natural Oil Soffit',
    image: '/assets/materials/warm-oak-1024.webp',
  },
];

export const JOURNAL_ARTICLES = [
  {
    id: 'light-as-structure',
    date: 'Autumn 2026',
    category: 'Spatial Essay',
    title: 'Carving Shadow: Why Deep Overhangs Define Tropical Modernism',
    excerpt:
      'How calibrated cantilevers and recessed glazing reduce cooling loads while transforming harsh sunlight into quiet architectural drama.',
    image: '/assets/cinema/hero-sunken-timber.webp',
  },
  {
    id: 'material-honesty',
    date: 'Summer 2026',
    category: 'Materiality',
    title: 'Patina Over Polish: Designing with Raw Concrete, Timber & Stone',
    excerpt:
      'Selecting unsealed mineral surfaces that record rain, sun, and time rather than fighting them.',
    image: '/assets/cinema/hero-vault-interior.webp',
  },
  {
    id: 'courtyard-microclimates',
    date: 'Spring 2026',
    category: 'Research',
    title: 'The Contemporary Courtyard as a Passive Thermal Engine',
    excerpt:
      'Revisiting traditional inward-facing Indian spatial typologies through contemporary structural spans and water courts.',
    image: '/assets/d5/d5-oval-courtyard.webp',
  },
];
