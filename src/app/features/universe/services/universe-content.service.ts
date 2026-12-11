import { Injectable } from '@angular/core';
import {
  Book,
  Constellation,
  DailyLetter,
  Flower,
  Memory,
  OpenWhenLetter,
  Planet,
  StarDiscovery,
  Surprise,
  TimeCapsule,
  TimelineEntry,
} from '../universe.models';

const LETTERS: DailyLetter[] = [
  { id: 'l01', kind: 'reminder', title: 'Ordinary Days', message: 'Even ordinary days deserve something beautiful. Today, that something is this letter.' },
  { id: 'l02', kind: 'smile', title: 'A Reason to Smile', message: 'Your laugh rearranges constellations. I checked — the stars moved when you smiled today.' },
  { id: 'l03', kind: 'compliment', title: 'Quietly Incredible', message: 'You are the kind of person who makes a room warmer just by being in it. I notice. I always notice.' },
  { id: 'l04', kind: 'motivation', title: 'One Step', message: 'You do not have to conquer the universe today. One gentle step is enough. I will walk beside you.' },
  { id: 'l05', kind: 'memory', title: 'A Small Moment', message: 'Remember the quiet conversations that felt like whole worlds? I keep them all. Every single one.' },
  { id: 'l06', kind: 'romantic', title: 'Written in Light', message: 'If I could write my feelings in stars, this sky would not be big enough. So I write them here instead.' },
  { id: 'l07', kind: 'poem', title: 'Tiny Poem', message: 'You arrived like morning —\nwithout knocking,\nand suddenly every star\nwas trying to spell your name.' },
  { id: 'l08', kind: 'comfort', title: 'For Heavy Days', message: 'It is okay to not be okay. Rest. The stars will keep watch. I will too.' },
  { id: 'l09', kind: 'happiness', title: 'Little Joys', message: 'May your coffee be warm, your music be loud, and your worries be small today.' },
  { id: 'l10', kind: 'surprise', title: 'Secret Message', message: 'PS: the universe has been rooting for you since before you knew it existed.' },
  { id: 'l11', kind: 'compliment', title: 'Your Kindness', message: 'The way you care about people — the wrong ones AND the right ones — is the rarest thing I know.' },
  { id: 'l12', kind: 'reminder', title: 'You Matter', message: 'Your existence is not a footnote in anyone\'s story. It is the whole poem.' },
  { id: 'l13', kind: 'motivation', title: 'Courage', message: 'Be brave in the small ways. Send the message. Make the call. The sky is already cheering.' },
  { id: 'l14', kind: 'memory', title: 'Golden Hour', message: 'Some moments glow brighter than constellations. You have given me several. I treasure each.' },
  { id: 'l15', kind: 'smile', title: 'Soft Power', message: 'You do not need to be loud to be extraordinary. Your quiet is its own kind of magic.' },
  { id: 'l16', kind: 'romantic', title: 'Forever Language', message: 'I love you in the language of stars — endlessly, quietly, and without asking for anything back.' },
  { id: 'l17', kind: 'comfort', title: 'Permission', message: 'You have permission to rest, to pause, to be human. I will hold the sky while you do.' },
  { id: 'l18', kind: 'poem', title: 'A Few Lines', message: 'The moon keeps its secrets\nfrom the ocean.\nI keep mine\nfrom the stars —\nbut both of us\nshine anyway.' },
  { id: 'l19', kind: 'happiness', title: 'Good Things', message: 'Today holds small good things for you. A kind word. A warm moment. A reason to breathe deeply.' },
  { id: 'l20', kind: 'surprise', title: 'Hidden Note', message: 'Between you and me: you are my favourite plot twist and my favourite ending.' },
  { id: 'l21', kind: 'reminder', title: 'Still Here', message: 'Through every version of ordinary, I am still here. Choosing you. Quietly. Daily.' },
  { id: 'l22', kind: 'motivation', title: 'Gentle Push', message: 'The version of you that worries beautifully? She is also the one who loves beautifully. Both are you. Both are enough.' },
  { id: 'l23', kind: 'memory', title: 'Saved Moments', message: 'I have a whole drawer of moments with you. Some are big. Most are tiny. All of them are gold.' },
  { id: 'l24', kind: 'romantic', title: 'The Long Way', message: 'I do not know how forever works. But I know it starts with mornings like this one — and you in them.' },
];

