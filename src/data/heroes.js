// United TFI — single source of truth for heroes, palettes, club slugs,
// debate topics, daily polls, ticker lines and the fandom-history notes.
// To add a hero to the directory, append one object to DIRECTORY below.

/** Nine featured heroes: portraits, palettes, opening questions. */
export const FEATURED = [
  {
    slug: 'allu-arjun', name: 'Allu Arjun', tag: 'Icon Star',
    palette: { base: '#9a4a24', deep: '#4a2210', light: '#e7b48c' }, // burnt copper
    film: 'Pushpa 2: The Rule',
    reveal: 'Pushpa never bends. Which scene made your whole row tilt their collars?',
    question: 'The Gangamma jatara sequence in Pushpa 2 — the best single stretch of mass filmmaking this decade?',
    motif: 'beard',
  },
  {
    slug: 'pawan-kalyan', name: 'Pawan Kalyan', tag: 'Power Star',
    palette: { base: '#6e1f2c', deep: '#340b14', light: '#d9a3a6' }, // deep burgundy
    film: 'Gabbar Singh',
    reveal: 'One antakshari in a police station. Still the funniest mass scene in TFI?',
    question: 'Gabbar Singh’s police-station antakshari: what makes it rewatchable after a decade?',
    motif: 'swept',
  },
  {
    slug: 'mahesh-babu', name: 'Mahesh Babu', tag: 'Superstar',
    palette: { base: '#3f5468', deep: '#1b2733', light: '#e8c9a0' }, // slate blue + warm highlights
    film: 'Varanasi',
    reveal: 'Rudhra rides into Varanasi. What do you want from Rajamouli’s first frame?',
    question: 'Pokiri’s climax reveal — did you see it coming, or did the whole theatre gasp with you?',
    motif: 'rudhra',
  },
  {
    slug: 'jr-ntr', name: 'Jr NTR', tag: 'Man of Masses',
    palette: { base: '#9a7a2e', deep: '#463510', light: '#ecd9a0' }, // antique gold
    film: 'RRR',
    reveal: 'A truck, a cage of tigers, an interval. Has any entry topped Bheem’s?',
    question: 'RRR’s interval — Bheem storms the palace with the animals. Best interval block of the decade?',
    motif: 'short',
  },
  {
    slug: 'nani', name: 'Nani', tag: 'Natural Star',
    palette: { base: '#5f7559', deep: '#26331f', light: '#cfdcc0' }, // sage green
    film: 'Jersey',
    reveal: 'No punch dialogue. Just a railway station and a scream. Who else could do it?',
    question: 'What makes the railway station scene in Jersey land so powerfully?',
    motif: 'neat',
  },
  {
    slug: 'prabhas', name: 'Prabhas', tag: 'Rebel Star',
    palette: { base: '#644a63', deep: '#2b1d2b', light: '#d8c1d4' }, // dusty plum
    film: 'Baahubali',
    reveal: 'He lifted a Shivalingam and a whole industry. Where were you when you watched it?',
    question: 'Baahubali: The Beginning — the Shivalingam lift or the Kattappa cliffhanger. Which made the bigger noise in your theatre?',
    motif: 'long',
  },
  {
    slug: 'ram-charan', name: 'Ram Charan', tag: 'Global Star',
    palette: { base: '#2f6466', deep: '#11292a', light: '#b8d6d0' }, // petrol teal
    film: 'Rangasthalam',
    reveal: 'Chitti Babu can’t hear the scene around him. Which silence said the most?',
    question: 'Rangasthalam’s Chitti Babu — which moment proved Charan could carry a film with silence?',
    motif: 'beard',
  },
  {
    slug: 'vijay-deverakonda', name: 'Vijay Deverakonda', tag: 'Rowdy Star',
    palette: { base: '#a26a6c', deep: '#4b2a2c', light: '#ecc9c6' }, // dusty rose
    film: 'Arjun Reddy',
    reveal: 'Pelli Choopulu, Arjun Reddy, Geetha Govindam — which one made you a fan?',
    question: 'Pelli Choopulu to Arjun Reddy in one year. Which performance rewired your idea of a Telugu hero?',
    motif: 'swept',
  },
  {
    slug: 'ravi-teja', name: 'Ravi Teja', tag: 'Mass Maharaja',
    palette: { base: '#7a5236', deep: '#352214', light: '#e2c3a2' }, // warm umber
    film: 'Vikramarkudu',
    reveal: 'Athili Sattibabu or Vikram Rathore — who owns Vikramarkudu?',
    question: 'Vikramarkudu: the comic con man or the cop — which half of Ravi Teja got the louder whistles?',
    motif: 'short',
  },
];

