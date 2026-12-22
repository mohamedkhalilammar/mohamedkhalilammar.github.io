/**
 * Final board of the Securinets International CTF Finals, Tunis, 20 December 2026.
 * Transcribed from the organisers' scoreboard after it closed ("FINISHED", 20 teams).
 */
export interface FinalsTeam {
  rank: number;
  name: string;
  score: number;
  solves: number;
  /** Challenges this team solved before anyone else. */
  firstBloods: number;
}

const BOARD: ReadonlyArray<readonly [name: string, score: number, solves: number, firstBloods: number]> = [
  ["ASIS", 2392, 8, 4],
  ["MOJO-JOJO", 1995, 8, 3],
  ["MEPhI CTF", 1713, 6, 2],
  ["0xfun", 1690, 7, 1],
  ["PixelPioneers25", 1613, 7, 1],
  ["Zer0Latency", 1527, 7, 0],
  ["Qu4nt1x", 1494, 7, 0],
  ["1nno$leuths", 1426, 7, 1],
  ["0xUEMF", 1390, 6, 2],
  ["phreaks", 1348, 6, 0],
  ["Tleb o Tkhezez", 1128, 6, 1],
  ["B4", 1117, 6, 0],
  ["Phr34kacee", 950, 4, 1],
  ["Dacia Team", 479, 3, 1],
  ["TCO{M4F1CH_1TAL14}", 300, 2, 0],
  ["CP_Z3R0", 300, 2, 0],
  ["RUY", 300, 2, 0],
  ["f3l4g4", 0, 0, 0],
  ["Hankss", 0, 0, 0],
  ["skred", 0, 0, 0],
];

export const finalsBoard: readonly FinalsTeam[] = BOARD.map(([name, score, solves, firstBloods], i) => ({
  rank: i + 1,
  name,
  score,
  solves,
  firstBloods,
}));

/** Khalil's team. */
export const OUR_TEAM = "MOJO-JOJO";
export const ourIndex = finalsBoard.findIndex((t) => t.name === OUR_TEAM);

export const finalsEvent = {
  name: "Securinets International CTF Finals 2026",
  date: "20 December 2026",
  city: "Tunis",
} as const;
