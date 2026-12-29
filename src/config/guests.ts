import type { GardenId, GuestId, HabitId } from '../shared/types';

export interface Regular {
  readonly name: string;
  readonly habit: HabitId;
  /** The habit shows from this day on, so the player meets one new habit at a time. */
  readonly from: number;
  /** The garden piece this cat comes to sit beside once it is a friend. */
  readonly likes: GardenId;
  /** The page in the guest book: what the cat is like, and what earns its heart. */
  readonly about: string;
  readonly wish: string;
}

/** Who the guests are. A new guest is new data here. What a habit does is decided in `src/logic/DayRun.ts`. */
export const GUESTS: Readonly<Record<GuestId, Regular>> = {
  kasa: { name: 'Kasa', habit: 'patient', from: 1, likes: 'tea', about: 'Has all the time in the world', wish: 'Happy with every bowl' },
  postie: { name: 'Postie', habit: 'hurry', from: 2, likes: 'stones', about: 'Has one more letter to bring', wish: 'Serve while it steams' },
  mochi: { name: 'Mochi', habit: 'nap', from: 3, likes: 'cushion', about: 'Nods off when it takes long', wish: 'Before the nap, or silky foam to wake up to' },
  kuri: { name: 'Kuri', habit: 'twins', from: 4, likes: 'swing', about: 'Never without Goma', wish: 'Serve the twins together' },
  goma: { name: 'Goma', habit: 'twins', from: 4, likes: 'swing', about: 'Never without Kuri', wish: 'Serve the twins together' },
  ohagi: { name: 'Ohagi', habit: 'encore', from: 5, likes: 'chime', about: 'One bowl is never enough', wish: 'Bring the second one warm' },
  anko: { name: 'Anko', habit: 'sweet', from: 6, likes: 'bench', about: 'Dessert first, please', wish: 'Send the sweet before the tea' },
  yuzu: { name: 'Yuzu', habit: 'hum', from: 7, likes: 'fountain', about: 'Hums, and foam grows faster', wish: 'Silky foam for a song' },
  kabocha: { name: 'Kabocha', habit: 'chat', from: 8, likes: 'lantern', about: 'Tells stories, so others wait gladly', wish: 'Never serve while alone' },
  yuki: { name: 'Yuki', habit: 'chilly', from: 13, likes: 'bath', about: 'Feels the cold. A sweet warms her up', wish: 'Serve while it steams' },
  kumo: { name: 'Kumo', habit: 'dreamy', from: 15, likes: 'pond', about: 'Needs a while to choose', wish: 'Serve while it steams' },
  sakura: { name: 'Sakura', habit: 'gourmet', from: 17, likes: 'maple', about: 'Knows tea very well', wish: 'Only silky foam' },
  tako: { name: 'Tako', habit: 'cheer', from: 19, likes: 'lights', about: 'Cheers, and a lantern lights up', wish: 'Cheers for silky foam' },
};

/** The order of the pages: as you meet them on the road. */
export const REGULARS = Object.keys(GUESTS) as readonly GuestId[];