/** Text-only directory. No portraits by design. Append here to extend. */
export const DIRECTORY = [
  { slug: 'chiranjeevi', name: 'Chiranjeevi', tag: 'Megastar', film: 'Indra', question: 'Indra’s “Mokka” scene or Gharana Mogudu’s songs — which Chiranjeevi era would you pick for one more show?' },
  { slug: 'balakrishna', name: 'Balakrishna', tag: 'NBK', film: 'Akhanda', question: 'Akhanda’s temple fight — what did the speakers in your theatre survive?' },
  { slug: 'nagarjuna', name: 'Nagarjuna', tag: 'King', film: 'Shiva', question: 'Shiva’s cycle-chain fight changed Telugu action. What did it change for you?' },
  { slug: 'venkatesh', name: 'Venkatesh', tag: 'Victory', film: 'Drushyam', question: 'Drushyam’s family alibi — the tightest screenplay Venky ever headlined?' },
  { slug: 'rana-daggubati', name: 'Rana Daggubati', tag: 'Bhallaladeva', film: 'Baahubali', question: 'Bhallaladeva’s chariot in the war — is he TFI’s most stylish villain?' },
  { slug: 'ram-pothineni', name: 'Ram Pothineni', tag: 'Ustaad', film: 'iSmart Shankar', question: 'iSmart Shankar’s energy: best Telangana-dialect performance by a mainstream lead?' },
  { slug: 'naga-chaitanya', name: 'Naga Chaitanya', tag: 'Yuva Samrat', film: 'Majili', question: 'Majili’s cricket-and-heartbreak arc — Chay’s most lived-in performance?' },
  { slug: 'nithiin', name: 'Nithiin', tag: 'Youth Star', film: 'Bheeshma', question: 'Bheeshma’s organic-farming comedy — underrated or rightly a crowd favourite?' },
  { slug: 'gopichand', name: 'Gopichand', tag: 'Macho Star', film: 'Jayam', question: 'Gopichand started as the villain in Jayam. Best hero-from-villain arc in TFI?' },
  { slug: 'jagapathi-babu', name: 'Jagapathi Babu', tag: 'JB', film: 'Legend', question: 'From family hero to Legend’s Jitendra — the most successful second innings in TFI?' },
  { slug: 'srikanth', name: 'Srikanth', tag: 'Family Hero', film: 'Pelli Sandadi', question: 'Pelli Sandadi’s songs still play at weddings. Which one owns your playlist?' },
  { slug: 'sumanth', name: 'Sumanth', tag: 'Akkineni', film: 'Malli Raava', question: 'Malli Raava’s quiet romance — does Telugu cinema need more films like it?' },
  { slug: 'allari-naresh', name: 'Allari Naresh', tag: 'Comedy King', film: 'Naandhi', question: 'Naandhi proved the comedy star could carry a courtroom drama. Which scene sold you?' },
  { slug: 'sharwanand', name: 'Sharwanand', tag: 'Sharwa', film: 'Prasthanam', question: 'Prasthanam’s Mitra — Sharwa’s best performance before he became a lead?' },
  { slug: 'varun-tej', name: 'Varun Tej', tag: 'Mega Prince', film: 'Fidaa', question: 'Fidaa’s Varun and Bhanumathi — which Sekhar Kammula moment lands best?' },
  { slug: 'sai-dharam-tej', name: 'Sai Durgha Tej', tag: 'Supreme Hero', film: 'Virupaksha', question: 'Virupaksha’s village mystery — scariest Telugu interval in years?' },
  { slug: 'adivi-sesh', name: 'Adivi Sesh', tag: 'Major', film: 'Goodachari', question: 'Goodachari on a modest budget — what did it teach TFI about spy thrillers?' },
  { slug: 'sree-vishnu', name: 'Sree Vishnu', tag: 'Samajavaragamana', film: 'Samajavaragamana', question: 'Samajavaragamana’s family chaos — the best Telugu comedy of the 2020s?' },
  { slug: 'teja-sajja', name: 'Teja Sajja', tag: 'HanuMan', film: 'HanuMan', question: 'HanuMan’s final act on a fraction of a tentpole budget. Which shot gave you goosebumps?' },
  { slug: 'vishwak-sen', name: 'Vishwak Sen', tag: 'Mass Ka Das', film: 'Ee Nagaraniki Emaindi', question: 'Ee Nagaraniki Emaindi — which friend in the group are you?' },
  { slug: 'naga-shaurya', name: 'Naga Shaurya', tag: 'Shaurya', film: 'Oohalu Gusagusalade', question: 'Oohalu Gusagusalade’s gentle humour — what made it stick?' },
  { slug: 'siddhu-jonnalagadda', name: 'Siddhu Jonnalagadda', tag: 'Tillu', film: 'DJ Tillu', question: 'DJ Tillu’s dialogue rhythm — whose one-liner do you still quote?' },
  { slug: 'nikhil-siddhartha', name: 'Nikhil Siddhartha', tag: 'Karthikeya', film: 'Karthikeya 2', question: 'Karthikeya 2 travelled far beyond Telugu states. What made the mystery work?' },
  { slug: 'sundeep-kishan', name: 'Sundeep Kishan', tag: 'Sundeep', film: 'Venkatadri Express', question: 'Venkatadri Express — best train-set comedy in Telugu?' },
  { slug: 'kiran-abbavaram', name: 'Kiran Abbavaram', tag: 'KA', film: 'KA', question: 'KA’s climax twist — earned or just clever?' },
  { slug: 'akhil-akkineni', name: 'Akhil Akkineni', tag: 'Akkineni', film: 'Most Eligible Bachelor', question: 'Most Eligible Bachelor — what should Akhil’s next big swing look like?' },
];