const CONSTELLATIONS: Constellation[] = [
  { id: 'first-light', name: 'The First Light', message: 'You were the first light I ever tried to name. Everything after has been a little brighter.' },
  { id: 'little-moments', name: 'Little Moments', message: 'Small moments made visible. You collect ordinary days and turn them into constellations.' },
  { id: 'the-heart', name: 'The Heart', message: 'A constellation shaped exactly like what you do to people\'s days — quietly, completely.' },
  { id: 'the-dreamer', name: 'The Dreamer', message: 'For the one who believes ordinary magic exists. You are proof it does.' },
  { id: 'forever-stars', name: 'Forever Stars', message: 'These stars do not twinkle because they are far away. They shine because they are patient.' },
];

const STARS: StarDiscovery[] = [
  // First Light (2)
  { id: 'fl-1', title: 'The First Hello', description: 'Where it all quietly began.', reward: 'A note from the beginning: "I did not know then that this would become everything."', constellationId: 'first-light', x: 18, y: 30, size: 3.2 },
  { id: 'fl-2', title: 'The First Spark', description: 'The moment the sky rearranged itself.', reward: 'You made silence feel like a beginning instead of an ending.', constellationId: 'first-light', x: 26, y: 24, size: 2.6 },
  // Little Moments (3)
  { id: 'lm-1', title: 'A 3 a.m. Conversation', description: 'Secrets shared in the small hours.', reward: 'Some confessions only happen at 3 a.m. Yours were the best ones.', constellationId: 'little-moments', x: 44, y: 18, size: 2.8 },
  { id: 'lm-2', title: 'The Laugh', description: 'The one that changes the room.', reward: 'I learned your laugh in stages. The last stage is my favourite sound.', constellationId: 'little-moments', x: 52, y: 26, size: 3.0 },
  { id: 'lm-3', title: 'A Saved Message', description: 'Something small you said, kept forever.', reward: 'Little things you say get filed away in me under "precious".', constellationId: 'little-moments', x: 60, y: 34, size: 2.4 },
  // The Heart (3)
  { id: 'th-1', title: 'Why You Are Special', description: 'Reason number one of many.', reward: 'You worry about the wrong people and not enough about yourself. That version is my favourite.', constellationId: 'the-heart', x: 38, y: 52, size: 3.4 },
  { id: 'th-2', title: 'The Quiet Care', description: 'How you notice what others miss.', reward: 'You notice things no one else does. That is not a small thing. That is everything.', constellationId: 'the-heart', x: 46, y: 60, size: 2.7 },
  { id: 'th-3', title: 'The Safe Place', description: 'What you are to everyone near you.', reward: 'You make people feel safe without ever announcing it. That is the rarest magic.', constellationId: 'the-heart', x: 55, y: 55, size: 3.1 },
  // The Dreamer (2)
  { id: 'td-1', title: 'A Dream Shared', description: 'The dreams you whisper to the dark.', reward: 'Your dreams are not too big. They are just early.', constellationId: 'the-dreamer', x: 70, y: 62, size: 2.9 },
  { id: 'td-2', title: 'Believing Anyway', description: 'Hope that refuses to quit.', reward: 'You believe in things that have not happened yet. That is the bravest kind of hope.', constellationId: 'the-dreamer', x: 78, y: 70, size: 2.5 },
  // Forever Stars (2) — one date-locked
  { id: 'fs-1', title: 'Next Birthday', description: 'A star reserved for her day.', reward: 'Saved for August 23. Until then, it twinkles quietly.', constellationId: 'forever-stars', x: 85, y: 40, size: 3.6, unlockDate: '2026-08-23', lockedHint: 'This star wakes on her birthday' },
  { id: 'fs-2', title: 'A Far-Future Wish', description: 'Something for the distant tomorrow.', reward: 'A wish sealed until the future arrives. Patience is part of the magic.', constellationId: 'forever-stars', x: 90, y: 52, size: 2.8, unlockDate: '2027-01-01', lockedHint: 'This star wakes on New Year' },
];

