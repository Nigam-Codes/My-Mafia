/**
 * guide.js — the fine print for every role, and the tables in How to play.
 *
 * `more` holds rulings: what happens when this role meets another. Each one
 * describes what night.js and engine.js do, so change them together. The
 * "guide" tests in tests/engine.test.js hold the less obvious ones to it.
 */
export const GUIDE = {
  /* ------------------------------ Mafia ------------------------------ */
  godfather: {
    more: [
      "If you name someone, the Mafia go after them, whatever the others picked. If you don't, the most-picked name is chosen, and a tie is settled by chance.",
      "When no Mafioso is free to go, you carry out the kill yourself and can be seen at the door.",
      "A Veteran on alert, a Bodyguard hitting back, fire and an execution all get through to you.",
    ],
    tip: "If the Detective clears you, support their other results. It makes you both look honest.",
  },
  mafioso: {
    more: [
      "As long as you're alive and free, a Mafioso is always the one who goes to the door.",
      "If you're locked up, someone else in the family goes instead.",
      "A Bodyguard at the door or a Veteran on alert will kill you.",
      "A game can have several Mafiosi.",
    ],
    tip: "Have a story ready about where you were, in case someone followed you.",
  },
  consigliere: {
    more: [
      "You always get the true role, even from someone who has been framed.",
      "If the Mafioso and Godfather are dead or locked up, you may be sent to do the kill. You still get your answer that night.",
    ],
    tip: "Tell the family who the Doctor is before you go hunting for the Detective.",
  },
  silencer: {
    more: [
      "A silenced player can't chat, accuse or react for the whole day. Everyone can see that they're silenced.",
      "Skip a night and you can pick the same player again.",
    ],
    tip: "Silence whoever was winning the argument yesterday.",
  },
  framer: {
    more: [
      "It only matters if the Detective or Sheriff checks that player on the same night.",
      "You aren't told whether anyone fell for it.",
    ],
    tip: "Frame someone the Town already doubts. They're the one most likely to be checked.",
  },
  janitor: {
    more: [
      "The Town learns neither the victim's role nor how they died, right up to the end of the game.",
      "It only works on the Mafia's own kill, not on votes or other killers.",
      "You go to the victim's door too, so a Lookout there sees you.",
      "A Medium can still learn which side the victim was on.",
    ],
    tip: "You know the role you hid. Claim it yourself later and nobody can prove you wrong.",
  },
  spy: {
    more: [
      "You hear one of these: protected, investigated, watched, attacked or meddled with someone, locked someone up, sat up with a gun, wore a vest, stayed in, or spent the night in a cell.",
      "You never leave your table, so nobody can see you at work.",
    ],
    tip: "\"Protected someone\" means a Doctor or a Bodyguard. Either is worth removing.",
  },

  /* ------------------------------- Town ------------------------------ */
  townsperson: {
    more: ["At night you're asked who you trust least. The answer does nothing. It's there so nobody can spot who has an ability."],
    tip: "Remember who voted for whom. The Mafia rarely vote for each other.",
  },
  detective: {
    more: [
      "The Serial Killer and Arsonist read as Neutral, just like a harmless Jester.",
      "If the player you check is locked up, you only learn that they weren't home.",
    ],
    tip: "Don't announce yourself on day one. The Mafia want you gone more than anyone.",
  },
  doctor: {
    more: [
      "You stop attacks by the Mafia, the Serial Killer and a Vigilante, and shots from a Veteran or a Bodyguard.",
      "You can protect the same person every night.",
      "If you save someone, you're both told. Neither of you learns who attacked.",
      "Your patient is safe even if you die that same night.",
    ],
    tip: "Protect whoever just said something useful out loud. They've become a target.",
  },
  bodyguard: {
    more: [
      "You step in against the Mafia, the Serial Killer and a Vigilante. You can't stop fire, a Veteran or an execution.",
      "Hitting back kills even the Godfather or Serial Killer, unless a Doctor is protecting them.",
      "You stop one attack a night. A second attacker gets through.",
      "If the player would have survived anyway, you stay out of it and nobody is hurt.",
    ],
    tip: "Trading yourself for a killer is a good trade for the Town. Guard someone they'll want.",
  },
  sheriff: {
    more: [
      "The Jester, Survivor, Executioner, Amnesiac and Witch all seem clean.",
      "If the player you check is locked up, you only learn that they weren't home.",
    ],
    tip: "Clean means \"not a killer\", not \"on my side\".",
  },
  mayor: {
    more: [
      "You can reveal while people are talking or while they're voting.",
      "The game announces it, so nobody can fake it.",
      "An Executioner is never given you as their target.",
    ],
    tip: "Wait for a close vote, ideally while there's still a Doctor to look after you.",
  },
  vigilante: {
    more: [
      "A bullet is used up even if your target survives. You keep it if they were locked up.",
      "Guilt only follows if you kill a Town member. Shooting Mafia or Neutrals is fine.",
      "Nothing can save you from guilt, and you can't shoot again while you wait for it.",
      "Your bullet can't kill the Godfather, Serial Killer or Arsonist.",
    ],
    tip: "Don't shoot on a hunch. A wrong shot costs the Town two people.",
  },
  medium: {
    more: [
      "Someone killed at night gives you two names. One is their killer. For the Mafia, that's whoever went to the door.",
      "Someone voted out tells you how many of the people who voted for them weren't Town.",
      "Someone who died of guilt or a broken heart only tells you their side.",
      "It works on a body the Janitor cleaned, and nobody can see you doing it.",
    ],
    tip: "Two clues that share a name are close to proof.",
  },
  tracker: {
    more: [
      "Following whoever carries out the Mafia's kill leads you to the victim.",
      "Some roles work from home, so you'll see them visit nobody: Jailor, Spy, Medium, Amnesiac, Veteran and Survivor.",
      "If a Witch redirected the player, you see where they were sent.",
    ],
    tip: "Visiting the victim isn't proof. The Doctor might have been there too.",
  },
  lookout: {
    more: [
      "You see everyone who came, but not yourself.",
      "The Jailor, Spy, Medium and Amnesiac work from home, so you never see them.",
      "You can watch the same door every night.",
    ],
    tip: "Watch the player you'd kill if you were the Mafia.",
  },
  veteran: {
    more: [
      "Your shots kill even the Godfather. A visitor lives only if a Doctor is protecting them.",
      "Doctors, Lookouts and other friends who drop by get shot too.",
      "Fire still kills you.",
      "If you're locked up that night, the alert isn't used.",
    ],
    tip: "Act like someone worth killing, then go on alert.",
  },
  jailor: {
    more: [
      "Your prisoner is told they were jailed, but not who you are. Nobody can see you do it.",
      "A cell keeps out every attack, even fire. Nothing survives your own execution.",
      "Locking up one Mafia member doesn't stop the kill if another is free to do it.",
      "Executing a Neutral costs you nothing, but it still uses your one execution.",
    ],
    tip: "Not sure about someone? Lock them up. If nobody dies that night, you've learned something.",
  },

  /* ------------------------------ Neutral ----------------------------- */
  serial_killer: {
    more: [
      "In practice you win once every other killer is gone and you're down to you and one other player, or just you.",
      "Alone with the last Mafia member, you win. Alone with the Arsonist, you lose.",
      "The Mafia can't win while you're alive.",
      "You can't kill the Godfather, the Arsonist or anyone protected. A Bodyguard or a Veteran on alert can kill you.",
    ],
    tip: "The Mafia get blamed for your work. Let the Town hunt them first.",
  },
  jester: {
    more: [
      "Once you're voted out you've won, whatever happens next.",
      "The game carries on without you, unless the host chose to end it there.",
      "The Detective reads you as Neutral, and the Sheriff finds you clean.",
      "If the host lets players vote for themselves, your own vote counts towards getting you out.",
    ],
    tip: "Don't beg for votes. Be nervous, get caught in a small lie, and let them feel clever.",
  },
  survivor: {
    more: [
      "You win alongside whoever wins, so you can side with anyone.",
      "A vest doesn't stop fire or an execution.",
      "If you're locked up that night, the vest isn't used.",
    ],
    tip: "Don't vote to make a point. Being nobody's enemy is the plan.",
  },
  executioner: {
    more: [
      "Your target is never the Mayor or the Jailor.",
      "You have to be alive when they're voted out. After that you've won, even if you die.",
      "If there's nobody you could be given as a target, you start as a Jester.",
    ],
    tip: "Build the case slowly. Someone who only ever accuses one person stands out.",
  },
  arsonist: {
    more: [
      "Dousing counts as a visit. Striking the match doesn't.",
      "Players aren't told that they've been doused. The petrol stays on until you strike.",
      "Striking burns everyone you've doused at once. Anyone in a cell survives, and you'd have to douse them again.",
      "In practice you win once every other killer is gone and you're down to you and one other player, or just you. Alone with any other killer, you win.",
    ],
    tip: "One big fire beats three small ones. The first one tells everybody you exist.",
  },
  amnesiac: {
    more: [
      "You can't choose until someone has died, and you start the new role with all its uses.",
      "Everyone hears that somebody remembered a role, and which one, but not who. The host can turn that off.",
      "If you join the Mafia, the family is told who you are.",
      "If you die that same night, you never change. If you never choose, you don't win.",
    ],
    tip: "Wait to see which side is ahead, but not too long. Until you choose, you can't win.",
  },
  witch: {
    more: [
      "Your target acts even if they'd planned to stay in. They're told they were controlled, but not by whom.",
      "Control whoever carries out the Mafia's kill and you choose the victim, even one of their own.",
      "Nothing happens if the player has no ability they can aim, such as a Townsperson, Mayor, Medium or Jailor.",
      "You visit the player you control. If that's a Veteran on alert, you get shot.",
    ],
    tip: "The Vigilante and the Doctor are your best puppets. One wastes bullets, the other wastes care.",
  },
};

