/**
 * Tanding: five levels against the everyday enemies of Jakarta, at their own stop of
 * the ride and on /tanding/. Each level is locked until the one before it is beaten,
 * and each win gives something that helps in the next one (and stays for the rest).
 * The rules are in src/scripts/match.ts, what they look like in src/scripts/fightArt.ts.
 */
export type LevelId = "nyamuk" | "macet" | "banjir" | "gelap" | "senin";
export type GearId = "raket" | "bot" | "senter" | "kopi" | "libur";

export interface Gear {
  id: GearId;
  name: string;
  /** what it is, for who does not speak Indonesian */
  what: string;
  /** what it does for him */
  does: string;
}

export interface Level {
  id: LevelId;
  name: string;
  what: string;
  /** who that is, in a line */
  threat: string;
  /** its moves, and how to get past them */
  moves: string[];
  /** what a win gives */
  reward: Gear;
  /** the line under the K.O., and under a loss */
  won: string;
  lost: string;
  /** its light on the stage */
  color: string;
}

export const levels: Level[] = [
  {
    id: "nyamuk",
    name: "Nyamuk",
    what: "The mosquito",
    threat: "Two in the morning, and it has found your ear.",
    moves: ["Dives at you: block it, then punch while it is low", "Up in the air it is safe from fists: jump and kick"],
    reward: { id: "raket", name: "Raket nyamuk", what: "An electric swatter", does: "Your punches reach almost twice as far." },
    won: "Silence at last. You may sleep now.",
    lost: "Wait for the dive. After it, it hangs low for a second, and that is your chance.",
    color: "#8fe3b6",
  },
  {
    id: "macet",
    name: "Macet",
    what: "The traffic jam",
    threat: "Nothing in it moves, except towards you.",
    moves: ["Its bumper hits hard: stay a step away, your swatter reaches", "Sends an angkot or scooters along the floor: jump"],
    reward: { id: "bot", name: "Sepatu bot", what: "Rubber boots", does: "Water does not slow you down, and your kicks land harder." },
    won: "The road is clear. Nobody knows for how long.",
    lost: "Stay just out of its bumper's reach. The swatter still gets there.",
    color: "#ff9a6a",
  },
  {
    id: "banjir",
    name: "Banjir",
    what: "The flood",
    threat: "It comes every year, and it is always a surprise.",
    moves: ["Rolls waves along the floor: jump them", "Goes under and comes up below you: leave the bubbles"],
    reward: { id: "senter", name: "Senter kepala", what: "A headlamp", does: "Lights up whatever stands in front of you." },
    won: "Back down the drain, sandals and all.",
    lost: "When it goes under, keep walking. It comes up where you stood.",
    color: "#74c7ec",
  },
  {
    id: "gelap",
    name: "Gelap",
    what: "The power cut",
    threat: "Always in the middle of something you did not save.",
    moves: ["Turns up behind you in the dark: at the ! turn round", "Whips with its cables: block. Sends sparks: jump"],
    reward: { id: "kopi", name: "Kopi tubruk", what: "Black coffee", does: "More health, and your horn is ready from the first second." },
    won: "And there was light. The whole kampung cheers.",
    lost: "Your headlamp shines the way you face. At the ! turn round before it strikes.",
    color: "#b9a6ff",
  },
  {
    id: "senin",
    name: "Senin",
    what: "Monday",
    threat: "Comes back every week. Nobody has beaten it for good.",
    moves: ["Rings so hard that the floor shakes: jump", "Throws e-mails: block them. Down is not out: it snoozes"],
    reward: { id: "libur", name: "Tanggal merah", what: "A day off", does: "Red on the calendar. Nobody can make you work today." },
    won: "Monday is down. Enjoy the day off.",
    lost: "Save your horn for its second alarm. Everybody forgets that one.",
    color: "#ffd166",
  },
];

/** what he brings to a level: the rewards of all levels before it */
export const gearFor = (id: LevelId): Gear[] => levels.slice(0, levels.findIndex((l) => l.id === id)).map((l) => l.reward);