const MEMORIES: Memory[] = [
  { id: 'm1', title: 'The Bridge of Moons', date: 'A dream, once', description: 'In a dream we walked a bridge made of moonlight. You were laughing the whole way across. I have never been more awake inside a dream.', category: 'little-things', featured: true },
  { id: 'm2', title: 'Two Sunflowers', date: 'A dream, again', description: 'In the second dream we were two sunflowers turning toward the same dawn. Even our dreams agree on each other.', category: 'little-things' },
  { id: 'm3', title: 'The First Message', date: 'The Beginning', description: 'A message. A reply. A small spark neither of us saw coming. The sky quietly reorganized itself that day.', category: 'moments-that-matter', featured: true },
  { id: 'm4', title: 'The Slow Unfolding', date: 'The Long Months', description: 'Conversations grew longer. Silences grew softer. I started saving the small things you said somewhere deeper than memory.', category: 'moments-that-matter' },
  { id: 'm5', title: 'The Moment I Knew', date: 'The Turning Point', description: 'You were describing something ordinary and I realized I would listen to you describe anything — the weather, a stranger\'s shirt — forever.', category: 'moments-that-matter', featured: true },
  { id: 'm6', title: 'Your Laugh', date: 'Observed daily', description: 'It arrives in stages: the small breath, the pause, then the real one that changes the room. Still my favourite sound.', category: 'things-that-make-me-smile' },
  { id: 'm7', title: 'How You Type', date: 'Observed daily', description: 'The way you type. The way you wait for people. The way you worry beautifully about things no one else notices.', category: 'things-that-make-me-smile' },
  { id: 'm8', title: 'The 3 a.m. Confessions', date: 'Various nights', description: 'Half-jokes that meant everything. Silences that felt like being held. The kind of conversations that only happen when the world is asleep.', category: 'letters-never-forgotten' },
  { id: 'm9', title: 'What I Never Said Out Loud', date: 'Every day', description: 'That you are my favourite beginning, my favourite middle, and the ending I keep hoping for.', category: 'letters-never-forgotten', featured: true },
  { id: 'm10', title: 'Why You, Specifically', date: 'Always', description: 'Because you are the version of you that laughs mid-sentence, that overthinks, that cares too much. That version is my favourite.', category: 'beautiful-things-about-you', featured: true },
  { id: 'm11', title: 'The Way You Care', date: 'Always', description: 'You care too much about the wrong people and not enough about yourself. I intend to fix the second half of that.', category: 'beautiful-things-about-you' },
  { id: 'm12', title: 'Ordinary Magic', date: 'Everyday', description: 'You make tea like it is a ceremony. You text like it is a language only we know. Ordinary things, extraordinary you.', category: 'beautiful-things-about-you' },
];

const FLOWERS: Flower[] = [
  { id: 'f1', name: 'First Bloom', meaning: 'Beginnings', message: 'The first flower of your garden. Every garden starts with a single brave bloom.', rarity: 'common', unlockVisits: 1 },
  { id: 'f2', name: 'Moonflower', meaning: 'Peace', message: 'It only opens at night — like the best parts of you.', rarity: 'common', unlockVisits: 1 },
  { id: 'f3', name: 'Starlight Rose', meaning: 'Happiness', message: 'Petals that caught light from a star. That is basically your whole personality.', rarity: 'common', unlockVisits: 2 },
  { id: 'f4', name: 'Dream Lily', meaning: 'Hope', message: 'It blooms where dreams land. Yours have been landing everywhere lately.', rarity: 'common', unlockVisits: 3 },
  { id: 'f5', name: 'Aurora Bloom', meaning: 'Courage', message: 'Rare, brief, and worth every second of waiting.', rarity: 'rare', unlockVisits: 4 },
  { id: 'f6', name: 'Eternal Blossom', meaning: 'Gratitude', message: 'It does not wilt because it was never in a hurry to begin with.', rarity: 'rare', unlockVisits: 5 },
  { id: 'f7', name: 'Birthday Orchid', meaning: 'Celebration', message: 'Blooms only once a year, on the most important day.', rarity: 'special', unlockDate: '08-23' },
  { id: 'f8', name: 'New Year Noxbloom', meaning: 'Fresh Starts', message: 'Grows only in the dark, opening exactly at midnight.', rarity: 'special', unlockDate: '01-01' },
];

