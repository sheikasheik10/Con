// Seed data — realistic sample content so the site feels alive on first run.
const img = (n) => `/img/${n}.jpg`;

const properties = [
  {
    slug: 'obsidian-house', title: 'Obsidian House', type: 'villa', status: 'sale', price: 4850000,
    location: 'Palisades Ridge', city: 'Los Angeles, CA', beds: 5, baths: 6, area: 6200, year: 2025, tag: 'Exclusive', featured: 1,
    summary: 'A charred-timber residence folded into a hillside of old oaks.',
    description: 'Obsidian House reads as a single dark volume from the street, then opens entirely to the garden. Floor-to-ceiling glazing slides away on three sides, a cantilevered upper level shades the terrace, and every interior surface is finished in oiled oak, honed limestone and blackened steel. Built by STRATA in 2025 with a passive cooling strategy that cuts energy use by 41%.',
    cover: img('hero-dusk'), gallery: [img('hero-dusk'), img('int-living'), img('int-bedroom'), img('int-bath')],
    amenities: ['Infinity edge pool', 'Home cinema', 'Wine cellar', 'Solar + battery', '3-car garage', 'Smart home'],
  },
  {
    slug: 'linea-villa', title: 'Línea Villa', type: 'villa', status: 'sale', price: 3290000,
    location: 'Coral Bay', city: 'Miami, FL', beds: 4, baths: 5, area: 4800, year: 2024, tag: 'Hot', featured: 1,
    summary: 'White planes, deep shade and a 25-metre pool along the bay.',
    description: 'A study in horizontal lines: three stacked white planes float over a reflecting pool, creating deep shade for outdoor living year-round. Hurricane-rated glazing, a rooftop terrace with bay views and a detached guest pavilion.',
    cover: img('villa-overhang'), gallery: [img('villa-overhang'), img('int-glass'), img('int-kitchen'), img('int-suite')],
    amenities: ['Rooftop terrace', 'Guest pavilion', 'Hurricane glazing', 'Outdoor kitchen', 'Private dock'],
  },
  {
    slug: 'meridian-penthouse', title: 'Meridian Penthouse', type: 'penthouse', status: 'sale', price: 6100000,
    location: 'Hudson Yards', city: 'New York, NY', beds: 4, baths: 4, area: 5100, year: 2023, tag: 'New', featured: 1,
    summary: 'Full-floor penthouse with 360° skyline views and a private terrace.',
    description: 'Occupying the entire 54th floor of Meridian Tower, this penthouse has double-height living spaces, a wraparound terrace and private elevator access. Interiors by Studio Akari.',
    cover: img('skyscrapers'), gallery: [img('skyscrapers'), img('int-lounge'), img('int-long'), img('int-bedroom')],
    amenities: ['Private elevator', 'Wraparound terrace', 'Concierge', 'Spa & gym', 'Valet parking'],
  },
  {
    slug: 'cedar-frame-residence', title: 'Cedar Frame Residence', type: 'villa', status: 'sale', price: 1975000,
    location: 'Lake Oswego', city: 'Portland, OR', beds: 4, baths: 3, area: 3600, year: 2024, tag: null, featured: 0,
    summary: 'Warm cedar cladding over a crisp white frame, steps from the lake.',
    description: 'A family home that balances warmth and clarity — cedar cladding, white render and generous glazing frame a landscaped garden with mature planting.',
    cover: img('house-cedar'), gallery: [img('house-cedar'), img('int-dog'), img('int-kitchen')],
    amenities: ['Landscaped garden', 'Home office', 'EV charging', 'Radiant floors'],
  },
  {
    slug: 'the-pavilion', title: 'The Pavilion', type: 'villa', status: 'rent', price: 18500,
    location: 'Paradise Valley', city: 'Scottsdale, AZ', beds: 3, baths: 3, area: 3900, year: 2022, tag: 'Hot', featured: 1,
    summary: 'Single-level desert pavilion wrapped around a reflecting pool.',
    description: 'A single-storey pavilion with a deep floating roof, framed desert views and a pool that runs the full length of the living spaces.',
    cover: img('pavilion-pool'), gallery: [img('pavilion-pool'), img('int-glass'), img('int-suite')],
    amenities: ['Reflecting pool', 'Outdoor fireplace', 'Fully furnished', 'Gated'],
  },
  {
    slug: 'atlas-residences', title: 'Atlas Residences', type: 'apartment', status: 'offplan', price: 890000,
    location: 'South Lake Union', city: 'Seattle, WA', beds: 2, baths: 2, area: 1350, year: 2027, tag: 'Off-plan', featured: 1,
    summary: '212 residences under construction by STRATA. Completion Q3 2027.',
    description: 'Atlas Residences is a 28-storey tower currently under construction by STRATA. Reserve early for first choice of floor plans, a 10% deposit and a fixed price.',
    cover: img('tower-apartments'), gallery: [img('tower-apartments'), img('int-living'), img('int-bedroom')],
    amenities: ['Sky lounge', 'Co-working floor', 'Pet spa', 'Bike storage', 'Rooftop garden'],
  },
  {
    slug: 'gable-house', title: 'Gable House', type: 'townhouse', status: 'sale', price: 1240000,
    location: 'Brighton East', city: 'Melbourne, VIC', beds: 3, baths: 2, area: 2400, year: 2023, tag: null, featured: 0,
    summary: 'A sharp contemporary gable with a private courtyard.',
    description: 'Twin gables in white render and charcoal steel, a north-facing courtyard and a light-filled open plan.',
    cover: img('house-gable'), gallery: [img('house-gable'), img('int-dog'), img('int-bath')],
    amenities: ['Courtyard', 'Skylights', 'Double garage', 'Rainwater harvesting'],
  },
  {
    slug: 'halo-tower-offices', title: 'Halo Tower — Level 18', type: 'commercial', status: 'rent', price: 42000,
    location: 'Financial District', city: 'Chicago, IL', beds: 0, baths: 4, area: 14800, year: 2021, tag: 'Exclusive', featured: 0,
    summary: 'Turn-key Grade-A office floor with a 270° lake view.',
    description: 'An entire floor of Grade-A workspace delivered fully fitted: open studios, eight meeting rooms, a café and lake-facing terraces. LEED Platinum building.',
    cover: img('office-open'), gallery: [img('office-open'), img('office-hall'), img('towers-gold')],
    amenities: ['LEED Platinum', 'Fully fitted', '24/7 access', 'Terraces', 'Parking'],
  },
  {
    slug: 'blanc-villa', title: 'Blanc Villa', type: 'villa', status: 'sale', price: 2650000,
    location: 'Marbella Hills', city: 'Marbella, ES', beds: 5, baths: 5, area: 5200, year: 2024, tag: 'New', featured: 0,
    summary: 'Mediterranean light, terraced lawns and sea views from every room.',
    description: 'A bright white villa terraced down the hillside, with sea views, a heated pool and a garden of olive trees.',
    cover: img('villa-terrace'), gallery: [img('villa-terrace'), img('int-long'), img('int-suite')],
    amenities: ['Sea views', 'Heated pool', 'Olive grove', 'Staff quarters'],
  },
  {
    slug: 'nord-residence', title: 'Nord Residence', type: 'villa', status: 'offplan', price: 1690000,
    location: 'Forest Hill', city: 'Toronto, ON', beds: 4, baths: 4, area: 3800, year: 2026, tag: 'Off-plan', featured: 0,
    summary: 'Black-clad family home among the pines. Handover spring 2026.',
    description: 'A black-clad home with timber soffits and a double-height living room opening onto the trees. Being built now, with buyer customisation still open.',
    cover: img('house-dark'), gallery: [img('house-dark'), img('int-dog'), img('int-kitchen')],
    amenities: ['Double-height living', 'Sauna', 'Heat pump', 'Customisable finishes'],
  },
  {
    slug: 'parkline-lofts', title: 'Parkline Lofts', type: 'apartment', status: 'rent', price: 6400,
    location: 'Pearl District', city: 'Denver, CO', beds: 2, baths: 2, area: 1500, year: 2022, tag: null, featured: 0,
    summary: 'Industrial-modern lofts with 12 ft ceilings and a park outlook.',
    description: 'Corner loft with 12 ft ceilings, polished concrete floors and oversized windows facing the park.',
    cover: img('apartments-facade'), gallery: [img('apartments-facade'), img('int-lounge'), img('int-bath')],
    amenities: ['Park views', 'Rooftop deck', 'Gym', 'Concierge'],
  },
  {
    slug: 'casa-horizonte', title: 'Casa Horizonte', type: 'villa', status: 'sale', price: 3780000,
    location: 'Cabo Real', city: 'Los Cabos, MX', beds: 5, baths: 6, area: 5600, year: 2025, tag: 'Hot', featured: 0,
    summary: 'Cliff-top villa with an infinity pool that meets the horizon.',
    description: 'Terraced into the cliff above the Sea of Cortez, Casa Horizonte opens fully to the ocean, with a 30-metre infinity pool and a private beach path.',
    cover: img('villa-white-pool'), gallery: [img('villa-white-pool'), img('int-glass'), img('int-bedroom')],
    amenities: ['Infinity pool', 'Beach access', 'Gym', 'Chef’s kitchen', 'Staff suite'],
  },
];

