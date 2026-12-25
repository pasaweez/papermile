import type { PaperName, SetName } from './palette.ts';

/** What the visitor picks. */
export interface Look {
  set: SetName;
  paper: PaperName;
  map: boolean;
}

/** The numbers at one moment: distance, moving time, average heart rate so far. */
export type TrackPoint = [km: number, seconds: number, bpm: number | null];
/** One point of the route in mm on the card. joined: 1 if a line goes to it from the point before. */
export type RoutePoint = [share: number, x: number, y: number, joined: number];

/** What is written on the card. It does not shape the picture. */
export interface CardData {
  date: string;
  track: TrackPoint[];
  route: RoutePoint[];
}

/** What shakes the box. */
export interface Effort {
  seconds: number;
  steps: number;
  /** Watts, one value for each second. */
  power: number[];
}

export interface Run extends Effort {
  card: CardData;
}

/** Why a file cannot become a picture. */
export type FileProblem =
  | 'gpx-or-tcx'
  | 'not-fit'
  | 'damaged'
  | 'too-short'
  | 'no-distance'
  | 'unreadable';