import fs from 'node:fs';
const PHOTO_DIR = new URL('../../public/portraits/photos/', import.meta.url);
const photoFor = (slug) => {
  for (const ext of ['webp', 'jpg', 'png']) if (fs.existsSync(new URL(`${slug}.${ext}`, PHOTO_DIR))) return `/portraits/photos/${slug}.${ext}`;
  return null;
};
export const HEROES = [
  ...FEATURED.map(h => ({ ...h, featured: true, photo: photoFor(h.slug) })),
  ...DIRECTORY.map(h => ({ ...h, featured: false })),
];

// Guard against duplicate clubs at startup.
{
  const seen = new Set();
  for (const h of HEROES) {
    if (seen.has(h.slug)) throw new Error(`Duplicate hero slug: ${h.slug}`);
    seen.add(h.slug);
  }
}

export const HERO_BY_SLUG = new Map(HEROES.map(h => [h.slug, h]));

/** Interval Fight Club debate formats. */
export const TOPICS = [
  { slug: 'entry-scene', tag: '#EntryScene', name: 'Entry Scene', question: 'Your hero gets ten seconds to enter the frame. Which entrance earns the first whistle?', invite: 'One entrance scene each.' },
  { slug: 'interval-bang', tag: '#IntervalBang', name: 'Interval Bang', question: 'Which interval made the whole row forget it had ordered popcorn?', invite: 'One interval block each.' },
  { slug: 'dialogue-delivery', tag: '#DialogueDelivery', name: 'Dialogue Delivery', question: 'One line and the whole theatre joins in. Which delivery wins?', invite: 'One dialogue each.' },
  { slug: 'birthday-dp', tag: '#BirthdayDP', name: 'Birthday DP', question: 'Your whole club gets one birthday display picture. Which film still do you pick, and what’s the caption?', invite: 'One birthday DP each.' },
  { slug: 'comeback-post', tag: '#ComebackPost', name: 'Comeback Post', question: 'The shoot resumes. Your club gets one line to bring the timeline back to life. What do you post?', invite: 'One comeback post each.' },
];
export const TOPIC_BY_SLUG = new Map(TOPICS.map(t => [t.slug, t]));

