/** Five pastels for each set, from the longest stick to the shortest. */
export const SETS = {
  sea: ['#2f7fa8', '#1f5a8a', '#58aeb8', '#9fd0d2', '#173b63'],
  forest: ['#2f8f66', '#1c6b50', '#6fb48a', '#a9c97f', '#12453a'],
  lavender: ['#8a72b8', '#66509a', '#b295cf', '#d8b4d6', '#41336e'],
  sunset: ['#e2734f', '#c94f58', '#f0a35e', '#f6c98a', '#8f3550'],
  earth: ['#a9674a', '#7d4836', '#c98f63', '#dfbd8c', '#4d2f29'],
  mist: ['#6f8296', '#4e6076', '#98a8b4', '#c3cbd0', '#2c3a4c'],
};
export const PAPERS = {
  white: { ground: [250, 250, 248], ink: '#34373b' },
  black: { ground: [38, 39, 42], ink: '#e3e2dd' },
};
export type SetName = keyof typeof SETS;
export type PaperName = keyof typeof PAPERS;
export const DEFAULT_LOOK = { set: 'sea', paper: 'white', map: true } as const;
