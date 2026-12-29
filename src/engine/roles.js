/**
 * roles.js — the cast.
 *
 * Every role is data plus one function, `night(ctx)`, which returns the
 * choices that role has tonight. The night screen, the moderator's dashboard,
 * the bots and the engine's own validation all read that same answer, so a
 * new role only has to describe its choices here and its effect in night.js.
 *
 * Field shapes returned by `night`:
 *   { key, label, type: "player", options: [playerId], optional? }
 *   { key, label, type: "choice", options: [{ value, label }], optional? }
 */

export const TEAMS = {
  mafia: { id: "mafia", name: "Mafia", goal: "Outnumber everyone else." },
  town: { id: "town", name: "Town", goal: "Get rid of every Mafia member and every lone killer." },
  neutral: { id: "neutral", name: "Neutral", goal: "Play for yourself." },
};

const target = (label, options, extra = {}) => ({ key: "target", label, type: "player", options, ...extra });
const kill = (ctx) => ({
  key: "kill",
  label: "Who should the family eliminate?",
  type: "player",
  options: ctx.nonAllies,
  optional: true,
});
/** Mafia members share the nightly kill, on top of whatever else they do. */
const mafia = (own = () => []) => (ctx) => [...(ctx.killsAllowed ? [kill(ctx)] : []), ...own(ctx)];
const left = (n, word) => `${n} ${word}${n === 1 ? "" : "s"} left`;

const MAFIA_WIN = "The Mafia equal or outnumber everyone else still alive.";
const TOWN_WIN = "Every Mafia member and lone killer is gone.";

/**
 * priority  Order in which the ability takes effect at night; lower is earlier.
 *           99 means never. The steps are named in guide.js.
 * power     Rough strength, + helps Town and − hurts it. Used by the balance check.
 * defense   0 none, 1 survives an ordinary attack.
 * unique    Never dealt twice, even when duplicates are allowed.
 * visits    Whether using the ability means going to someone's door.
 */
