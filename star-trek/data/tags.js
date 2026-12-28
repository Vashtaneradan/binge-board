// The episodes and films that get an extra mark.
//
// A mark with the line "top" tells what kind of story it is.
// A mark with the line "low" tells who appears.
//
// Time travel: a person, a ship or a message gets into a different time,
// time runs in a loop, or somebody changes the past.
// Visions, holodeck programs and parallel universes do not count.
//
// Crossover: a known character from a different series is a guest,
// or the plot continues an episode or a film of a different series.
// Photos, archive footage and the regular crew of the series do not count.
//
// Mirror universe: the story plays there, or somebody or something from there arrives.
// Holodeck: an important part of the plot plays in a holodeck, a holosuite or a simulation.
// Borg: Borg are part of the plot. Former drones in the regular crew do not count.
// Q: Q or a different member of the Q Continuum appears. Trelane counts only in
// Strange New Worlds, where he belongs to the Q Continuum.
//
// "secret" lists the stories where the mark itself is a spoiler.
// The page shows these marks only after the story was seen.
//
// The encoded texts in data/reveals.js have a note for each time travel story (the year)
// and for each crossover (the guests).
//
// This file has only ids, because titles are spoilers.

const ids = (text) => text.trim().split(/\s+/);

export const TAGS = [
  {
    id: "time",
    name: "Zeitreise",
    plural: "Zeitreisen",
    line: "top",
    noted: "in welches Jahr es ging",
    secret: ids("DIS-2-14 DIS-3-1 DIS-3-2"),
    ids: ids(`
      TOS-1-4 TOS-1-19 TOS-1-28 TOS-2-26 TOS-3-23
      TAS-1-2
      TNG-1-23 TNG-2-13 TNG-3-15 TNG-3-19 TNG-5-9 TNG-5-18 TNG-5-26 TNG-6-1 TNG-6-15 TNG-6-25 TNG-7-21 TNG-7-25
      DS9-3-11 DS9-3-12 DS9-3-17 DS9-4-2 DS9-4-6 DS9-4-16 DS9-5-6 DS9-5-22 DS9-6-17 DS9-6-24 DS9-6-25
      VOY-1-2 VOY-1-3 VOY-1-6 VOY-2-5 VOY-2-18 VOY-3-8 VOY-3-9 VOY-3-21 VOY-4-8 VOY-4-9 VOY-5-6 VOY-5-23 VOY-6-23 VOY-7-10 VOY-7-24
      ENT-1-1 ENT-1-11 ENT-1-26 ENT-2-1 ENT-2-16 ENT-2-26 ENT-3-8 ENT-3-11 ENT-3-18 ENT-3-21 ENT-3-24 ENT-4-1 ENT-4-2 ENT-4-18 ENT-4-19
      DIS-1-7 DIS-1-13 DIS-2-7 DIS-2-10 DIS-2-11 DIS-2-14 DIS-3-1 DIS-3-2 DIS-3-9 DIS-3-10 DIS-5-4
      PIC-2-2 PIC-2-3 PIC-2-4 PIC-2-5 PIC-2-6 PIC-2-7 PIC-2-8 PIC-2-9 PIC-2-10
      PRO-1-8 PRO-1-10 PRO-1-16 PRO-2-2 PRO-2-3 PRO-2-4 PRO-2-9 PRO-2-10 PRO-2-20
      SNW-1-10 SNW-2-3 SNW-2-7 SNW-4-1 SNW-4-10
      F-168 F-193 F-199 F-13475
    `),
  },
  {
    id: "mirror",
    name: "Spiegeluniversum",
    plural: "Spiegeluniversum",
    line: "top",
    secret: ids("DIS-1-10 DIS-1-11 DIS-1-12 DIS-1-13"),
    ids: ids(`
      TOS-2-4
      DS9-2-23 DS9-3-19 DS9-4-19 DS9-6-8 DS9-7-12
      ENT-4-18 ENT-4-19
      DIS-1-10 DIS-1-11 DIS-1-12 DIS-1-13 DIS-3-9 DIS-3-10 DIS-5-5
      PRO-2-14
      F-1114894
    `),
  },
  {
    id: "holo",
    name: "Holodeck",
    plural: "Holodeck",
    line: "top",
    ids: ids(`
      TAS-2-3
      TNG-1-11 TNG-1-14 TNG-2-3 TNG-2-4 TNG-2-19 TNG-3-6 TNG-3-14 TNG-3-21 TNG-4-16 TNG-4-18 TNG-4-19 TNG-5-20 TNG-6-4 TNG-6-5 TNG-6-8 TNG-6-12 TNG-7-6 TNG-7-13 TNG-7-16 TNG-7-23
      DS9-1-3 DS9-3-6 DS9-3-8 DS9-3-25 DS9-4-9 DS9-5-3 DS9-5-10 DS9-6-20 DS9-7-4 DS9-7-10 DS9-7-15
      VOY-1-11 VOY-1-15 VOY-2-3 VOY-2-6 VOY-2-8 VOY-3-4 VOY-3-14 VOY-3-18 VOY-3-22 VOY-3-25 VOY-4-11 VOY-4-18 VOY-4-19 VOY-4-23 VOY-5-1 VOY-5-3 VOY-5-5 VOY-5-8 VOY-5-12 VOY-5-18 VOY-5-21 VOY-6-10 VOY-6-11 VOY-6-17 VOY-7-4 VOY-7-7 VOY-7-9 VOY-7-17 VOY-7-19
      ENT-1-5 ENT-4-22
      DIS-3-11 DIS-3-13
      PIC-3-4 PIC-3-5
      LD-1-2 LD-1-6 LD-1-9 LD-2-8 LD-3-8 LD-4-1 LD-4-4
      PRO-1-6 PRO-1-17 PRO-2-6
      SNW-3-4
    `),
  },
  {
    id: "cross",
    name: "Crossover",
    plural: "Crossovers",
    line: "low",
    noted: "wer zu Besuch war",
    secret: ids("DIS-3-9 DIS-3-10 LD-4-9 LD-4-10"),
    ids: ids(`
      TNG-1-1 TNG-1-2 TNG-3-23 TNG-5-7 TNG-5-8 TNG-6-4 TNG-6-16 TNG-7-21
      DS9-1-1 DS9-1-2 DS9-1-6 DS9-1-16 DS9-2-19 DS9-2-23 DS9-3-9 DS9-3-10 DS9-3-19 DS9-4-8 DS9-4-20 DS9-5-6 DS9-5-16 DS9-7-7
      VOY-1-1 VOY-2-3 VOY-2-18 VOY-3-2 VOY-3-5 VOY-3-11 VOY-5-6 VOY-6-10 VOY-6-24 VOY-7-6 VOY-7-18 VOY-7-19 VOY-7-24
      ENT-2-23 ENT-4-18 ENT-4-19 ENT-4-22
      DIS-1-5 DIS-1-7 DIS-2-1 DIS-2-4 DIS-2-7 DIS-2-8 DIS-2-9 DIS-2-10 DIS-2-11 DIS-2-12 DIS-2-13 DIS-2-14 DIS-3-7 DIS-3-9 DIS-3-10
      PIC-1-1 PIC-1-3 PIC-1-4 PIC-1-5 PIC-1-6 PIC-1-7 PIC-1-8 PIC-1-9 PIC-1-10
      PIC-2-1 PIC-2-2 PIC-2-3 PIC-2-4 PIC-2-5 PIC-2-7 PIC-2-8 PIC-2-10
      PIC-3-1 PIC-3-2 PIC-3-3 PIC-3-4 PIC-3-5 PIC-3-6 PIC-3-7 PIC-3-8 PIC-3-9 PIC-3-10
      LD-1-8 LD-1-10 LD-2-1 LD-2-2 LD-2-3 LD-2-10 LD-3-1 LD-3-6 LD-3-8 LD-4-1 LD-4-6 LD-4-9 LD-4-10 LD-5-7 LD-5-9 LD-5-10
      PRO-1-6 PRO-1-13 PRO-1-14 PRO-1-15 PRO-1-19
      PRO-2-9 PRO-2-10 PRO-2-12 PRO-2-14 PRO-2-15 PRO-2-16 PRO-2-17 PRO-2-18 PRO-2-19 PRO-2-20
      SNW-1-10 SNW-2-3 SNW-2-6 SNW-2-7 SNW-2-9 SNW-2-10 SNW-3-2 SNW-3-6 SNW-3-8 SNW-3-10 SNW-4-2 SNW-4-3 SNW-4-4 SNW-4-7 SNW-4-8 SNW-4-10
      SFA-1-5 SFA-1-8
      F-193 F-199 F-201 F-13475 F-54138 F-1114894
    `),
  },
  {
    id: "borg",
    name: "Borg",
    plural: "Borg",
    line: "low",
    secret: ids("ENT-2-23 PIC-3-9 PIC-3-10"),
    ids: ids(`
      TNG-2-16 TNG-3-26 TNG-4-1 TNG-5-23 TNG-6-26 TNG-7-1
      DS9-1-1
      VOY-3-17 VOY-3-26 VOY-4-1 VOY-4-2 VOY-4-6 VOY-4-26 VOY-5-2 VOY-5-7 VOY-5-15 VOY-6-2 VOY-6-16 VOY-6-19 VOY-6-26 VOY-7-1 VOY-7-24
      ENT-2-23
      PIC-1-2 PIC-1-3 PIC-1-5 PIC-1-6 PIC-1-7 PIC-1-8 PIC-2-1 PIC-2-2 PIC-2-3 PIC-2-4 PIC-2-5 PIC-2-6 PIC-2-7 PIC-2-8 PIC-2-9 PIC-2-10 PIC-3-9 PIC-3-10
      LD-2-8
      PRO-1-12
      F-199
    `),
  },
  {
    id: "q",
    name: "Q",
    plural: "Q",
    line: "low",
    secret: ids("PIC-3-10"),
    ids: ids(`
      TNG-1-1 TNG-1-9 TNG-2-16 TNG-3-13 TNG-4-20 TNG-6-6 TNG-6-15 TNG-7-25
      DS9-1-6
      VOY-2-18 VOY-3-11 VOY-7-18
      PIC-2-1 PIC-2-2 PIC-2-3 PIC-2-4 PIC-2-5 PIC-2-8 PIC-2-10 PIC-3-10
      LD-1-8
      SNW-3-2 SNW-4-7
    `),
  },
];

export const idsOf = (tagId) => TAGS.find((tag) => tag.id === tagId).ids;
