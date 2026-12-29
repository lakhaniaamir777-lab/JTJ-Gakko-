import {
  EVENT_PANEL_IMAGE,
  EVENT_QUIZ_IMAGE,
  EVENT_SHIRITORI_IMAGE,
  HERO_FUJI_IMAGE,
  HERO_KYOTO_WASHI_IMAGE,
  LIBRARY_ARCHIVE_IMAGE,
} from './mediaAssets';

export interface DailyJapanPhoto {
  id: string;
  imageUrl: string;
  title: string;
  jpTitle: string;
  location: string;
  season: string;
  description: string;
}

/** Curated collection using verified bundled artwork so daily photography loads fast with zero broken links. */
const DAILY_JAPAN_COLLECTION: DailyJapanPhoto[] = [
  {
    id: 'fuji-kawaguchiko',
    imageUrl: HERO_FUJI_IMAGE,
    title: 'Mount Fuji at Dawn',
    jpTitle: '朝の富士山',
    location: 'Lake Kawaguchiko, Yamanashi',
    season: 'Autumn / Winter',
    description:
      'Known in Japan as Fuji-san (富士山), Japan’s tallest peak has inspired poets, ukiyo-e artists, and travelers for centuries — symbolizing calm perseverance on a long journey.',
  },
  {
    id: 'kyoto-shoji',
    imageUrl: HERO_KYOTO_WASHI_IMAGE,
    title: 'Shoji Light & Courtyard Calm',
    jpTitle: '障子と中庭',
    location: 'Kyoto, Kansai',
    season: 'Spring',
    description:
      'Traditional translucent washi screens soften morning sunlight, embodying ma (間) — the quiet appreciation of space and pause inside Japanese daily life.',
  },
  {
    id: 'japanese-archive',
    imageUrl: LIBRARY_ARCHIVE_IMAGE,
    title: 'Quiet Cedar Reading Room',
    jpTitle: '静かな図書室',
    location: 'Japanese Study Tradition',
    season: 'Year-round',
    description:
      'Across university campuses in Japan, calm reading halls blend natural cedar timber with garden views to encourage deep focus during exam and research seasons.',
  },
  {
    id: 'tea-lantern',
    imageUrl: EVENT_QUIZ_IMAGE,
    title: 'Warm Paper Lantern & Tea',
    jpTitle: 'お茶と灯り',
    location: 'Neighborhood Gathering',
    season: 'Evening / Autumn',
    description:
      'Sharing tea under soft lantern light reflects ichigo ichie (一期一会) — treasuring each gathering with friends and fellow learners as a once-in-a-lifetime moment.',
  },
  {
    id: 'washi-sakura',
    imageUrl: EVENT_SHIRITORI_IMAGE,
    title: 'Washi Notebook & Sakura',
    jpTitle: '和紙と桜',
    location: 'Spring Study Desk',
    season: 'Spring (Haru)',
    description:
      'April marks both sakura season and the start of the Japanese academic year — a traditional time for opening fresh notebooks, setting goals, and welcoming new beginnings.',
  },
  {
    id: 'campus-hall',
    imageUrl: EVENT_PANEL_IMAGE,
    title: 'University Lecture Hall',
    jpTitle: '大学の講堂',
    location: 'Tokyo / Kansai Campus Life',
    season: 'Year-round',
    description:
      'From morning seminars to lively student circles (サークル), Japanese universities blend rigorous academic research with welcoming international communities.',
  },
];

export function getDailyJapanPhoto(date = new Date()): DailyJapanPhoto {
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - startOfYear.getTime()) / 86_400_000);
  return DAILY_JAPAN_COLLECTION[Math.abs(dayOfYear) % DAILY_JAPAN_COLLECTION.length];
}