const projects = [
  { title: 'Meridian Tower', category: 'High-rise residential', location: 'New York, NY', year: 2023, scale: '54 floors', value: '$420M', image: img('skyscrapers'), summary: 'A 54-storey mixed-use tower delivered three weeks ahead of schedule.' },
  { title: 'Harbour Link Bridge', category: 'Civil infrastructure', location: 'Seattle, WA', year: 2022, scale: '1.2 km span', value: '$310M', image: img('cranes-sky'), summary: 'A cable-stayed crossing built over a live shipping channel.' },
  { title: 'Atlas Residences', category: 'Under construction', location: 'Seattle, WA', year: 2027, scale: '28 floors · 212 units', value: '$185M', image: img('cranes-tower'), summary: 'A residential tower now rising on a post-tensioned concrete frame.' },
  { title: 'Northpoint Campus', category: 'Commercial', location: 'Chicago, IL', year: 2021, scale: '640,000 sq ft', value: '$260M', image: img('towers-gold'), summary: 'A Grade-A office campus certified LEED Platinum.' },
  { title: 'Riverside Museum', category: 'Cultural', location: 'Rotterdam, NL', year: 2020, scale: '22,000 m²', value: '€140M', image: img('museum-white'), summary: 'A white folded-plate museum with a column-free 60 m gallery.' },
  { title: 'Obsidian House', category: 'Private residential', location: 'Los Angeles, CA', year: 2025, scale: '6,200 sq ft', value: 'Private', image: img('hero-dusk'), summary: 'A charred-timber hillside home with passive cooling.' },
];

export function seed(db) {
  const insP = db.prepare(`INSERT INTO properties
    (slug,title,type,status,price,location,city,beds,baths,area,year,tag,featured,summary,description,cover,gallery,amenities)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const p of properties) {
    insP.run(p.slug, p.title, p.type, p.status, p.price, p.location, p.city, p.beds, p.baths, p.area, p.year,
      p.tag, p.featured, p.summary, p.description, p.cover, JSON.stringify(p.gallery), JSON.stringify(p.amenities));
  }
  const insJ = db.prepare(`INSERT INTO projects (title,category,location,year,scale,value,image,summary,sort) VALUES (?,?,?,?,?,?,?,?,?)`);
  projects.forEach((j, i) => insJ.run(j.title, j.category, j.location, j.year, j.scale, j.value, j.image, j.summary, i));
  console.log(`[db] seeded ${properties.length} properties, ${projects.length} projects`);
}
