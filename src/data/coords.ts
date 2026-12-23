// Where each city in the data is, as [longitude, latitude], for the dots on maps. Keyed "City, CC" because names repeat
// (Cambridge, London). A new city needs a line here; atlas.test.ts names any that is missing.
export const coords: Partial<Record<string, readonly [lon: number, lat: number]>> = {
  'Aberystwyth, GB': [-4.08, 52.42], 'Belfast, GB': [-5.93, 54.6], 'Birmingham, GB': [-1.9, 52.48], 'Bolton, GB': [-2.43, 53.58],
  'Bradford, GB': [-1.76, 53.79], 'Brighton, GB': [-0.14, 50.82], 'Bristol, GB': [-2.59, 51.45], 'Buckingham, GB': [-0.99, 52.0],
  'Cambridge, GB': [0.12, 52.2], 'Canterbury, GB': [1.08, 51.28], 'Cardiff, GB': [-3.18, 51.48], 'Carmarthen, GB': [-4.31, 51.86],
  'Chester, GB': [-2.89, 53.19], 'Colchester, GB': [0.9, 51.89], 'Coventry, GB': [-1.51, 52.41], 'Derby, GB': [-1.48, 52.92],
  'Dundee, GB': [-2.97, 56.46], 'Glasgow, GB': [-4.25, 55.86], 'Hatfield, GB': [-0.23, 51.76], 'High Wycombe, GB': [-0.75, 51.63],
  'Hull, GB': [-0.34, 53.74], 'Ipswich, GB': [1.16, 52.06], 'Keele, GB': [-2.27, 53.0], 'Leeds, GB': [-1.55, 53.8],
  'Leicester, GB': [-1.13, 52.64], 'Lincoln, GB': [-0.54, 53.23], 'Liverpool, GB': [-2.98, 53.41], 'London, GB': [-0.12, 51.51],
  'Luton, GB': [-0.42, 51.88], 'Manchester, GB': [-2.24, 53.48], 'Newcastle upon Tyne, GB': [-1.61, 54.98], 'Norwich, GB': [1.3, 52.63],
  'Oxford, GB': [-1.26, 51.75], 'Pontypridd, GB': [-3.34, 51.6], 'Poole, GB': [-1.98, 50.72], 'Portsmouth, GB': [-1.09, 50.8],
  'Preston, GB': [-2.7, 53.76], 'Sheffield, GB': [-1.47, 53.38], 'Sunderland, GB': [-1.38, 54.91], 'Swansea, GB': [-3.94, 51.62],
  'Wolverhampton, GB': [-2.13, 52.59],

  'Abu Dhabi, AE': [54.37, 24.45], 'Auckland, NZ': [174.76, -36.85], 'Baghdad, IQ': [44.36, 33.31], 'Bangkok, TH': [100.5, 13.76],
  'Benghazi, LY': [20.07, 32.12], 'Berlin, DE': [13.4, 52.52], 'Budapest, HU': [19.04, 47.5], 'Cairo, EG': [31.24, 30.04],
  'Chennai, IN': [80.27, 13.08], 'Copenhagen, DK': [12.57, 55.68], 'Doha, QA': [51.53, 25.29], 'Dubai, AE': [55.27, 25.2],
  'Goa, IN': [73.83, 15.49], 'Gyeongju, KR': [129.21, 35.84], 'Hanoi, VN': [105.85, 21.03], 'Kaunas, LT': [23.9, 54.9],
  'Kolkata, IN': [88.36, 22.57], 'Kuala Lumpur, MY': [101.69, 3.14], 'Kuwait City, KW': [47.98, 29.38], 'Lisbon, PT': [-9.14, 38.72],
  'Manama, BH': [50.59, 26.23], 'Muscat, OM': [58.41, 23.59], 'New York, US': [-74.01, 40.71], 'Odense, DK': [10.39, 55.4],
  'Paris, FR': [2.35, 48.86], 'Port Louis, MU': [57.5, -20.16], 'Riyadh, SA': [46.68, 24.71], 'Rome, IT': [12.5, 41.9],
  'Roskilde, DK': [12.08, 55.64], 'Sarajevo, BA': [18.41, 43.86], 'Seoul, KR': [126.98, 37.57], 'Singapore, SG': [103.82, 1.35],
  'Strasbourg, FR': [7.75, 48.57], 'Sydney, AU': [151.21, -33.87], 'Tashkent, UZ': [69.24, 41.3], 'Tbilisi, GE': [44.79, 41.72],
  'Tokyo, JP': [139.69, 35.69], 'Toronto, CA': [-79.38, 43.65], 'Vellore, IN': [79.13, 12.92], 'Vientiane, LA': [102.6, 17.97],
  'Wichita, US': [-97.34, 37.69], 'Wollongong, AU': [150.89, -34.42],
}
