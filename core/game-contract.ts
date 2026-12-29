// What a game tells the shared lobby about itself. Safe for the browser: no questions, no answers.
export type SettingValue = string | number | boolean;
export type Settings = Record<string, SettingValue>;

type Base = {
  key: string; tab: string; label: string; help: string;
  /** Different help text per chosen value. */
  helps?: Record<string, string>;
  /** Only shown when this is true. */
  when?: (get: (key: string) => SettingValue) => boolean;
  /** Words for the summary line in the lobby. Empty = not mentioned. */
  say?: (value: SettingValue) => string;
};
export type SettingDef =
  | (Base & { type: 'choice'; options: [string, string][]; def: string })
  | (Base & { type: 'number'; min: number; max: number; def: number })
  | (Base & { type: 'toggle'; def: boolean })
  | (Base & { type: 'player' });

export type GameInfo = {
  id: string; title: string; desc: string; min: number; max: number; art: string;
  settings: SettingDef[];
  teamNames: string[];
  /** Only in teams, and everyone is on one, also the host. Each team needs at least two players. */
  allTeams?: true;
  /** Another reason why this game cannot start yet, in words for the lobby. Empty = none. */
  problem?: (players: number, get: (key: string) => SettingValue, content: ContentInfo) => string;
};

/** What the lobby may know about the chosen quiz. Never add questions or answers here. */
export type ContentInfo = {
  /** `boards` is 0 for games without boards. */
  id: string; name: string; boards: number; questions: number;
  /** Boards (1-based) that only work in teams. */
  teamBoards: number[];
  hasFinal: boolean;
};

export function settingValue(game: GameInfo, settings: Settings, key: string): SettingValue {
  const own = settings[key];
  if (own !== undefined) return own;
  const def = game.settings.find((s) => s.key === key);
  return def && def.type !== 'player' ? def.def : '';
}

/** True when the value is allowed for this setting. The room itself checks that a chosen player exists. */
export function settingAllowed(def: SettingDef, value: SettingValue): boolean {
  switch (def.type) {
    case 'choice': return def.options.some(([k]) => k === value);
    case 'number': return typeof value === 'number' && Number.isInteger(value) && value >= def.min && value <= def.max;
    case 'toggle': return typeof value === 'boolean';
    case 'player': return typeof value === 'string';
  }
}
