// Bundled Home content that has no backend source yet (see the spec's
// missing-fields part). The backend can replace each list later.

/**
 * Co-owner video stories: the three testimonial videos the old Home played
 * (Screen/Version2_O/HomePage.js). No quote, location or length is shown
 * until the backend sends them (product decision, 3 Dec 2026).
 */
export const STORIES = [
  {
    id: 'abdul-basith',
    name: 'Abdul Basith',
    short: 'Abdul',
    video: 'https://d1nj26fz89n9xw.cloudfront.net/fracspace_properties_images/testimonials/testimonial2.mp4',
    image: 'https://duixj37yn5405.cloudfront.net/appImages/testimonial1.png',
  },
  {
    id: 'srinivas',
    name: 'Srinivas',
    short: 'Srinivas',
    video: 'https://d1nj26fz89n9xw.cloudfront.net/fracspace_properties_images/testimonials/testimonial3.mp4',
    image: 'https://duixj37yn5405.cloudfront.net/appImages/testimonial2.png',
  },
  {
    id: 'prashanth-nikita',
    name: 'Prashanth & Nikita',
    short: 'Prashanth & Nikita',
    video: 'https://d1nj26fz89n9xw.cloudfront.net/fracspace_properties_images/testimonials/testimonial1.mp4',
    image: 'https://duixj37yn5405.cloudfront.net/appImages/testimonial3.png',
  },
];

/** "Recognised by" marquee (HomeV3B board; approved 3 Dec 2026). */
export const PRESS = ['Forbes India', 'DGEMS · Select 200', 'The Economic Times', 'Deccan Chronicle', 'The Enterprise World'];