export const ROLES = [
  /* ------------------------------ Mafia ------------------------------ */
  {
    id: "godfather", name: "Godfather", team: "mafia", unique: true, priority: 7, power: -8, defense: 1,
    tagline: "Nothing happens in this city without a nod from you.",
    ability: "You have the final say on who the Mafia eliminates each night.",
    limits: "An ordinary attack can't kill you, and the Detective reads you as Town. The Sheriff isn't fooled.",
    win: MAFIA_WIN, night: mafia(),
  },
  {
    id: "mafioso", name: "Mafioso", team: "mafia", priority: 7, power: -6,
    tagline: "You do the work nobody talks about at dinner.",
    ability: "You help choose the nightly target, and you carry out the elimination yourself.",
    limits: "You visit the victim, so a Lookout or Tracker can place you at the scene.",
    win: MAFIA_WIN, night: mafia(),
  },
  {
    id: "consigliere", name: "Consigliere", team: "mafia", priority: 9, power: -8,
    tagline: "You know everyone's secrets. It's why they still invite you.",
    ability: "Each night, learn one player's exact role.",
    limits: "You visit the player you investigate.",
    win: MAFIA_WIN, night: mafia((c) => [target("Whose secrets do you want?", c.nonAllies, { optional: true })]),
  },
  {
    id: "silencer", name: "Silencer", team: "mafia", priority: 5, power: -6,
    tagline: "A quiet word from you, and nobody hears another from them.",
    ability: "Each night, choose a player who can't speak or chat the next day.",
    limits: "You can't silence the same player two nights running. They can still vote.",
    win: MAFIA_WIN,
    night: mafia((c) => [target("Who stays quiet tomorrow?", c.nonAllies.filter((id) => id !== c.flags.lastTarget), { optional: true })]),
  },
  {
    id: "framer", name: "Framer", team: "mafia", priority: 4, power: -6,
    tagline: "Evidence is just something you leave lying around.",
    ability: "Each night, plant evidence on a player so the Detective and Sheriff read them as Mafia.",
    limits: "The evidence only lasts one night. The Consigliere isn't fooled.",
    win: MAFIA_WIN, night: mafia((c) => [target("Who takes the blame?", c.nonAllies, { optional: true })]),
  },
  {
    id: "janitor", name: "Janitor", team: "mafia", priority: 8, power: -7, uses: 2,
    tagline: "By the time anyone looks, there's nothing to see.",
    ability: "Clean up after tonight's kill: the Town never learns the victim's role, but you do.",
    limits: "Twice per game. Only used up if the Mafia's kill succeeds.",
    win: MAFIA_WIN,
    night: mafia((c) => c.uses > 0 && c.killsAllowed
      ? [{ key: "mode", label: `Clean up tonight? (${left(c.uses, "clean-up")})`, type: "choice", optional: true, options: [{ value: "clean", label: "Clean up the scene" }] }]
      : []),
  },
  {
    id: "spy", name: "Spy", team: "mafia", priority: 9, power: -6, visits: false,
    tagline: "You sit two tables over and never turn around.",
    ability: "Each night, learn what kind of thing one player did: protected, investigated, attacked, or stayed in.",
    limits: "You never learn who they did it to.",
    win: MAFIA_WIN, night: mafia((c) => [target("Who are you watching?", c.nonAllies, { optional: true })]),
  },

  /* ------------------------------- Town ------------------------------ */
  {
    id: "townsperson", name: "Townsperson", team: "town", basic: true, priority: 99, power: 1,
    tagline: "No badge, no gun. Just a good eye for a liar.",
    ability: "You have no night ability. Your vote and your voice are your weapons.",
    limits: "None.", win: TOWN_WIN, night: () => [],
  },
  {
    id: "detective", name: "Detective", team: "town", priority: 9, power: 7,
    tagline: "The rain never stops, and neither do you.",
    ability: "Each night, learn which side one player is on: Town, Mafia or Neutral.",
    limits: "The Godfather reads as Town. A framed player reads as Mafia.",
    win: TOWN_WIN, night: (c) => [target("Who do you investigate?", c.others, { optional: true })],
  },
  {
    id: "doctor", name: "Doctor", team: "town", priority: 6, power: 5, uses: 1,
    tagline: "House calls after midnight. No questions asked.",
    ability: "Each night, protect one player from an ordinary or strong attack.",
    limits: "You can protect yourself once per game. Fire and executions can't be treated.",
    win: TOWN_WIN,
    night: (c) => [target("Who do you protect?", c.uses > 0 ? [...c.others, c.self] : c.others, { optional: true })],
  },
  {
    id: "bodyguard", name: "Bodyguard", team: "town", priority: 6, power: 5,
    tagline: "Anyone who wants them goes through you.",
    ability: "Each night, guard one player. If someone attacks them, you step in and take the attacker down.",
    limits: "You take the hit yourself, and die unless a Doctor is treating you. You can't guard yourself.",
    win: TOWN_WIN, night: (c) => [target("Who do you guard?", c.others, { optional: true })],
  },
  {
    id: "sheriff", name: "Sheriff", team: "town", priority: 9, power: 6,
    tagline: "You can smell a rat, even in a very good suit.",
    ability: "Each night, learn whether one player is suspicious. Mafia and lone killers are, and the Godfather can't hide from you.",
    limits: "You don't learn which kind of trouble they are. A framed player looks suspicious.",
    win: TOWN_WIN, night: (c) => [target("Who do you look into?", c.others, { optional: true })],
  },
  {
    id: "mayor", name: "Mayor", team: "town", unique: true, priority: 99, power: 6,
    tagline: "One speech from you can turn the whole room.",
    ability: "Once, during the day, reveal yourself. From then on your vote counts three times.",
    limits: "Everyone learns who you are, for good. No night ability.",
    win: TOWN_WIN, night: () => [],
  },
  {
    id: "vigilante", name: "Vigilante", team: "town", priority: 7, power: 5, uses: 2,
    tagline: "The law had its chance.",
    ability: "At night, shoot a player you believe is guilty.",
    limits: "Two bullets, none on the first night. Shoot a Town member and you die of guilt the next night.",
    win: TOWN_WIN,
    night: (c) => c.uses > 0 && c.round > 1 && c.killsAllowed && !c.flags.guilt
      ? [target(`Who do you shoot? (${left(c.uses, "bullet")})`, c.others, { optional: true })] : [],
  },
  {
    id: "medium", name: "Medium", team: "town", priority: 10, power: 4, visits: false,
    tagline: "The dead have opinions. You take notes.",
    ability: "Each night, contact a dead player. You learn their side, plus a clue about how they died.",
    limits: "Each spirit speaks once. Clues narrow things down; they never name a killer outright.",
    win: TOWN_WIN,
    night: (c) => {
      const spirits = c.dead.filter((id) => !(c.flags.contacted || []).includes(id));
      return spirits.length ? [target("Which spirit do you call?", spirits, { optional: true })] : [];
    },
  },
  {
    id: "tracker", name: "Tracker", team: "town", priority: 10, power: 5,
    tagline: "Everybody leaves footprints.",
    ability: "Each night, follow one player and learn who they visited.",
    limits: "You learn where they went, not what they did there.",
    win: TOWN_WIN, night: (c) => [target("Who do you follow?", c.others, { optional: true })],
  },
  {
    id: "lookout", name: "Lookout", team: "town", priority: 10, power: 5,
    tagline: "Cold coffee, dark car, clear view of the door.",
    ability: "Each night, watch one player's door and learn who visited them.",
    limits: "You learn who came, not why.",
    win: TOWN_WIN, night: (c) => [target("Whose door do you watch?", c.others, { optional: true })],
  },
  {
    id: "veteran", name: "Veteran", team: "town", priority: 2, power: 5, uses: 3,
    tagline: "You sleep in the chair, facing the door.",
    ability: "Go on alert for a night. You can't be killed by ordinary attacks, and you shoot everyone who visits.",
    limits: "Three alerts. You shoot friends as readily as enemies.",
    win: TOWN_WIN,
    night: (c) => c.uses > 0
      ? [{ key: "mode", label: `Stay up tonight? (${left(c.uses, "alert")})`, type: "choice", optional: true, options: [{ value: "alert", label: "Go on alert" }] }] : [],
  },
  {
    id: "jailor", name: "Jailor", team: "town", unique: true, priority: 1, power: 7, uses: 1,
    tagline: "One cell. One key. Yours.",
    ability: "Each night, lock one player up. They can't act, and nobody can reach them. Once per game you can execute your prisoner.",
    limits: "No executions on the first night. Execute a Town member and you lose the key for good.",
    win: TOWN_WIN,
    night: (c) => {
      if (c.flags.lostKey) return [];
      const modes = [{ value: "detain", label: "Lock them up" }];
      if (c.uses > 0 && c.round > 1 && c.config.jailorExecutes) modes.push({ value: "execute", label: "Execute them" });
      return [
        target("Who spends the night in your cell?", c.others, { optional: true }),
        ...(modes.length > 1 ? [{ key: "mode", label: "What happens to them?", type: "choice", options: modes, optional: true }] : []),
      ];
    },
  },

  /* ------------------------------ Neutral ----------------------------- */
  {
    id: "serial_killer", name: "Serial Killer", team: "neutral", killer: true, unique: true, priority: 7, power: -9, defense: 1,
    tagline: "You don't want the city. You want it empty.",
    ability: "Each night, attack one player.",
    limits: "An ordinary attack can't kill you, but the Sheriff finds you suspicious.",
    win: "Be the last one standing.",
    night: (c) => c.killsAllowed ? [target("Who do you attack?", c.others, { optional: true })] : [],
  },
  {
    id: "jester", name: "Jester", team: "neutral", priority: 99, power: -2,
    tagline: "The whole joke is that they think they won.",
    ability: "Make the Town vote you out.",
    limits: "Dying at night doesn't count. No night ability.",
    win: "Get voted out during the day.", night: () => [],
  },
  {
    id: "survivor", name: "Survivor", team: "neutral", priority: 6, power: 0, uses: 3,
    tagline: "You've outlived three bosses and two mayors.",
    ability: "At night, put on a bulletproof vest that stops ordinary and strong attacks.",
    limits: "Three vests.",
    win: "Be alive when the game ends, whoever wins.",
    night: (c) => c.uses > 0
      ? [{ key: "mode", label: `Wear a vest tonight? (${left(c.uses, "vest")})`, type: "choice", optional: true, options: [{ value: "vest", label: "Put on the vest" }] }] : [],
  },
  {
    id: "executioner", name: "Executioner", team: "neutral", priority: 99, power: -3,
    tagline: "You picked a name years ago. Now you just have to sell it.",
    ability: "You're given a Town member as your target. Talk everyone into voting them out.",
    limits: "If your target dies any other way, you become a Jester. No night ability.",
    win: "Your target is voted out.", night: () => [],
  },
  {
    id: "arsonist", name: "Arsonist", team: "neutral", killer: true, unique: true, priority: 7, power: -8, defense: 1,
    tagline: "Patience, a can of petrol, and one match.",
    ability: "Each night, either douse a player in petrol or strike the match and burn everyone you've doused.",
    limits: "Nothing but a jail cell saves someone from the fire.",
    win: "Be the last one standing.",
    night: (c) => {
      const modes = [{ value: "douse", label: "Douse someone" }];
      if ((c.flags.doused || []).some((id) => c.others.includes(id)) && c.killsAllowed) modes.push({ value: "ignite", label: "Strike the match" });
      return [
        { key: "mode", label: "What's the plan?", type: "choice", options: modes, optional: true },
        target("Who gets doused?", c.others.filter((id) => !(c.flags.doused || []).includes(id)), { optional: true, when: ["mode", "douse"] }),
      ];
    },
  },
  {
    id: "amnesiac", name: "Amnesiac", team: "neutral", priority: 11, power: 0, visits: false,
    tagline: "Someone died tonight. Funny, their life feels familiar.",
    ability: "Choose a dead player and take over their role, their side and their way of winning.",
    limits: "Once. After that you are that role for the rest of the game.",
    win: "Remember who you were, then win as that role.",
    night: (c) => c.dead.length ? [target("Whose life do you remember?", c.dead, { optional: true })] : [],
  },
  {
    id: "witch", name: "Witch", team: "neutral", unique: true, priority: 3, power: -6,
    tagline: "They'll swear it was their own idea.",
    ability: "Each night, take control of one player and choose who they use their ability on.",
    limits: "Not the same player two nights running. Prisoners, Veterans on alert and other Witches resist.",
    win: "Be alive when the Town loses.",
    night: (c) => [
      target("Who do you control?", c.others.filter((id) => id !== c.flags.lastTarget), { optional: true }),
      { key: "target2", label: "Who do you send them to?", type: "player", options: c.others, optional: true, not: "target" },
    ],
  },
];

/** "the Godfather", but "a Townsperson": some roles come in numbers. */
export const aRole = (id) => `${ROLE[id].basic || id === "mafioso" ? "a" : "the"} ${ROLE[id].name}`;

export const ROLE = Object.fromEntries(ROLES.map((r) => [r.id, r]));

/** Roles whose single night target a Witch can point somewhere else. */
export const REDIRECTABLE = new Set([
  "consigliere", "silencer", "framer", "spy", "detective", "doctor", "bodyguard", "sheriff",
  "vigilante", "tracker", "lookout", "serial_killer", "arsonist",
]);

/** What the Spy hears: the kind of thing a role does, never to whom. */
export const DEED = {
  consigliere: "investigated someone", detective: "investigated someone", sheriff: "investigated someone",
  tracker: "watched someone", lookout: "watched someone", spy: "watched someone",
  doctor: "protected someone", bodyguard: "protected someone",
  vigilante: "attacked someone", serial_killer: "attacked someone",
  silencer: "meddled with someone", framer: "meddled with someone", witch: "meddled with someone", arsonist: "meddled with someone",
  jailor: "locked someone up", veteran: "stayed up with a gun", survivor: "stayed in, wearing a vest",
};