/** General rooms. */
export const ADDA_ROOMS = [
  { slug: 'cinema-adda', name: 'Cinema Adda', spoilers: false, question: 'Spoiler-free zone. What did you watch this week, and would you send a friend?' },
  { slug: 'spoiler-room', name: 'Spoiler Room', spoilers: true, question: 'Endings, twists and post-credit scenes. Name the film at the top of your post.' },
];

/** Daily battle — rotates at midnight IST. Index = IST day number mod length. */
export const DAILY_POLLS = [
  { id: 'rrr-vs-pushpa-interval', question: 'Which interval would you relive in a packed theatre?', options: ['RRR', 'Pushpa: The Rise'] },
  { id: 'pokiri-vs-gabbar-singh', question: 'One mass rewatch tonight. Which one?', options: ['Pokiri', 'Gabbar Singh'] },
  { id: 'jersey-vs-rangasthalam', question: 'Which climax left you quieter walking out?', options: ['Jersey', 'Rangasthalam'] },
  { id: 'baahubali-vs-rrr-scale', question: 'Which Rajamouli spectacle hit harder on the big screen?', options: ['Baahubali 2', 'RRR'] },
  { id: 'arjun-reddy-vs-geetha-govindam', question: 'Which Vijay Deverakonda film gets the late-night rewatch?', options: ['Arjun Reddy', 'Geetha Govindam'] },
  { id: 'vikramarkudu-vs-kick', question: 'Peak Ravi Teja energy?', options: ['Vikramarkudu', 'Kick'] },
  { id: 'athadu-vs-khaleja', question: 'Trivikram + Mahesh. Which one would you defend at the interval?', options: ['Athadu', 'Khaleja'] },
  { id: 'janatha-garage-vs-temper', question: 'Which Jr NTR performance gets your vote?', options: ['Temper', 'Janatha Garage'] },
];

/** Ticker. kind: 'original' (United TFI copy) or 'fan' (credited fan chant). */
export const TICKER = [
  { text: 'TFI Baagundali.', kind: 'original' },
  { text: 'One ticket. Nine fan clubs.', kind: 'original' },
  { text: 'Jai Balayya!', kind: 'fan', credit: 'Gulte', url: 'https://www.gulte.com/movienews/150701/jai-balayya-became-the-new-anthem-for-all' },
  { text: 'Pick a side. Bring a scene.', kind: 'original' },
  { text: 'Whistle at the entry. Argue at the interval.', kind: 'original' },
  { text: 'Jai Babu!', kind: 'fan', credit: 'Deccan Chronicle', url: 'https://www.deccanchronicle.com/southern-states/telangana/mahesh-babu-fans-chant-jai-babu-in-hyderabad-metro-1851592' },
  { text: 'Challenge the take. Respect the fan.', kind: 'original' },
];

/** "When the timeline was the theatre." Documented events → playable debates. */
export const HISTORY = [
  {
    year: '2019',
    title: 'The birthday-hashtag relay',
    account: 'Mahesh Babu’s fans pushed a birthday hashtag past the 24-hour mark Pawan Kalyan’s fans had set the year before. Pawan’s fans answered on his birthday, and the race carried on into 2020 with common display pictures (CDPs). Outlets reported different totals; none are audited.',
    source: 'Filmibeat, Aug 2019',
    url: 'https://www.filmibeat.com/telugu/news/2019/mahesh-babu-fans-beat-pawan-kalyan-s-birthday-celebration-tag-with-happybirthdayssmb-288459.html',
    game: 'The new game: forget tweet counts. Your club gets one birthday DP. Pick the still and write the caption.',
    cta: 'Play #BirthdayDP', topic: 'birthday-dp', pair: ['mahesh-babu', 'pawan-kalyan'],
  },
  {
    year: '2021',
    title: 'One poster, the year’s most quoted tweet',
    account: 'Twitter India’s 2021 year-in-review named Mahesh Babu’s tweet sharing the Sarkaru Vaari Paata poster the most quote-tweeted entertainment tweet of the year (1 January – 15 November 2021).',
    source: 'The News Minute, Dec 2021',
    url: 'https://www.thenewsminute.com/flix/vijay-keerthy-suresh-mahesh-babu-south-indian-actors-films-topped-twitter-trends-158741',
    game: 'The new game: a shoot resumes after a long wait. Your club gets one line to wake the timeline up.',
    cta: 'Play #ComebackPost', topic: 'comeback-post', pair: ['mahesh-babu', 'jr-ntr'],
  },
  {
    year: '2025',
    title: 'Rudhra’s entry, staged live',
    account: 'At a Hyderabad event on 15 November 2025, S.S. Rajamouli revealed the title Varanasi and a first glimpse of Mahesh Babu as Rudhra riding a bull, trident in hand.',
    source: 'Outlook India, Nov 2025',
    url: 'https://www.outlookindia.com/art-entertainment/south-cinema/ss-rajamoulis-film-with-mahesh-babu-is-titled-varanasi-check-out-first-glimpse',
    game: 'The new game: ten seconds, one frame. Pitch your hero’s entry against a rival’s.',
    cta: 'Play #EntryScene', topic: 'entry-scene', pair: ['mahesh-babu', 'prabhas'],
  },
];

