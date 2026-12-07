const samplePhotos = new Map([
  ['northbridge university', 'sample-campus.jpg'],
  ['synthetic northbridge university', 'sample-campus.jpg'],
  ['technische hochschule rhein', 'campuses/rhein.jpg'],
  ['delta university of applied sciences', 'campuses/delta.jpg'],
  ['lakeshore university', 'campuses/lakeshore.jpg'],
  ['nile graduate school', 'campuses/sydney.jpg'],
  ['politecnico del lago', 'campuses/lago.jpg'],
]);

const nameKey = (name) => name?.trim().toLowerCase();
export const isDemoSchool = (name) => samplePhotos.has(nameKey(name));
export const sampleCampusPhoto = (name) => samplePhotos.get(nameKey(name)) ?? 'sample-campus.jpg';

export const campusPhotos = new Map([
  ['washington', {
    file: 'campuses/washington.webp',
    alt: 'Suzzallo Library at the University of Washington',
    credit: 'Zheng Zhou · CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Suzzallo_Library.jpeg',
  }],
  ['ucl', {
    file: 'campuses/ucl.webp',
    alt: 'The portico at University College London',
    credit: 'LordHarris · CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:UCL_Main_Building,_Feb_2007.JPG',
  }],
  ['sydney', {
    file: 'campuses/sydney.jpg',
    alt: 'The Quadrangle at the University of Sydney',
    credit: 'Photo on Unsplash',
    source: 'https://unsplash.com/photos/a-large-building-with-a-courtyard-SK-zWTYLtAw',
  }],
  ['toronto', {
    file: 'campuses/toronto.webp',
    alt: 'University College at the University of Toronto',
    credit: 'mutovkin · CC BY 2.0',
    source: 'https://commons.wikimedia.org/wiki/File:University_College,_University_of_Toronto_(2001)_(50945586326).jpg',
  }],
]);
