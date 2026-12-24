/**
 * Ohm, the voice in your head: an onboard assistant that came with the tin body.
 * It only talks. It has no skills, levels or effect on the rules.
 * Tone: warm, dry, a little too fond of measuring things. Lines stay under 110 characters so they fit in two lines on a phone.
 */
export const NARRATOR = { name: 'Ohm', icon: 'Ω', color: '#7df3ff' };

export const LINES = {
  wake: ["You're awake! I'm Ohm, your onboard assistant. You used to be human. Now you are mostly tin. Pick an arm."],
  mapFirst: ['We are on B11, the very bottom of a lab. The way out is up. Something on B10 disagrees.'],
  map: [
    'Left stairs, right stairs or the ladder? I measured them all. They are equally ominous.',
    'This is {floor}. Ground level is {left} up. Every part you bolt on helps.',
    'My map is 98% accurate. The other 2% is usually lava.',
    'Take your time. I am only running on your battery.',
  ],
  mapHurt: ['You are leaking something. If that map shows a repair bay, I would take it.', 'Hull is low. A repair now beats a eulogy later.'],
  mapRich: ['We are rattling with scrap. A parts shop would fix that.'],
  mapFinal: ['Ground level is next. So is something very large. I believe in you. Statistically.'],
  // battle: first turn, by match-up
  meetStrong: ['{foe}: {foeClass} class. Your {part} is made for this one.'],
  meetWeak: ['{foe}: {foeClass} class. It counters your {part}, so guard its big hits.'],
  meetEven: ['{foe}: {foeClass} class. An even match, on paper. I like paper.'],
  meetBoss: ['The Grand Compactor. Nothing has ever got past it. Guard when it charges.'],
  // battle: what the foe is about to do
  winding: ['It is winding up. The next one will hurt, so save battery and be ready to guard.'],
  bigHit: ['Big hit incoming. Guard halves it and charges your battery.', 'I would guard this one. I live in there too.'],
  foeBuff: ['It is busy with itself. A free turn for you.'],
  overdrive: ['Overdrive! It hits harder from here on. Finish this.'],
  // battle: how you are doing
  hurt: ['Your light is flickering. Repair or guard, please.', 'Hull critical. I am not panicking. You are panicking.'],
  empty: ['Battery is nearly flat. Your fist is free, and guarding charges you.'],
  winning: ['One more good hit should do it.'],
  battle: ['Holding steady. Keep at it.', 'Nicely done. I am taking notes.', 'All readings nominal. Mostly.'],
  won: ['Knocked out! Let us see what still works in there.', 'Victory logged. I added a small star next to it.'],
  lost: ['Your light... hold on. I have the last backup. We have done this before.'],
  reward: ['Still warm. Fit a part, or take the scrap?', 'The lab files this under spare parts. So do I.'],
  rewardSwap: ['Careful: a slot holds one part. Fitting a new one throws the old one out.'],
  treasure: ['Whizzle sorts this storeroom, and wants us out of here too. One thing each.'],
  shop: ["That is Scoop. Honest prices, and don't mention the wheels.", 'Upgrades last the whole run. Supplies are for a bad day.'],
  shopPoor: ['Our wallet is mostly air. We can still look.'],
  rest: ['Bonk runs this repair bay and never reports visitors. Good hands. Well, one hammer.'],
  restFinal: ['Last repair bay before the surface. Let Bonk fix everything.'],
  rested: ['Oh, that is better. All green.', 'Fully charged. I can feel my own voice again.'],
  victory: ['That is the sun. I had only read about it. You climbed the whole lab. Shall we go and look?'],
  defeat: ['Do not worry. I kept your spark. Back to B11, new body, same you.'],
} satisfies Record<string, string[]>;
export type LineId = keyof typeof LINES;
