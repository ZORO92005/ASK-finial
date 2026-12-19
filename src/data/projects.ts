export interface ArchitecturalProject {
  slug: string;
  index: string;
  title: string;
  category: string;
  location: string;
  year: string;
  status: string;
  summary: string;
  heroImage: string;
  secondaryImage: string;
  interiorImage: string;
  materialImage: string;
  materialName: string;
  floorplanSvg?: string;
  concept: string;
  spatialNotes: string;
  specs: { label: string; value: string }[];
}

export const PROJECTS: ArchitecturalProject[] = [
  {
    slug: 'cantilever-pool-villa',
    index: '01',
    title: 'Cantilever Pool Villa',
    category: 'Residential Architecture',
    location: 'Coastal Ridge',
    year: '2026',
    status: 'Visualization & Design',
    summary:
      'A horizontal concrete slab hovers effortlessly above a dark reflecting pool, calibrating deep shadow against tropical daylight.',
    heroImage: '/assets/cinema/hero-cantilever-pool.webp',
    secondaryImage: '/assets/d5/d5-night-pool.webp',
    interiorImage: '/assets/panoramas/courtyard-terrace.webp',
    materialImage: '/assets/materials/gran-pietra-stone-1024.webp',
    materialName: 'Gran Pietra Basalt & Board-Formed Concrete',
    floorplanSvg: '/assets/floorplans/indore-ground-floor.svg',
    concept:
      'Conceived as two interlocking planes—one anchored into basalt terrain, the other cantilevered 4.8 meters over still water—the residence dissolves the boundary between covered living and open horizon.',
    spatialNotes:
      'Deep recessed glazing eliminates direct western solar gain while framing uninterrupted views across the reflecting court. At dusk, linear soffit illumination turns the underside of the cantilever into a floating lantern.',
    specs: [
      { label: 'Typology', value: 'Private Residence' },
      { label: 'Structure', value: 'Post-Tensioned Concrete' },
      { label: 'Envelope', value: 'Low-Iron Glazing & Basalt' },
      { label: 'Year', value: '2026' },
    ],
  },
  {
    slug: 'gautham-residence',
    index: '02',
    title: 'Gautham Residence',
    category: 'Residential & Interiors',
    location: 'Indore, India',
    year: '2025',
    status: 'Built',
    summary:
      'Monolithic vertical fins and warm timber soffits choreograph filtered morning light through a multi-generational courtyard home.',
    heroImage: '/assets/projects/gautham-residence.webp',
    secondaryImage: '/assets/cinema/hero-sunlit-ridge.webp',
    interiorImage: '/assets/panoramas/living-room.webp',
    materialImage: '/assets/materials/warm-oak-1024.webp',
    materialName: 'Warm Quarter-Sawn Oak & Mineral Plaster',
    floorplanSvg: '/assets/floorplans/indore-first-floor.svg',
    concept:
      'Designed around an internal double-height void, Gautham Residence shields its private quarters behind rhythmic concrete screens while opening inward toward a planted microclimate.',
    spatialNotes:
      'Warm oak joinery softens the acoustic and visual weight of exposed plaster walls. Cross-ventilation shafts draw cool air from the shaded lower court up through clerestory louvers.',
    specs: [
      { label: 'Typology', value: 'Courtyard Residence' },
      { label: 'Structure', value: 'Reinforced Concrete Frame' },
      { label: 'Finishes', value: 'Lime Plaster & Warm Oak' },
      { label: 'Year', value: '2025' },
    ],
  },
  {
    slug: 'cannes-sunset-villa',
    index: '03',
    title: 'Cannes Sunset Villa',
    category: 'Luxury Villa',
    location: 'Mediterranean Coast',
    year: '2025',
    status: 'Concept Complete',
    summary:
      'Stepped limestone terraces cascade toward the sea, pairing crisp horizontal overhangs with warm twilight reflections.',
    heroImage: '/assets/projects/cannes-sunset.webp',
    secondaryImage: '/assets/d5/d5-golden-aerial.webp',
    interiorImage: '/assets/panoramas/master-suite.webp',
    materialImage: '/assets/materials/walnut-timber-1024.webp',
    materialName: 'Honed Limestone & Smoked Walnut',
    floorplanSvg: '/assets/floorplans/atelier-penthouse-plan.svg',
    concept:
      'Set into a coastal escarpment, the villa steps down in three distinct plinths so every suite commands an unobstructed western horizon without compromising privacy.',
    spatialNotes:
      'Smoked walnut ceilings extend continuously from the master suite out onto the cantilevered loggia, blurring interior warmth with the evening sky.',
    specs: [
      { label: 'Typology', value: 'Coastal Villa' },
      { label: 'Structure', value: 'Steel & Limestone Plinths' },
      { label: 'Finishes', value: 'Walnut & Brushed Bronze' },
      { label: 'Year', value: '2025' },
    ],
  },
  {
    slug: 'n-cube-courtyard',
    index: '04',
    title: 'N-Cube Courtyard',
    category: 'Architectural Residence',
    location: 'Central India',
    year: '2024',
    status: 'Built',
    summary:
      'A study in interlocking cubic volumes where carved voids bring zenithal daylight deep into the dining and gallery spine.',
    heroImage: '/assets/projects/ncube-villa.webp',
    secondaryImage: '/assets/d5/d5-oval-courtyard.webp',
    interiorImage: '/assets/panoramas/dining-kitchen.webp',
    materialImage: '/assets/materials/mineral-plaster-1024.webp',
    materialName: 'Troweled Mineral Plaster & Cast Stone',
    concept:
      'Pure cubic geometry is sculpted subtractively—carving out double-height terraces and an oval sky-court that anchors the social heart of the house.',
    spatialNotes:
      'Throughout the day, sunlight traces crisp diagonal geometries across the mineral-plaster walls, turning circulation into a slow-moving sundial.',
    specs: [
      { label: 'Typology', value: 'Private Residence' },
      { label: 'Structure', value: 'Monolithic Masonry & RCC' },
      { label: 'Finishes', value: 'Mineral Plaster & Terrazzo' },
      { label: 'Year', value: '2024' },
    ],
  },
  {
    slug: 'curvilinear-soffit-pavilion',
    index: '05',
    title: 'Curvilinear Soffit Pavilion',
    category: 'Spatial Pavilion',
    location: 'Arid Plateau',
    year: '2026',
    status: 'In Development',
    summary:
      'Sweeping curved canopies temper harsh desert glare while framing a tranquil, vaulted interior gallery.',
    heroImage: '/assets/d5/d5-curvilinear-soffit.webp',
    secondaryImage: '/assets/cinema/hero-curved-canopy.webp',
    interiorImage: '/assets/d5/desert-pavilion-interior.webp',
    materialImage: '/assets/materials/carrara-marble-1024.webp',
    materialName: 'Honed Carrara & Architectural Plaster',
    concept:
      'Responding to an arid landscape, the pavilion employs a sweeping double-curved roof slab that accelerates cooling breezes across the shaded threshold.',
    spatialNotes:
      'Inside, a restrained palette of honed stone and indirect cove lighting creates a museum-like calm.',
    specs: [
      { label: 'Typology', value: 'Pavilion & Gallery' },
      { label: 'Structure', value: 'Curved Thin-Shell Concrete' },
      { label: 'Finishes', value: 'Carrara & Matte Plaster' },
      { label: 'Year', value: '2026' },
    ],
  },
  {
    slug: 'matte-pavilion',
    index: '06',
    title: 'Matte Pavilion',
    category: 'Minimalist Residence',
    location: 'Urban Enclave',
    year: '2025',
    status: 'Design Complete',
    summary:
      'Asymmetrical matte-charcoal planes and sharp horizontal shadow gaps define an introverted sanctuary.',
    heroImage: '/assets/projects/matte-pavilion.webp',
    secondaryImage: '/assets/cinema/hero-twilight-fins.webp',
    interiorImage: '/assets/panoramas/entrance-foyer.webp',
    materialImage: '/assets/materials/brushed-metal-1024.webp',
    materialName: 'Anodized Aluminum & Dark Basalt',
    concept:
      'Matte Pavilion strips away ornament in favor of razor-sharp shadow lines, contrasting a quiet street-facing monolith against a luminous timber-lined interior court.',
    spatialNotes:
      'Brushed dark metal reveals and recessed linear luminaires articulate every junction between wall and ceiling.',
    specs: [
      { label: 'Typology', value: 'Single-Level Residence' },
      { label: 'Structure', value: 'Steel & Concrete' },
      { label: 'Finishes', value: 'Brushed Metal & Basalt' },
      { label: 'Year', value: '2025' },
    ],
  },
];