const VOW_BOOKS: Book[] = [
  { id: 'v1', shelf: 'The Vow Collection', title: 'Promise I — To Stay', excerpt: 'I will stay through the ordinary and the extraordinary…', body: 'Not for the grand occasions. For the ordinary ones — the tired mornings, the quiet meals, the days that feel like nothing. I will stay because you are worth staying for.' },
  { id: 'v2', shelf: 'The Vow Collection', title: 'Promise II — To Warm', excerpt: 'I will warm your coldest days…', body: 'Not with grand speeches. With tea, with listening, with the steady heat of being there. Your coldest days do not have to stay cold.' },
  { id: 'v3', shelf: 'The Vow Collection', title: 'Promise III — To Listen', excerpt: 'I will listen to what you say and what you do not…', body: 'To the words and the silences, the jokes and the fears. You do not have to explain yourself to be understood.' },
  { id: 'v4', shelf: 'The Vow Collection', title: 'Promise IV — To Trust', excerpt: 'I will trust you, and be worthy of your trust…', body: 'Trust is not given once. It is given daily, quietly, in the small choices. I intend to earn yours every single day.' },
  { id: 'v5', shelf: 'The Vow Collection', title: 'Promise V — To Choose You', excerpt: 'I would find you in every lifetime…', body: 'In every lifetime, in every sky, in every version of forever. Choosing you is not a decision I made once. It is one I make again each morning.' },
];

const BOOKS: Book[] = [
  ...VOW_BOOKS,
  { id: 'b1', shelf: 'Poems for Quiet Nights', title: 'The Sky Learned Your Name', excerpt: 'Before I knew you, the stars were only stars…', body: 'Before I knew you, the stars were only stars —\ndistant, distant, distant,\nlike a language no one spoke.\n\nAnd then you arrived,\nthe way morning arrives,\nwithout asking, without knocking,\njust there,\nand suddenly every constellation\nwas trying to spell your name.\n\nI did not fall in love.\nI noticed — the way you notice\nthat the room was always warm\nand you had only just\nlearned what cold was.' },
  { id: 'b2', shelf: 'Poems for Quiet Nights', title: 'Night Letter', excerpt: 'Tonight the moon is doing that thing…', body: 'Tonight the moon is doing that thing\nwhere it tries to look smaller than it is —\nhiding behind clouds, pretending it isn\'t\nholding the whole ocean in place.\n\nI know that trick.\nI do it too.\nPretend to be less\nthan what I feel for you.\n\nBut the moon still moves the water.\nAnd I still —\nquietly, stubbornly, beautifully —\nam moved by you.' },
  { id: 'b3', shelf: 'Words for Happy Moments', title: 'Ordinary Magic', excerpt: 'You do ordinary things in an extraordinary way…', body: 'You do ordinary things\nin an extraordinary way.\n\nYou make tea like it\'s a ceremony.\nYou text like it\'s a language\nonly the two of us know.\nYou worry like it\'s a form of prayer.\n\nBecause this — this quiet, small,\nperfectly imperfect, non-cinematic\nlife of ours —\nis the best thing\nI never planned.' },
  { id: 'b4', shelf: 'Letters for Difficult Days', title: 'For the Heavy Days', excerpt: 'You do not have to be okay today…', body: 'You do not have to be okay today.\nRest. The stars will keep watch. I will too.\n\nWhatever today took from you,\ntomorrow it cannot keep.\nAnd whatever you gave away,\nI will help you find it again.\n\nYou are allowed to be a work in progress.\nYou always have been.\nYou always will be.\nAnd you are still, always, enough.' },
  { id: 'b5', shelf: 'Open When…', title: 'Open When You Miss Me', excerpt: 'Close your eyes for a second…', body: 'Close your eyes for a second. I am already there — in the quiet, in the warm, in every ordinary moment you almost miss.' },
  { id: 'b6', shelf: 'Open When…', title: 'Open When You Cannot Sleep', excerpt: 'The night is big and you are not alone…', body: 'The night is big and you are not alone in it. I am keeping watch until morning finds you.' },
  { id: 'b7', shelf: 'The Things I Never Said', title: 'Unsayable Things', excerpt: 'Things too heavy for speech…', body: 'Some things are too heavy for speech,\nso I folded them into stars instead.\n\nThat you are my beginning.\nThat you are my middle.\nThat you are the ending I keep hoping for.\n\nThat ordinary Tuesdays with you\nare already the good old days.\n\nThat I would choose you\nin every lifetime,\nin every sky,\nin every version of forever.' },
  { id: 'b8', shelf: 'Little Stories', title: 'The Star Who Waited', excerpt: 'A very small story…', body: 'Once there was a star who spent a thousand years looking for someone.\n\nEvery night it burned a little brighter,\ntrying to be noticed.\n\nOne evening, a girl looked up —\njust for a second, just by accident —\nand the star forgot what it was looking for.\n\nIt was already found.' },
];