/** What takes effect when. The keys match `priority` in engine/roles.js. */
export const NIGHT_ORDER = {
  1: "Someone is locked up. They can't act and nobody can reach them.",
  2: "A Veteran sits up with a gun.",
  3: "The Witch changes where someone goes.",
  4: "Evidence is planted.",
  5: "Someone is silenced for tomorrow.",
  6: "Protection goes up.",
  7: "Every attack lands at the same moment.",
  8: "The scene is cleaned.",
  9: "Investigators and spies get their answers.",
  10: "Watchers report who went where, and the dead speak.",
  11: "A dead player's role is taken over.",
};

/** Attack, and whether each defence stops it. */
export const ATTACKS = [
  { name: "Ordinary", who: "Mafia, Serial Killer, Vigilante", tough: true, care: true, cell: true },
  { name: "Strong", who: "Veteran on alert, Bodyguard hitting back", tough: false, care: true, cell: true },
  { name: "Fire", who: "Arsonist", tough: false, care: false, cell: true },
  { name: "Execution", who: "Jailor", tough: false, care: false, cell: false },
];

export const READINGS = [
  ["Town", "Town", "Clean"],
  ["Godfather", "Town", "Suspicious"],
  ["Other Mafia", "Mafia", "Suspicious"],
  ["Serial Killer, Arsonist", "Neutral", "Suspicious"],
  ["Other Neutrals", "Neutral", "Clean"],
  ["Anyone framed that night", "Mafia", "Suspicious"],
];
