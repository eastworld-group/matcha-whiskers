import type { Mood, Speaker, StoryLine } from '../shared/types';

/** Names on the chat boxes. */
export const CAST: Readonly<Record<Speaker, string>> = {
  grandma: 'Grandma Hana', chasen: 'Chasen', tetsu: 'Old Tetsu', soba: 'Soba', sumi: 'Sumi',
  kasa: 'Kasa', mochi: 'Mochi', kuri: 'Kuri', goma: 'Goma', postie: 'Postie', yuzu: 'Yuzu', anko: 'Anko', kabocha: 'Kabocha', ohagi: 'Ohagi',
};

/** Told by nobody. */
const tell = (shot: StoryLine['shot'], text: string): StoryLine => ({ shot, text });
/** Said by a cat. */
const say = (shot: StoryLine['shot'], who: Speaker, text: string, mood: Mood = 'idle'): StoryLine => ({ shot, who, text, mood });
/** A page with only the name of the chapter. */
const chapter = (title: string, text: string): StoryLine => ({ shot: 'title', title, text });

/** Before each day, told once. Short lines, one tap each. */
export const STORY: Readonly<Record<number, readonly StoryLine[]>> = {
  1: [
    chapter('Chapter 1', 'The promise'),
    tell('cloth', 'Behind an old tea house, something sleeps under a cloth.'),
    tell('gust', 'One spring morning, the wind gets curious.'),
    tell('asleep', 'Oh! Somebody is inside.'),
    say('awake', 'grandma', 'Mm…? A visitor! Forgive me. I only come here to dream a little.'),
    say('awake', 'grandma', 'I am Grandma Hana. And this sleepy one is Chasen.', 'happy'),
    say('photo', 'grandma', 'Grandpa and I painted this truck. We wanted to bring our matcha to the whole world.'),
    say('photo', 'grandma', 'We never got past that hill. Now he is gone, and the truck only sleeps.', 'sad'),
    say('rain', 'grandma', 'That winter, a wet kitten cried at my window. I made him one warm bowl of matcha.'),
    say('rain', 'grandma', 'He drank it all. And he never left.', 'happy'),
    say('spill', 'grandma', 'I would still make it for everyone. But my old paws shake now.', 'sad'),
    tell('promise', 'Chasen picks up Grandpa’s whisk.'),
    say('promise', 'chasen', 'Mrrp!', 'happy'),
    say('promise', 'grandma', 'You want to bring our tea to the whole world? Oh, my brave boy.', 'happy'),
    { ...say('promise', 'grandma', 'And you, kind visitor. Will you help us?'), answer: 'Yes, I will!' },
    tell('open', 'Then up with the shutter. The first guests are here!'),
  ],
  2: [
    say('home', 'grandma', 'New tyres! Grandpa would have danced around them.', 'happy'),
    say('home', 'grandma', 'The twins are coming today. They never agree on anything, except tea.'),
  ],
  3: [
    say('home', 'grandma', 'The chimney still works! Grandpa toasted dango on it for my birthday.', 'happy'),
    say('home', 'grandma', 'He burned the first ten. I ate every one.'),
  ],
  4: [
    say('home', 'soba', 'Grandma Hana fed me all winter. Let me sift for you!', 'happy'),
    say('home', 'grandma', 'And watch out for the kitten at the grill. It is small, but so quick.'),
  ],
  5: [
    say('home', 'ohagi', 'Hana! Your old recipe was in my jam jar all along!', 'happy'),
    say('home', 'grandma', 'My matcha cake! Grandpa always asked for the slice with the biggest strawberry.', 'happy'),
  ],
  6: [
    say('photo', 'grandma', 'Tonight we light the lanterns. He and I did it every year.'),
    say('photo', 'chasen', 'Mrrp?'),
    say('photo', 'grandma', 'Yes, dear. We light one for him, too.', 'sad'),
  ],
  7: [
    say('goodbye', 'grandma', 'Somebody must keep the kettle warm here. So go, my dears, and tell me everything.'),
    say('goodbye', 'chasen', 'Mrrp…'),
    tell('goodbye', 'Chasen waves until the hill is very small.'),
    chapter('Chapter 2', 'City of lights'),
    tell('tokyo', 'The truck rolls all night. In the morning, a train hums over the bridge.'),
    tell('tokyo', 'Nobody knows them here. Time to make some tea.'),
  ],
  8: [
    say('tokyo', 'sumi', 'I watched your kettle all night. You pour too fast. May I?'),
    say('tokyo', 'chasen', 'Mrrp!', 'happy'),
  ],
  9: [
    say('photo', 'grandma', '“Dear Chasen, the kettle is warm and the house is very quiet. Do you eat well?”'),
    say('photo', 'grandma', '“I put a blanket on your cushion. Now it looks less empty.”', 'sad'),
    tell('tokyo', 'Chasen reads the letter three times. Then he ties on his apron.'),
  ],
  10: [
    say('stall', 'tetsu', 'Wait. That whisk on your roof. I know that whisk!'),
    say('stall', 'tetsu', 'A young cat learned to make matcha right here, at my stall. All day long he talked about one girl. Hana.', 'happy'),
    say('stall', 'chasen', 'Mrrp!!', 'happy'),
  ],
  11: [
    say('letter', 'tetsu', 'He left this here. “For the day we come back together,” he said. So I kept it safe.'),
    tell('letter', '“Hana, if you read this, we made it past the hill. One bowl is yours, and one is mine.”'),
    tell('letter', 'Chasen knows what to do. He writes to Grandma.'),
  ],
  12: [
    say('tokyo', 'tetsu', 'She is coming on the last train tonight! I swept the whole street. Twice.', 'happy'),
    say('tokyo', 'chasen', 'Mrrp!', 'happy'),
  ],
};

/** After a day, before its evening. Told once. */
export const ENDINGS: Readonly<Record<number, readonly StoryLine[]>> = {
  6: [
    say('photo', 'grandma', 'Look! Behind the last lantern. Grandpa’s key, and his map.', 'happy'),
    say('photo', 'grandma', 'The first cross is on Tokyo. He never told me why.'),
  ],
  12: [
    say('reunion', 'grandma', 'So this is Tokyo. Oh. It smells just like his coat.', 'sad'),
    say('reunion', 'chasen', 'Mrrp!', 'happy'),
    say('bowls', 'grandma', 'Two bowls. You silly old cat. You waited here for me all this time.', 'sad'),
    say('bowls', 'grandma', 'Come, Chasen. His bowl is yours now.', 'happy'),
    tell('bowls', 'The tea is warm. The next cross on the map is Seoul.'),
    { ...say('reunion', 'grandma', 'Shall we?', 'happy'), answer: 'To be continued' },
  ],
};