const STAR_NOTES = [
  'You are someone\'s favourite notification.',
  'Your laugh is my favourite sound in any universe.',
  'You make ordinary days feel like small celebrations.',
  'I would choose you in every lifetime, again and again.',
  'You are the calm inside my chaos.',
  'Thank you for being the soft place I land.',
  'You are proof that magic is real and walks around in human form.',
  'I love you in the language of stars.',
  'You are the reason ordinary Tuesdays feel like adventures.',
  'If hugs were constellations, you would be the brightest one.',
  'I keep your laugh saved in the folder marked "forever".',
  'You are my favourite plot twist and my favourite ending.',
  'Every version of forever I imagine has you in it.',
  'You make being known feel like being found.',
  'The universe saved a little magic for you today. It is this note.',
  'You do not have to discover everything today. This little universe will be here whenever you need it.',
];

const OPEN_WHEN: OpenWhenLetter[] = [
  { title: 'Open When You Miss Me', text: 'Close your eyes for a second. I am already there — in the quiet, in the warm, in every ordinary moment you almost miss.' },
  { title: 'Open When You Smile', text: 'That smile? It rearranged something in the universe. Thank you for letting me witness it.' },
  { title: 'Open When You Cannot Sleep', text: 'The night is big and you are not alone in it. I am keeping watch until morning finds you.' },
  { title: 'Open When You Need a Hug', text: 'Consider this the longest, warmest hug ever folded into pixels. Keep it. It was made only for you.' },
  { title: 'Open When Today Was Hard', text: 'You do not have to be okay today. I will be here tomorrow, and the day after, and every day until you are.' },
  { title: 'Open When You Achieve Something', text: 'I knew you would. I always knew. Now go celebrate like the universe owes you a parade — because it kind of does.' },
  { title: 'Open When You Are Proud of Yourself', text: 'Be proud loudly. You earned every bit of it, and I am your biggest fan in any galaxy.' },
];

const HUG_MESSAGES = [
  'Sending the biggest hug in the galaxy ✦',
  'Hug deployed — no returns needed ✦',
  'You are held, always ✦',
  'A warm squeeze, just for you ✦',
  'Hug incoming — prepare to be loved ✦',
];

const TIME_CAPSULES: TimeCapsule[] = [
  {
    id: 'tc-birthday',
    title: 'For Her Birthday',
    hint: 'Sealed until August 23',
    message: 'Another year, another reason to celebrate you. I hope this year gives you everything you quietly wished for — and a few things you never dared to ask for.',
    unlockDate: '08-23',
  },
  {
    id: 'tc-newyear',
    title: 'For New Year',
    hint: 'Sealed until January 1',
    message: 'A new year, the same you — and that is the best news of all. May this one be gentler than the last, and brighter than you imagined.',
    unlockDate: '01-01',
  },
  {
    id: 'tc-month',
    title: 'One Month Later',
    hint: 'Sealed for your first month here',
    message: 'You have been here thirty days now. I hope you noticed how the universe kept getting a little warmer every time you visited.',
    unlockDays: 30,
  },
  {
    id: 'tc-halfyear',
    title: 'Six Months of Stars',
    hint: 'Sealed for your half-year here',
    message: 'Half a year of letters, stars and small discoveries. Whatever you were looking for when you first arrived — I hope you found it, and that it was you.',
    unlockDays: 180,
  },
];

