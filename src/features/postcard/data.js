// Postcards (travel stories) ported from Screen/Version2_O/Blogs.js.
// Text runs: a string, or {b: 'bold text'}. A string run may contain '\n'
// (line break inside one block, as the old screen did with stacked Text lines).
//
// Block types:
//   {type: 'p', text: runs}
//   {type: 'h', text: string, level?: 2}   level 2 = smaller sub-heading (old fontSize 15)
//   {type: 'img', uri, alt, aspect}        aspect = width / height
//   {type: 'side', uri, alt, aspect, text: runs}  image to the RIGHT of the text
//   {type: 'list', items: [item, ...]}     item = runs, or {text: runs, img: {uri, alt, aspect}}
//                                          (img = small thumbnail at the end of the bullet row)
//   {type: 'quote', text: runs}            highlighted call-out box (old: tinted bg + navy left border)
//
// Full-width images used width: width * 0.9 / '100%' in the old screen, so their
// aspect falls back to 1.5 as agreed.
export const POSTCARDS = [
  {
    id: 'srilanka',
    legacyKey: 'SrilankaBlog',
    place: 'Sri Lanka', // Home → Postcards row
    tagline: 'Chasing the island breeze',
    // Old screen: 'Chasing the Island Breeze – ' + bold 'Sri Lanka' + ', Known as ' +
    // bold 'The Pearl of the Indian Ocean or The Land of Gem-stones.'
    title: 'Chasing the Island Breeze',
    titleAccent: 'Sri Lanka, Known as The Pearl of the Indian Ocean or The Land of Gem-stones.',
    date: 'May 07, 2025',
    readMins: 5,
    cover: {uri: 'https://duixj37yn5405.cloudfront.net/appImages/TitlePage.png', alt: 'Sri Lanka coastline'},
    author: {name: 'Unnath Reddy', role: 'CEO'},
    blocks: [
      {
        type: 'p',
        text: [
          'There’s something about island nations that pull you in — the wind carries a sense of ease, the people wear smiles that aren\'t forced, and time… well, time moves slower, but somehow more meaningfully. That’s exactly what Sri Lanka offered me on a recent 4-night escape across Colombo, Ahangama, Unawatuna, and Mirissa.',
        ],
      },
      {
        type: 'p',
        text: [
          'But this wasn’t just a vacation — it was part ',
          {b: 'inspiration'},
          ', part ',
          {b: 'exploration'},
          ', and part ',
          {b: 'business.'},
        ],
      },
      {type: 'p', text: ['Let me walk you through it.']},

      {type: 'h', text: '1. Colombo - The Pulse of the Island:'},
      {type: 'img', uri: 'https://duixj37yn5405.cloudfront.net/appImages/Columbo.png', alt: 'Colombo city skyline', aspect: 1.5},
      {
        type: 'p',
        text: [
          'I kicked things off in ',
          {b: 'Colombo'},
          ', the energetic heart of Sri Lanka. The city is an evolving blend of colonial charm and modern ambition. I checked into the ',
          {b: 'Hilton Colombo'},
          ', a timeless property that delivers everything a global traveler expects — from a lavish breakfast spread to city views that hint at what’s to come for this capital city.',
        ],
      },
      {type: 'h', text: 'Must-Do Experiences in Colombo:', level: 2},
      {
        type: 'list',
        items: [
          {
            text: [
              {b: 'Dine at Ministry of Crab'},
              ' – Arguably one of the best seafood restaurants in Asia. I went for the Pepper Crab — fiery, flavourful, and unforgettable.',
            ],
            img: {uri: 'https://duixj37yn5405.cloudfront.net/appImages/crab.png', alt: 'Pepper crab', aspect: 1.375},
          },
          {
            text: [
              {b: 'Steakhouse Colombo'},
              ' – A classic steak night with an island twist. Their attention to detail made it worthy of a second visit.',
            ],
            img: {uri: 'https://duixj37yn5405.cloudfront.net/appImages/steak.png', alt: 'Steak dinner', aspect: 1.375},
          },
          [
            {b: 'Casinos? Try Bally’s & Bellagio'},
            ' – For casino lovers, these two are the crown jewels of Colombo. High-energy tables, live performances, and international clientele make them a must-experience, even if you\'re just observing the action.',
          ],
          [
            {b: 'Nightlife that goes beyond midnight – Octopussy Colombo'},
            ' and ',
            {b: 'R&B Colombo'},
            ' are the city’s top nightlife destinations. The party doesn’t stop till early morning, with curated music, global crowds, and that signature Sri Lankan hospitality.',
          ],
          [
            {b: 'Explore Colombo 1, 5 & 7 – '},
            'These are the areas to watch. Colombo 1 (Fort) is transforming into a financial and commercial powerhouse. Colombo 5 and 7 are blooming with boutique hotels, fine dining, embassy hubs, and co-living concepts.',
          ],
        ],
      },

      {type: 'h', text: '2. Ahangama – The Bohemian Hideaway:'},
      {type: 'img', uri: 'https://duixj37yn5405.cloudfront.net/appImages/Ahangama.png', alt: 'Ahangama beach', aspect: 1.5},
      {
        type: 'p',
        text: [
          'From city rush to coastal hush. ',
          {b: 'Ahangama'},
          ' is everything you want in a beach town — surf breaks, art cafés, and sunset bars where conversations go deeper than your cocktail glass. It’s becoming a magnet for ',
          {b: 'European, Australian, and Indian travelers'},
          ' looking to disconnect but stay connected enough. Digital nomads and boutique entrepreneurs are slowly making this their base. The vibe? ',
          {b: 'Bali-meets-Goa'},
          ', but still untouched by mass tourism.',
        ],
      },
      {type: 'p', text: ['Location: Uncle’s Hotel']},

      {type: 'h', text: '3. Unawatuna – Where Turquoise Meets Tranquil :'},
      {type: 'img', uri: 'https://duixj37yn5405.cloudfront.net/appImages/Unawatuna.png', alt: 'Unawatuna beach', aspect: 1.5},
      {
        type: 'p',
        text: [
          'Unawatuna is where your soul exhales. The beaches here are softer, quieter. I spent my day paddleboarding, exploring hidden coves, and discovering roadside eateries that serve rice and curry with a smile and a secret family recipe. This part of Sri Lanka is poised for ',
          {b: 'eco-resorts, retreats, and co-living escapes'},
          '. Fracspace sees it as a quiet giant in the making.',
        ],
      },
      {type: 'p', text: ['Location: Kingfisher']},

      {type: 'h', text: '4. Mirissa – Postcard Living :'},
      {type: 'img', uri: 'https://duixj37yn5405.cloudfront.net/appImages/Mirissa.png', alt: 'Mirissa beach', aspect: 1.5},
      {
        type: 'p',
        text: [
          {b: 'Mirissa'},
          ' feels like a movie. Beachfront cafés light up at night with fairy lights and fire pits, while the mornings are about whale watching, beach yoga, and moments of stillness. It’s perfect for short stays, long thoughts, and creative reset.',
        ],
      },
      {type: 'p', text: ['Location: W 15']},

      {type: 'h', text: 'Market Opportunity – Why Sri Lanka is on Our Radar'},
      {
        type: 'p',
        text: [
          'Sri Lanka is ',
          {b: 'rebounding beautifully'},
          '. Tourism is on a clear upswing. There’s growing demand from Indian, Middle Eastern, and European travelers — not just for hotels, but for ',
          {b: 'ownership opportunities'},
          '.',
        ],
      },
      {
        type: 'p',
        text: [
          'Real estate prices are still competitive. The market is ripe for fractional ownership — a model that gives lifestyle seekers a smarter way to invest in paradise.',
        ],
      },

      {type: 'h', text: 'Sri Lanka : Coming Soon', level: 2},
      {
        type: 'p',
        text: [
          'We’re proud to announce: ',
          {b: 'Fracspace is entering Sri Lanka'},
          '. We’ve identified prime co-ownership opportunities in ',
          {b: 'Colombo, Ahangama, and Unawatuna'},
          ' — from urban sky villas to beachfront getaways. A curated portfolio is currently under planning.',
        ],
      },
      {type: 'p', text: [{b: 'Own your slice of Sri Lanka. Live it. Love it.'}]},

      {type: 'h', text: 'Final Thoughts', level: 2},
      {
        type: 'p',
        text: [
          'This trip wasn’t just a break. It was a blueprint.\n',
          {b: 'Sri Lanka isn’t just back. It’s blooming.'},
          '\nAs a traveler, I came back refreshed.\nAs a founder, I came back with clarity.\nTo our Fracspacians and global dreamers —\n',
          {b: 'The island is calling. And Fracspace is answering.'},
        ],
      },
    ],
  },

  {
    id: 'varanasi',
    legacyKey: 'VaranasiBlog',
    place: 'Varanasi',
    tagline: 'The calling – work meets divine',
    title: 'Varanasi',
    titleAccent: 'The Calling – Work meets Divine',
    date: 'July 28, 2025',
    readMins: 5,
    cover: {uri: 'https://duixj37yn5405.cloudfront.net/appImages/Varanasi1.jpeg', alt: 'Ghats of Varanasi'},
    author: {name: 'Unnath Reddy', role: 'CEO'},
    blocks: [
      {
        type: 'p',
        text: [
          'Earlier this week, I found myself in ',
          {b: 'Varanasi'},
          ' for what was meant to be a quick business trip — we were there to complete the registration formalities for one of our upcoming ',
          {b: 'Boutique 8-Bedded Hotel – The Soulful Ghat by Fracspace, located on Shivala Ghat.'},
        ],
      },
      {
        type: 'p',
        text: [
          'But as anyone who’s ever visited Kashi will tell you, the city has a way of turning even the most practical plans into something deeply personal. I was accompanied by ',
          {b: 'three of my colleagues'},
          ', and what we thought would be a quick work trip ended up becoming something much deeper. In a city like Varanasi, the line between ',
          {b: 'work and inner work blurs fast.'},
        ],
      },
      {
        type: 'side',
        uri: 'https://duixj37yn5405.cloudfront.net/appImages/Varanasi3.jpeg',
        alt: 'Narrow lane in old Varanasi',
        aspect: 0.78, // 140 x 180
        text: [
          'There’s something about this place. You walk through the gullies thinking you\'re just heading to your next location, but instead, you’re stepping into centuries of devotion, dust, incense, and stories that feel like they’ve been playing on loop forever. ',
          {b: 'Varanasi doesn’t shout its legacy — it just breathes it.'},
        ],
      },
      {type: 'img', uri: 'https://duixj37yn5405.cloudfront.net/appImages/Varanasi2.jpg', alt: 'Kashi Vishwanath temple', aspect: 1.5},
      {
        type: 'p',
        text: [
          'We woke up at 2:00 AM and made our way to the ',
          {b: 'Kashi Vishwanath Mandir'},
          ' for the ',
          {b: 'Mangala Aarti.'},
          ' That moment... no camera can do justice. Just the sound of bells, chants echoing through the temple, and hundreds of devotees standing in complete surrender. It felt like the world paused for a bit, and we were right where we were meant to be.',
        ],
      },
      {
        type: 'side',
        uri: 'https://duixj37yn5405.cloudfront.net/appImages/Varanasi4.jpg',
        alt: 'Temple in Varanasi',
        aspect: 0.64, // 140 x 220
        text: [
          'The day unfolded beautifully. We visited ',
          {b: 'Durga Mandir'},
          ', glowing in red — powerful, maternal, calming. Then we made our way to the ',
          {b: 'Kaal Bhairav Mandir'},
          ', and the mood instantly shifted — intense, protective, raw. The kind of place where silence says more than words. They say you can\'t stay in Kashi without his permission. I believe we were blessed to be welcomed.',
        ],
      },
      {
        type: 'p',
        text: [
          'We were also fortunate to receive ',
          {b: 'special pujas and darshans'},
          ', including one at a ',
          {b: 'lingam-shaped temple at Assi Ghat'},
          ', tucked away from the main streets. It was quiet, untouched, and deeply grounding — one of those places where even the mind stops talking.',
        ],
      },
      {
        type: 'p',
        text: [
          'In the evening, we headed to ',
          {b: 'Assi Ghat'},
          ' for the ',
          {b: 'Ganga Aarti'},
          ' — and there it was: the fire rituals, the synchronized prayers, the river glowing in orange light. It didn’t feel like a ceremony — it felt like a collective offering from humanity to something higher.',
        ],
      },
      {type: 'img', uri: 'https://duixj37yn5405.cloudfront.net/appImages/Varanasi5.jpg', alt: 'Ganga Aarti at Assi Ghat', aspect: 1.5},
      {
        type: 'p',
        text: [
          'We wanted to walk along the ghats or maybe take a boat ride, but the ',
          {b: 'Ganga had risen unusually high'},
          ', swallowing parts of the steps. ',
          {b: 'Walking or sailing wasn’t possible'},
          ', but honestly, watching the submerged ghats under the moonlight had a beauty of its own. Like the river was quietly reminding us who’s in charge.',
        ],
      },
      {
        type: 'p',
        text: [
          'Yes, we got the property registered, possession received. A team has been deployed to complete final touches and anticipate taking the property live by the end of August. But more than that, we walked away with something harder to describe — ',
          {b: 'a sense of stillness'},
          ', a kind of quiet energy that only a place like Kashi can give. Some cities you visit and check off the list. ',
          {b: 'Varanasi doesn’t let you do that. Varanasi stays.'},
        ],
      },
    ],
  },

  {
    id: 'south-india',
    legacyKey: 'SouthIndia',
    place: 'South India',
    tagline: 'From the road – a journey across South India',
    // Old screen: medium-weight 'FROM THE ROAD' + ' - A JOURNEY ACROSS SOUTH INDIA' (uppercase style).
    title: 'FROM THE ROAD',
    titleAccent: 'A JOURNEY ACROSS SOUTH INDIA',
    date: 'May 19, 2026',
    readMins: 5,
    cover: {uri: 'https://duixj37yn5405.cloudfront.net/Postcard+Images/srisailam1.jpg', alt: 'Srisailam temple'},
    author: {name: 'Unnath Reddy', role: 'CEO'},
    blocks: [
      {type: 'h', text: 'Temples, Time & The Real Meaning of Building'},
      {
        type: 'p',
        text: [
          'Over the last few weeks, I had the opportunity to travel across South India through some of the country’s most sacred temple towns - from the powerful silence of ',
          {b: 'Srisailam'},
          ', to the fire of ',
          {b: 'Arunachalam'},
          ', the devotion of ',
          {b: 'Rameshwaram'},
          ', the cosmic energy of ',
          {b: 'Chidambaram'},
          ', the stillness of ',
          {b: 'Guruvayur'},
          ', and the countless ancient temples hidden between highways, forests, rivers and small towns.',
        ],
      },
      {type: 'p', text: ['What started as a ', {b: 'spiritual yatra'}, ' slowly became something much deeper.']},
      {type: 'img', uri: 'https://duixj37yn5405.cloudfront.net/Postcard+Images/chidambaram.jpg', alt: 'Chidambaram temple', aspect: 1.5},
      {
        type: 'p',
        text: [
          'Somewhere between long road journeys, temple bells, barefoot walks, ancient stone corridors, and seeing structures that have stood strong for over ',
          {b: '1000 years…'},
          ' I began to realize something important:',
        ],
      },
      {
        type: 'p',
        text: [
          'This journey became more than travel. It became a reminder that the strongest foundations are built with patience, vision, and intent. The same philosophy inspires the way we think about experiences, hospitality, and investments.',
        ],
      },
      {
        type: 'quote',
        text: [
          'The people who built these temples were not just constructing buildings. ',
          {b: 'They were creating legacies.'},
          ' They were building experiences, emotions, communities, destinations and stories designed to outlive generations.',
        ],
      },
      {
        type: 'side',
        uri: 'https://duixj37yn5405.cloudfront.net/Postcard+Images/Arunachalam.jpg',
        alt: 'Arunachalam temple',
        aspect: 0.6, // old size: width * 0.25 x 160 (~0.6 on a 390pt-wide phone)
        text: [
          'And that thought stayed with me throughout the ',
          {b: 'journey.'},
          '\n\nEvery great temple town in India was built around more than just faith. It created ',
          {b: 'movement.'},
          ' It created ',
          {b: 'livelihoods.'},
          ' It created ',
          {b: 'hospitality, culture, food, trade, architecture and human connection'},
          ' that continue to thrive centuries later.',
        ],
      },
      {type: 'img', uri: 'https://duixj37yn5405.cloudfront.net/Postcard+Images/Guruvayur1.png', alt: 'Guruvayur temple', aspect: 1.5},
      {type: 'p', text: ['In many ways, this is exactly what we dream of building at ', {b: 'Fracspace.'}]},
      {
        type: 'p',
        text: [
          'Not just ',
          {b: 'properties.'},
          '\nNot just ',
          {b: 'hospitality spaces.'},
          '\nBut ',
          {b: 'destinations'},
          ' people emotionally connect with.\nPlaces where people ',
          {b: 'gather.'},
          '\nPlaces where ',
          {b: 'memories'},
          ' are created.\nPlaces where ',
          {b: 'architecture'},
          ' meets emotion.\nPlaces people ',
          {b: 'return'},
          ' to year after year.',
        ],
      },
      {
        type: 'quote',
        text: [
          'One of the biggest realizations during this journey was how deeply rooted Indians are to experiences that carry ',
          {b: 'meaning.'},
          ' Even today, millions travel across the country not for luxury, but for ',
          {b: 'peace, connection'},
          ' and something they can feel beyond material value.',
        ],
      },
      {type: 'p', text: ['That is a ', {b: 'powerful reminder'}, ' for all of us in real estate and hospitality']},
      {type: 'img', uri: 'https://duixj37yn5405.cloudfront.net/Postcard+Images/Overall+Villa.jpeg', alt: 'Fracspace villa', aspect: 1.5},
      {
        type: 'p',
        text: [
          'At ',
          {b: 'Fracspace'},
          ', whether it is a holiday home, a ',
          {b: 'Dreamscape'},
          ' property, ',
          {b: 'Altaira'},
          ', a retreat, or even a small stay tucked away in nature - our vision has always been to create spaces that people feel attached to emotionally, not just financially.',
        ],
      },
      {type: 'p', text: [{b: 'And perhaps the biggest lesson this journey left me with is this:'}]},
      {
        type: 'list',
        items: [
          ['The ', {b: 'greatest structures'}, ' in history were never built for short-term trends.'],
          ['They were built to ', {b: 'last.'}],
          [
            'Many of these temples took decades - sometimes centuries - to complete. Yet they were created with ',
            {b: 'extraordinary patience, detailing, craftsmanship and long-term thinking. The greatest structures in history were never built for short-term trends.'},
          ],
          [
            'In today’s fast-moving world, we often expect everything ',
            {b: 'instantly.'},
            ' But true ',
            {b: 'value'},
            ', true experiences and true legacies take time to build.',
          ],
        ],
      },
      {
        type: 'p',
        text: [
          'This ',
          {b: 'journey'},
          ' has strengthened our belief that the projects we create henceforth must carry that same philosophy - ',
          {b: 'to build with meaning, to build with emotion'},
          ', and most importantly:',
        ],
      },
      {type: 'p', text: [{b: 'To build to last.'}]},
      {
        type: 'quote',
        text: [
          'Not just for today’s generation, but for ',
          {b: 'generations that come after us.'},
          '\nAs I return from this journey, I come back with:\n• renewed clarity,\n• deeper gratitude,\n• stronger faith,\nand even bigger ',
          {b: 'conviction'},
          ' in what we are building together.',
        ],
      },
      {
        type: 'img',
        uri: 'https://duixj37yn5405.cloudfront.net/Postcard+Images/WhatsApp+Image+2026-05-18+at+10.11.53+AM.jpeg',
        alt: 'Photo from the South India journey',
        aspect: 1.5,
      },
      {type: 'p', text: ['To everyone who has been part of the ', {b: 'Fracspace journey'}, ' so far - ', {b: 'thank you.'}]},
      {
        type: 'p',
        text: [
          'And to those who have ',
          {b: 'travelled with us, invested with us, stayed with us, trusted us and believed in us'},
          ' - this journey only reinforces one thing:',
        ],
      },
      {
        type: 'p',
        text: [
          'We are not just building spaces.\nWe are building ',
          {b: 'legacies, experiences and destinations'},
          ' that we hope people will remember for decades to come.',
        ],
      },
    ],
  },
];

export const postcardById = id => POSTCARDS.find(p => p.id === id || p.legacyKey === id) || null;
