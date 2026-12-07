/** City coordinates for placing catalog programs on the landing-page globe. */
export const CITIES = {
  London: [51.51, -0.13],
  Manchester: [53.48, -2.24],
  Cologne: [50.94, 6.96],
  Delft: [52.01, 4.36],
  Barcelona: [41.39, 2.17],
  Como: [45.81, 9.09],
  Cairo: [30.04, 31.24],
  Toronto: [43.65, -79.38],
  Seattle: [47.61, -122.33],
  Sydney: [-33.87, 151.21],
};

/** Used when a school adds a program in a city that is not listed above. */
const COUNTRIES = {
  'United Kingdom': [54, -2], Germany: [51, 10], Netherlands: [52.2, 5.3], Spain: [40, -3.7],
  Italy: [42.8, 12.8], Egypt: [27, 30], Canada: [56, -106], 'United States': [39, -98], Australia: [-25, 134],
};

export function locate(program) {
  const city = program.city?.replace(/\s*\(.*\)$/, '').trim();
  const found = CITIES[city] ?? COUNTRIES[program.country];
  return found ? { lat: found[0], lng: found[1], city } : null;
}