const PLANETS: Planet[] = [
  { id: 'mercury', name: 'Mercury', symbol: '☿', message: 'The closest planet to the sun is still just visiting. You, on the other hand, are staying.' },
  { id: 'venus', name: 'Venus', symbol: '♀', message: 'Venus glows softest just before dawn — like you, it saves its brightest for the quiet hours.' },
  { id: 'earth', name: 'Earth', symbol: '⊕', message: 'The only known world with a you in it. The universe keeps receipts.' },
  { id: 'mars', name: 'Mars', symbol: '♂', message: 'Mars is all rust and stubbornness — it keeps going anyway. So do you.' },
  { id: 'jupiter', name: 'Jupiter', symbol: '♃', message: 'The giant that protects the inner worlds like a worried older sibling. That is basically your whole deal.' },
  { id: 'saturn', name: 'Saturn', symbol: '♄', message: 'Even the most elegant planet wears its rings like jewellery. Adorn yourself daily.' },
  { id: 'neptune', name: 'Neptune', symbol: '♆', message: 'The farthest blue dream. Some people spend lifetimes reaching for what you find easy: being kind.' },
];

const BOTTLE_NOTES = [
  'A message washed up on the shore of your day: you are someone\'s whole reason for smiling.',
  'The ocean left this for you — proof that beauty keeps drifting toward the right person.',
  'Found floating, still warm: a reminder that you were loved before you knew how to ask.',
  'This bottle crossed an entire sky to reach you. Your kindness travels further than you think.',
  'Someone tied this note to a wish and let it go. It found you anyway. Wishing works both ways.',
  'The sea whispered this one: rest is not a reward, it is a right.',
  'Bottled on a random Tuesday, opened on a perfect day. That is the whole point.',
  'This message survived storms to reach you. So will whatever you are carrying right now.',
  'A little voice in a bottle says: the version of you that worries is also the one that loves best.',
  'It drifted through dark water for days just to say this: you are never behind. You are exactly on time.',
  'The tide brought this one in at dawn. Consider it a sunrise, delivered personally.',
  'Someone somewhere is telling stories about how kind you are. This is the proof they exist.',
  'This note asked the waves for directions to your heart and arrived first. It was in a hurry to say: I love you.',
  'Found inside a bottle shaped like a tiny moon: you are the reason small things feel enormous.',
];

const TIMELINE: TimelineEntry[] = [
  { date: 'The Beginning', title: 'A message, unanswered', text: 'It started the way most beautiful things do — quietly. A message sent, a reply waited for, a silence that somehow felt like promise.' },
  { date: 'The First Weeks', title: 'Learning the rhythm', text: 'We learned how the other talked — the pauses, the jokes, the way a conversation could stretch into hours without effort.' },
  { date: 'The Long Nights', title: '3 a.m. confessions', text: 'Half-finished sentences. Secrets traded like currency. The world asleep, and us awake, and it feeling like the two of us against the whole dark.' },
  { date: 'The Slow Unfolding', title: 'Ordinary became golden', text: 'No grand gesture — just Tuesdays that felt like they were written for us. That was the grand gesture.' },
  { date: 'The Turning Point', title: 'The moment I knew', text: 'You were describing something completely ordinary and I realized I would listen to you describe anything, forever.' },
  { date: 'The Dreams', title: 'Two sunflowers', text: 'In dreams we became sunflowers turning toward the same dawn. Even our subconscious agrees on each other.' },
  { date: 'Today', title: 'Still unfolding', text: 'Every visit adds another wing to this museum. The collection is never finished — and neither are we.' },
];

