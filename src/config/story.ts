import type { Mood, Speaker, StoryLine } from '../shared/types';

/** Names on the chat boxes. */
export const CAST: Readonly<Record<Speaker, string>> = {
  grandma: 'Grandma Hana', chasen: 'Chasen', tetsu: 'Old Tetsu', take: 'Master Take', soba: 'Soba', sumi: 'Sumi',
  kasa: 'Kasa', mochi: 'Mochi', kuri: 'Kuri', goma: 'Goma', postie: 'Postie', yuzu: 'Yuzu', anko: 'Anko', kabocha: 'Kabocha', ohagi: 'Ohagi',
  yuki: 'Yuki', kumo: 'Kumo', sakura: 'Sakura', tako: 'Tako',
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
    chapter('Matcha Whiskers', 'The promise'),
    tell('cloth', 'Behind an old tea house, something sleeps under a cloth.'),
    tell('gust', 'One spring morning, the wind gets curious.'),
    tell('asleep', 'Oh! Somebody is inside.'),
    say('awake', 'grandma', 'Mm…? A visitor! Forgive me. I only come here to dream a little.'),
    say('awake', 'grandma', 'I am Grandma Hana. And this sleepy one is Chasen.', 'happy'),
    { ...say('awake', 'grandma', 'Brr, the morning is still cold. Would you whisk me a bowl of matcha?'), answer: 'With pleasure!', bowl: true },
    say('awake', 'grandma', 'Mmm… Warm, all the way down to my tail.', 'happy'),
    say('awake', 'grandma', 'You know, it tastes just like his.', 'sad'),
    say('photo', 'grandma', 'Grandpa and I painted this truck. We wanted to bring our matcha to every corner of Japan.'),
    say('photo', 'grandma', 'We never got past that hill. Now he is gone, and the truck only sleeps.', 'sad'),
    say('rain', 'grandma', 'That winter, a wet kitten cried at my window. I made him one warm bowl of matcha.'),
    say('rain', 'grandma', 'He drank it all. And he never left.', 'happy'),
    say('spill', 'grandma', 'I would still make it for everyone. But my old paws shake now.', 'sad'),
    tell('promise', 'Chasen picks up Grandpa’s whisk.'),
    say('promise', 'chasen', 'Mrrp!', 'happy'),
    say('promise', 'grandma', 'You want to take our tea all around Japan? Oh, my brave boy.', 'happy'),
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
    chapter('Chapter 1', 'City of lights'),
    tell('tokyo', 'The truck rolls all night. In the morning, a train hums over the bridge.'),
    tell('tokyo', 'New streets, new lights. And the friends from home took the early train to cheer!'),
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
  13: [
    chapter('Chapter 2', 'Around Japan'),
    say('map', 'grandma', 'Three more crosses. All in Grandpa’s wobbly red pencil.'),
    say('map', 'grandma', 'One summer he was gone for weeks. “Visiting my brother,” he said. He has no brother!', 'happy'),
    tell('snow', 'The first cross lies far in the north. In Hokkaido.'),
    say('snow', 'grandma', 'He promised me snow on our wedding day. But it only rained, and we danced in the kitchen.'),
    say('snow', 'grandma', 'Look, my dear. Now it is snowing.', 'sad'),
    say('snow', 'chasen', 'Mrrp?!', 'happy'),
  ],
  14: [
    say('lodge', 'yuki', 'So you are Hana. He sat by this stove and told me you have the coldest paws in Japan.', 'happy'),
    say('lodge', 'yuki', 'He left you a note. Finish your day first. It is a note for a quiet evening.'),
  ],
  15: [
    say('map', 'grandma', 'Look, no cross here. Only a round tea stain. He never could put a cup down straight!', 'happy'),
    tell('fog', 'Mt Fuji must be right here. But everything is white.'),
    say('fog', 'chasen', 'Mrrp?'),
    say('fog', 'kumo', 'Shh. She is shy today. I am Kumo. I keep the hut, the kettle and the big bell.'),
    say('fog', 'kumo', 'A loud cat with a blue headband waited here once. Three mornings! He saw nothing but fog.', 'happy'),
  ],
  16: [
    tell('fog', 'In the hut book, in wobbly red pencil: “Day one, fog. Day two, fog. Day three, fog. Lovely tea, though.”'),
    say('fog', 'grandma', 'All that way, and he never saw her. Was he very sad?', 'sad'),
    say('fog', 'kumo', 'Not at all. “She is there,” he said. “I only cannot see her.” And then he waved at the fog.', 'happy'),
  ],
  17: [
    say('map', 'grandma', 'Kyoto! When I was young, I poured tea here. And every day at four, the same cat came in.', 'happy'),
    say('teahouse', 'grandma', 'Thirty days he ordered matcha. And thirty days he made a face like a lemon!', 'happy'),
    say('teahouse', 'grandma', 'I asked him, “Why do you order it, if it is so bitter?” He turned red and dropped the cup.', 'happy'),
    say('teahouse', 'grandma', 'Then he was gone. A whole year. He came back with a whisk, and he had learned to make it himself.'),
    say('teahouse', 'chasen', 'Mrrp!', 'happy'),
  ],
  18: [
    say('carver', 'take', 'That big whisk on your roof is mine! I carved it for a cat who could not stop talking.', 'happy'),
    say('carver', 'grandma', 'It is old now. It has lost so many hairs. Like me.', 'sad'),
    say('carver', 'take', 'It wore out by giving, Hana. That is nothing to be sad about.', 'happy'),
    say('carver', 'take', 'And he ordered a second one. A very small one. I asked him, for whom?'),
    say('carver', 'take', '“For whoever comes after me,” he said. It has waited here for years.'),
    tell('whisk', 'Chasen holds out his paws. It fits exactly.'),
    say('whisk', 'grandma', 'He never met you, my boy. But he was already thinking of you.', 'sad'),
  ],
  // The turn: the promise nearly breaks, and everything they gave away comes back.
  19: [
    tell('storm', 'On the road to Osaka, the storm comes. One wheel sinks into the mud.'),
    say('storm', 'grandma', 'The photo got wet. Chasen, his face is gone.', 'sad'),
    say('storm', 'grandma', 'I already forget his voice. Now I have lost his smile, too.', 'sad'),
    say('storm', 'grandma', 'We came past the hill. That is far enough. Let us go home.', 'sad'),
    say('storm', 'chasen', '…', 'sad'),
    tell('warm', 'Chasen lights the little stove. He whisks, all alone, with the smallest whisk.'),
    say('warm', 'chasen', 'Mrrp.'),
    say('warm', 'grandma', 'One warm bowl, in the rain. That is how I found you.', 'sad'),
    say('warm', 'grandma', 'It tastes like his. Oh, Chasen. “She is there. I only cannot see her.”', 'sad'),
    say('warm', 'grandma', 'He is still here, too. I only cannot see him. Well then, I will wave.', 'happy'),
    tell('friends', 'Then there are lights on the road. One, two, a whole row of them.'),
    say('friends', 'yuki', 'Kumo rang the big bell for us! Did you think we would let you stand in the rain?', 'happy'),
    say('friends', 'tetsu', 'You gave a warm bowl to everyone you met. Tonight it comes back to you.', 'happy'),
    say('friends', 'take', 'Everybody push! Not you, Hana. You keep the tea warm.', 'happy'),
    say('friends', 'grandma', 'Then we drive on. All the way!', 'happy'),
    say('festival', 'tako', 'Welcome to Osaka! Eat, dance, and never go to bed!', 'happy'),
  ],
  20: [
    say('festival', 'tako', 'Tonight the river blooms! The biggest fireworks of the whole summer!', 'happy'),
    say('festival', 'grandma', 'The big ones? Oh. I have never seen them.'),
    say('under', 'grandma', 'Every summer Grandpa said, “Next year, Hana.” And then, far away, came the first boom.'),
    say('under', 'grandma', 'And there he was, my brave, loud cat. Under the table! “I lost a button,” he said.', 'happy'),
    say('under', 'grandma', 'Every summer, the same button. So we stayed home, with one tiny sparkler. The quiet kind.', 'happy'),
    say('festival', 'chasen', 'Mrrp!', 'happy'),
    tell('festival', 'Chasen has already packed the blanket.'),
  ],
  21: [
    say('festival', 'tako', 'A cat with a blue headband once sang on my stage. Terribly! He dedicated it to a Hana.', 'happy'),
    say('festival', 'grandma', 'Oh no. Not the song about the radish.'),
    say('festival', 'tako', 'That one! Tonight the stage is yours, Hana. Make us a bowl of your matcha!', 'happy'),
    say('festival', 'grandma', 'In front of everyone? With these paws?', 'sad'),
    say('festival', 'chasen', 'Mrrp.'),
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
    tell('bowls', 'The tea is warm. And on the map, three more crosses are waiting.'),
    { ...say('reunion', 'grandma', 'I packed my bag, you know. Is there room for one more?', 'happy'), answer: 'Always!' },
  ],
  14: [
    tell('note', '“Hana. Make it warm, so nobody has to walk home cold.”'),
    say('lodge', 'grandma', 'So that is why he always held my paws.', 'sad'),
    say('lodge', 'yuki', 'A warm cup is a small thing. But the small things are what we remember.', 'happy'),
  ],
  16: [
    tell('fog', 'One last bowl, early in the cold morning. Nobody says a word.'),
    tell('fog', 'And then, very softly, the clouds let go.'),
    say('sunrise', 'chasen', 'Mrrp…'),
    say('sunrise', 'grandma', 'There she is. And she was there the whole time.', 'sad'),
    say('sunrise', 'kumo', 'What we love does not go away. Sometimes there are only clouds in front of it.'),
    tell('sunrise', 'Grandma waves at the mountain. Once for herself, and once for him.'),
  ],
  18: [
    tell('note', '“Hana. Make it slowly, so there is time to talk.”'),
    say('whisk', 'grandma', 'And how he talked! I would give anything for one more of his long stories.', 'sad'),
    say('whisk', 'chasen', 'Mrrp. Mrrp mrrp. Mrrp!', 'happy'),
    say('whisk', 'grandma', 'Yes. Exactly like that.', 'happy'),
  ],
  19: [
    tell('dance', 'That night, all of Osaka dances around the drum.'),
    say('dance', 'grandma', 'I have not danced since our kitchen. My paws forgot how.', 'sad'),
    say('dance', 'tako', 'Then your paws have waited long enough!', 'happy'),
    tell('dance', 'One small step. Then another. And then she forgets to count.'),
  ],
  20: [
    tell('river', 'The last cup is washed. Everybody finds a place by the river.'),
    say('river', 'tako', 'Now! Look up!', 'happy'),
    tell('river', 'Boom! And the whole sky opens, like a flower.'),
    say('river', 'grandma', 'Oh, how beautiful! Chasen, did you see… Chasen?', 'happy'),
    say('sparkler', 'grandma', 'There you are. Under my shawl. Did you lose a button, too?', 'happy'),
    say('sparkler', 'grandma', 'You do not have to be brave, my dear. We start with a small one. The quiet kind.'),
    tell('sparkler', 'One tiny light. And slowly, one ear comes out.'),
    say('sparkler', 'chasen', 'Mrrp…?'),
    say('river', 'chasen', 'Mrrp!!', 'happy'),
    say('river', 'sakura', 'They bloom only for a moment. Maybe that is why everybody looks up together.'),
    say('river', 'grandma', '“Next year, Hana.” He said it every single summer.', 'sad'),
    say('river', 'grandma', 'Well, my dear. It is next year. And you were right to wait. Look who came along.', 'happy'),
  ],
  21: [
    tell('together', 'Her paws shake. Then two small paws close around them.'),
    tell('together', 'Together they whisk. Slowly, and warm. Not one drop is spilled.'),
    say('together', 'grandma', 'You were once so small and wet. And now you hold my paws.', 'happy'),
    say('festival', 'tako', 'Wait, Hana! I found something behind the stage. I think it belongs to you.', 'happy'),
    say('song', 'grandma', 'There he is! There is his silly smile!', 'happy'),
    tell('song', 'On the back, in wobbly red pencil: “Make it for two. The tea was only ever my reason to sit next to you.”'),
    say('song', 'grandma', 'Thirty lemon faces, only to sit next to me. Oh, you silly old cat. Mine, too.', 'happy'),
    tell('dance', 'And then all of Osaka sings the song about the radish. Terribly. And all together.'),
    say('dance', 'grandma', 'Louder, everyone! He can hear us!', 'happy'),
    tell('newphoto', 'Now two photos stand in the truck. One of him, and one of everybody.'),
    say('newphoto', 'grandma', 'I thought I came to say goodbye to him. But I only came to say thank you.', 'happy'),
    tell('ferry', 'In the morning, a ferry leaves for the warm south. For Okinawa.'),
    say('ferry', 'chasen', 'Mrrp!', 'happy'),
    { ...say('ferry', 'grandma', 'Every corner of Japan, we said. Are you coming?', 'happy'), answer: 'Of course!' },
  ],
};
