import type { AccentColor } from "@/lib/games";

// Tipos de puntuaciones (el BFF de Angular lee y guarda en src/server).
export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string;
}

export interface RecentScore {
  player: string;
  gameTitle: string;
  color: AccentColor;
  score: number;
  createdAt: string;
}