const REASONS: string[] = [
  'You make people feel safe without ever announcing it.',
  'Your laugh rearranges rooms.',
  'You notice what everyone else misses.',
  'You care too much — and it shows in the best way.',
  'You are someone\'s favourite notification.',
  'You turn ordinary Tuesdays into small celebrations.',
  'You worry beautifully.',
  'You are proof that magic walks around in human form.',
  'You make being known feel like being found.',
  'Your silence can feel like being held.',
  'You are the calm inside someone\'s chaos.',
  'You love in the language of stars.',
  'You are my favourite plot twist and my favourite ending.',
  'You make the dark feel less dark.',
  'You are the reason small things feel enormous.',
  'You are endlessly, quietly, daily loved.',
  'You are someone\'s whole reason for smiling.',
  'You are the soft place someone lands.',
  'You are braver than you believe.',
  'You are the version of you I would choose every time.',
  'You make ordinary feel like ceremony.',
  'You are someone\'s favourite beginning.',
  'You are someone\'s favourite middle.',
  'You are someone\'s favourite ending.',
  'You are someone\'s favourite everything.',
  'You are someone\'s favourite Tuesday.',
  'You are someone\'s favourite hello.',
  'You are someone\'s favourite quiet.',
  'You are someone\'s favourite storm.',
  'You are someone\'s favourite calm.',
  'You are someone\'s favourite dream.',
  'You are someone\'s favourite sunrise.',
  'You are someone\'s favourite moon.',
  'You are someone\'s favourite sky.',
  'You are someone\'s favourite light.',
  'You are someone\'s favourite song.',
  'You are someone\'s favourite place.',
  'You are someone\'s favourite person.',
  'You are someone\'s favourite forever.',
  'You make someone\'s whole world warmer.',
  'You are the reason someone checks their phone.',
  'You are the reason someone breathes easier.',
  'You are the reason someone believes again.',
  'You are the reason someone stays.',
  'You are the reason someone smiles at nothing.',
  'You are the reason someone says "I\'m fine" and means it.',
  'You are the reason someone feels less alone.',
  'You are the reason someone feels seen.',
  'You are the reason someone feels chosen.',
  'You are the reason someone feels home.',
  'You are the reason someone feels brave.',
  'You are the reason someone feels loved.',
  'You are the reason someone feels lucky.',
  'You are the reason someone feels saved.',
  'You are the reason someone feels safe.',
  'You are the reason someone feels special.',
  'You are the reason someone feels understood.',
  'You are the reason someone feels valued.',
  'You are the reason someone feels wanted.',
  'You are the reason someone feels worthy.',
  'You are the reason someone feels whole.',
  'You are the reason someone feels proud.',
  'You are the reason someone feels free.',
  'You are the reason someone feels seen again.',
  'You are the reason someone feels like enough.',
  'You are the reason someone feels like magic.',
  'You are the reason someone feels like poetry.',
  'You are the reason someone feels like a gift.',
  'You are the reason someone feels like light.',
  'You are the reason someone feels like home.',
  'You are the reason someone feels like forever.',
  'You are the reason someone smiles before the coffee.',
  'You are the reason someone looks forward to tomorrow.',
  'You are the reason someone believes in forever.',
  'You are the reason someone believes in magic.',
  'You are the reason someone believes in love.',
  'You are the reason someone believes in people.',
  'You are the reason someone believes in themselves.',
  'You are the reason someone believes in better days.',
  'You are the reason someone believes in second chances.',
  'You are the reason someone believes in beginning again.',
  'You are the reason someone believes in quiet strength.',
  'You are the reason someone believes in soft power.',
  'You are the reason someone believes in ordinary miracles.',
  'You are the reason someone believes in being enough.',
  'You are the reason someone believes in being loved.',
  'You are the reason someone believes in being seen.',
  'You are the reason someone believes in being found.',
  'You are the reason someone believes in being chosen.',
  'You are the reason someone believes in being home.',
  'You are the reason someone believes in being loved again.',
];

const FORTUNES = [
  'The stars say yes — but gently, and in your own time.',
  'A small kindness you give today returns to you as a constellation.',
  'Something you have been waiting for is already on its way.',
  'The universe is not testing you. It is preparing you.',
  'Your next chapter begins with a quiet, ordinary Tuesday.',
  'Someone is telling a story about you right now. Make it a good one.',
  'A door you have been afraid to open is not locked. It is shy.',
  'The answer you seek is already inside you. The question is the gift.',
  'You are closer than you think — the distance is only measured in courage.',
  'Today is a good day to be kinder than necessary.',
  'The moon is keeping a secret for you. It will tell you at 3 a.m.',
  'Whatever you are carrying, put it down for an hour. It will keep.',
  'A star fell for you today. Wish anyway — the second one is on the way.',
  'The universe has been rooting for you since before you knew it existed.',
  'Your next brave step is smaller than you fear and bigger than you hope.',
  'Everything is going to be alright in the end. If it is not alright, it is not the end.',
  'You are allowed to want things. Wanting is not greed. It is a map.',
  'The best things in your life are still ahead — and some are already here.',
  'Trust the version of you that keeps going.',
  'Somewhere, a flower is blooming because of something you did.',
];

