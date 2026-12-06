export type Side = "ORDER" | "CHAOS";
export type SeriesFormat = "BO1" | "BO3" | "BO5";
export type DataSourceMode = "mock" | "live";
export type BroadcastPhase = "idle" | "draft" | "ingame" | "postgame";
export type SeriesTeamKey = "home" | "away";

export interface TeamIdentity {
  key: SeriesTeamKey;
  name: string;
  tag: string;
  logoFile: string | null;
  score: number;
}

export interface PrivacyOptions {
  showPlayerNames: boolean;
  nameOverrides: Array<{ side: Side; slot: number; name: string }>;
}

export interface SeriesConfig {
  title: string;
  format: SeriesFormat;
  gameIndex: number;
  patch: string;
  locale: string;
  teams: { home: TeamIdentity; away: TeamIdentity };
  blueSide: SeriesTeamKey;
  privacy: PrivacyOptions;
}

export type SeriesPatch = Partial<
  Omit<SeriesConfig, "teams" | "privacy">
> & {
  teams?: {
    home?: Partial<Omit<TeamIdentity, "key">>;
    away?: Partial<Omit<TeamIdentity, "key">>;
  };
  privacy?: Partial<Omit<PrivacyOptions, "nameOverrides">> & {
    nameOverrides?: PrivacyOptions["nameOverrides"];
  };
};

export function seriesTeamForSide(series: SeriesConfig, side: Side): TeamIdentity {
  const blueIsHome = series.blueSide === "home";
  if (side === "ORDER") {
    return blueIsHome ? series.teams.home : series.teams.away;
  }
  return blueIsHome ? series.teams.away : series.teams.home;
}

export function defaultSeries(): SeriesConfig {
  return {
    title: "Custom",
    format: "BO1",
    gameIndex: 1,
    patch: "",
    locale: "es_MX",
    teams: {
      home: { key: "home", name: "Equipo Azul", tag: "AZUL", logoFile: null, score: 0 },
      away: { key: "away", name: "Equipo Rojo", tag: "ROJO", logoFile: null, score: 0 },
    },
    blueSide: "home",
    privacy: { showPlayerNames: true, nameOverrides: [] },
  };
}