export const LIMITS = { bodyMax: 500, aliasMin: 2, aliasMax: 24, reportReasonMax: 200 };

/**
 * Optional photographs, from Wikimedia Commons or the cited film-still sources.
 * `npm run fetch-photos` downloads 600px versions into public/portraits/photos/. A hero uses its photo
 * only when the file exists; otherwise the engraved SVG plate is shown. Credits render on the
 * guidelines page and under each club header.
 */
export const PHOTOS = {
  'allu-arjun': { title: 'Allu Arjun at Pushpa 2 The Rule meet.jpg', author: 'Bollywood Hungama', license: 'CC BY 3.0' },
  'pawan-kalyan': { title: 'Pawan Kalyan at Janasena meeting in 2019 (2).jpg', author: 'Ready 2 Release', license: 'CC BY 3.0' },
  // UNLICENSED: studio still chosen by the site owner. Swap for a Commons photo if a takedown request arrives.
  'mahesh-babu': { title: 'Mahesh Babu in Varanasi', unlicensed: true, note: 'Image supplied by the site owner; rights belong to their owners' },
  'jr-ntr': { title: 'N. T. Rama Rao Jr. in 2021.jpg', author: 'Dani Charles, Silverscreen Media', license: 'CC BY-SA 3.0' },
  'nani': { title: 'Nani at an interview for film companion (cropped).png', author: 'Film Companion South', license: 'CC BY 3.0' },
  // UNLICENSED: photoshoot image chosen by the site owner.
  'prabhas': { title: 'Prabhas photoshoot', unlicensed: true, note: 'Image supplied by the site owner; rights belong to their owners' },
  'ram-charan': { title: 'Ram Charan 2024.jpg', author: 'Bollywood Hungama', license: 'CC BY 3.0' },
  'vijay-deverakonda': { title: 'Vijay Deverakonda at NOTA pressmeet.jpg', author: 'Dani Charles, Silverscreen.in', license: 'CC BY-SA 3.0' },
  'ravi-teja': { title: 'Ravi Teja in Dhamaka promotions 2022 (cropped).png', author: 'People Media Factory', license: 'CC BY 3.0' },
};
/** Second photographs used only on the sign-in / sign-up screen (public/portraits/join/), all Wikimedia Commons. */
export const JOIN_PHOTOS = {
  // UNLICENSED entries below (marked) were chosen by the site owner; the rest are Wikimedia Commons.
  'prabhas': { title: 'Prabhas film poster', unlicensed: true, note: 'Image supplied by the site owner; rights belong to their owners' },
  'mahesh-babu': { title: 'Mahesh Babu in Varanasi', unlicensed: true, note: 'Image supplied by the site owner; rights belong to their owners' },
  'pawan-kalyan': { title: 'Pawan Kalyan at Janasena meeting in 2019.jpg', author: 'Ready 2 Release', license: 'CC BY 3.0' },
  'jr-ntr': { title: 'Jr NTR photoshoot', unlicensed: true, note: 'Image supplied by the site owner; rights belong to their owners' },
  'allu-arjun': { title: 'Allu Arjun in Pushpa 2: The Rule', unlicensed: true, note: 'Image supplied by the site owner; rights belong to their owners' },
  'ram-charan': { title: 'Ram Charan at Game Changer trailer launch.jpg', author: 'Bollywood Hungama', license: 'CC BY 3.0' },
};
export const photoPageUrl = (title) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replace(/ /g, '_'))}`;