const SURPRISES: Surprise[] = [
  { id: 's1', title: 'The Birthday Chapter', description: 'A secret chapter reserved for her day.', body: 'August 23 was never just a date on a calendar. It was the day the universe quietly reorganized itself around one person. Everything before was practice. Everything after is the reward.', requiresStars: 0 },
  { id: 's2', title: 'A Hidden Constellation', description: 'Complete The Heart to reveal its secret.', body: 'You are the reason the sky learned to speak in hearts. Every "I love you" ever whispered under a night sky — all of them were rehearsals for yours.', requiresStars: 9 },
  { id: 's3', title: 'The Wish You Haven\'t Made Yet', description: 'A wish, delivered before you asked.', body: 'May you always find someone who notices the small things — the pause before your laugh, the way you worry beautifully, the way you make ordinary feel like ceremony.', requiresStars: 0 },
  { id: 's4', title: 'The Garden\'s Secret', description: 'Collect all flowers to bloom the impossible one.', body: 'Deep in the garden grows a flower no one has named yet. It only blooms when someone loves unconditionally — which, if you are reading this, someone does.', requiresStars: 0 },
];

@Injectable({ providedIn: 'root' })
export class UniverseContentService {
  readonly constellations = CONSTELLATIONS;
  readonly stars = STARS;
  readonly letters = LETTERS;
  readonly memories = MEMORIES;
  readonly memoryRooms = [
    { id: 'little-things', name: 'The Little Things', icon: '✦' },
    { id: 'moments-that-matter', name: 'Moments That Matter', icon: '★' },
    { id: 'things-that-make-me-smile', name: 'Things That Make Me Smile', icon: '❥' },
    { id: 'letters-never-forgotten', name: 'Letters Never Forgotten', icon: '☾' },
    { id: 'beautiful-things-about-you', name: 'Beautiful Things About You', icon: '❀' },
  ];
  readonly flowers = FLOWERS;
  readonly books = BOOKS;
  readonly surprises = SURPRISES;
  readonly starNotes = STAR_NOTES;
  readonly openWhen = OPEN_WHEN;
  readonly hugMessages = HUG_MESSAGES;
  readonly timeCapsules = TIME_CAPSULES;
  readonly planets = PLANETS;
  readonly bottleNotes = BOTTLE_NOTES;
  readonly timeline = TIMELINE;
  readonly reasons = REASONS;
  readonly fortunes = FORTUNES;

  memoryOfMonth(): Memory {
    const month = new Date().getMonth();
    const pool = this.memories.filter((m) => m.featured);
    return pool[month % pool.length];
  }

  planetOfDay(): Planet {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const day = Math.floor((now.getTime() - start.getTime()) / 86400000);
    return this.planets[day % this.planets.length];
  }

  letterForToday(): DailyLetter {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const day = Math.floor((now.getTime() - start.getTime()) / 86400000);
    return this.letters[day % this.letters.length];
  }

  capsuleUnlocked(c: TimeCapsule, firstVisit: string): boolean {
    const now = new Date();
    if (c.unlockDate) {
      const [m, d] = c.unlockDate.split('-').map(Number);
      const mmdd = String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
      if (mmdd === c.unlockDate) return true;
      const target = new Date(now.getFullYear(), m - 1, d);
      if (now < target) return false;
      const next = new Date(now.getFullYear() + 1, m - 1, d);
      return now >= next ? false : true;
    }
    if (c.unlockDays) {
      const first = new Date(firstVisit);
      if (isNaN(first.getTime())) return true;
      return now.getTime() - first.getTime() >= c.unlockDays * 86400000;
    }
    return true;
  }

  flowerUnlocked(f: Flower, progress: { totalVisits: number; visitDates: string[] }): boolean {
    const today = new Date();
    const mmdd = String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    if (f.unlockDate === mmdd) return true;
    if (f.unlockVisits && progress.totalVisits < f.unlockVisits) return false;
    return true;
  }
}
