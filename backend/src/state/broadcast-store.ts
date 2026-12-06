import {
  type BroadcastEvent,
  type BroadcastPhase,
  type BroadcastSnapshot,
  type DraftState,
  type LiveGameState,
  type SeriesConfig,
  type SeriesPatch,
  type SourceStatus,
} from "@arenago/shared";
import { config } from "../config.js";
import { saveSeries } from "./series-file.js";

export type StoreMessage =
  | { type: "snapshot" }
  | { type: "series" }
  | { type: "draft" }
  | { type: "live" }
  | { type: "event"; event: BroadcastEvent }
  | { type: "source" };

type Listener = (message: StoreMessage) => void;

function defaultSource(): SourceStatus {
  return {
    mode: "mock",
    lcu: "disconnected",
    liveClient: "disconnected",
    ddragon: "missing",
  };
}

export class BroadcastStore {
  private series: SeriesConfig;
  private draft: DraftState | null = null;
  private live: LiveGameState | null = null;
  private recentEvents: BroadcastEvent[] = [];
  private seenEventIds = new Set<string>();
  private phase: BroadcastPhase = "idle";
  private source: SourceStatus = defaultSource();
  private listeners = new Set<Listener>();

  constructor(series: SeriesConfig) {
    this.series = series;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  snapshot(): BroadcastSnapshot {
    return {
      source: this.source,
      series: this.series,
      phase: this.phase,
      draft: this.draft,
      live: this.live,
      recentEvents: this.recentEvents,
    };
  }

  getSeries(): SeriesConfig {
    return this.series;
  }

  getPhase(): BroadcastPhase {
    return this.phase;
  }

  getSource(): SourceStatus {
    return this.source;
  }

  getLive(): LiveGameState | null {
    return this.live;
  }

  updateSeries(patch: SeriesPatch): SeriesConfig {
    const next = mergeSeries(this.series, patch);
    this.series = next;
    void saveSeries(next).catch((error: unknown) => {
      console.error("[series] no se pudo guardar", error);
    });
    this.emit({ type: "series" });
    return next;
  }

  setSeriesLogo(team: "home" | "away", logoFile: string): void {
    this.series = {
      ...this.series,
      teams: {
        ...this.series.teams,
        [team]: { ...this.series.teams[team], logoFile },
      },
    };
    void saveSeries(this.series).catch((error: unknown) => {
      console.error("[series] no se pudo guardar", error);
    });
    this.emit({ type: "series" });
  }

  setDraft(draft: DraftState | null): void {
    this.draft = draft;
    this.emit({ type: "draft" });
  }

  setLive(live: LiveGameState | null): void {
    this.live = live;
    this.emit({ type: "live" });
  }

  setPhase(phase: BroadcastPhase): void {
    if (this.phase === phase) {
      return;
    }
    this.phase = phase;
    this.emit({ type: "snapshot" });
  }

  patchSource(patch: Partial<SourceStatus>): void {
    const next: SourceStatus = { ...this.source, ...patch };
    if (JSON.stringify(next) === JSON.stringify(this.source)) {
      return;
    }
    this.source = next;
    this.emit({ type: "source" });
  }

  pushEvent(event: BroadcastEvent): boolean {
    if (this.seenEventIds.has(event.id)) {
      return false;
    }
    this.seenEventIds.add(event.id);
    this.recentEvents = [...this.recentEvents, event].slice(-config.recentEventLimit);
    this.emit({ type: "event", event });
    return true;
  }

  replaceRecentEvents(events: BroadcastEvent[]): void {
    this.seenEventIds = new Set(events.map((event) => event.id));
    this.recentEvents = events.slice(-config.recentEventLimit);
    this.emit({ type: "snapshot" });
  }

  clearMatch(): void {
    this.draft = null;
    this.live = null;
    this.recentEvents = [];
    this.seenEventIds.clear();
    this.phase = "idle";
    this.emit({ type: "snapshot" });
  }

  private emit(message: StoreMessage): void {
    for (const listener of this.listeners) {
      listener(message);
    }
  }
}

export function mergeSeries(current: SeriesConfig, patch: SeriesPatch): SeriesConfig {
  return {
    ...current,
    ...defined({
      title: patch.title,
      format: patch.format,
      gameIndex: patch.gameIndex,
      patch: patch.patch,
      locale: patch.locale,
      blueSide: patch.blueSide,
    }),
    teams: {
      home: {
        ...current.teams.home,
        ...stripLogo(patch.teams?.home),
        key: "home",
      },
      away: {
        ...current.teams.away,
        ...stripLogo(patch.teams?.away),
        key: "away",
      },
    },
    privacy: {
      showPlayerNames: patch.privacy?.showPlayerNames ?? current.privacy.showPlayerNames,
      nameOverrides: patch.privacy?.nameOverrides ?? current.privacy.nameOverrides,
    },
  };
}

function stripLogo(
  patch: { logoFile?: string | null } | undefined,
): Record<string, unknown> | undefined {
  if (!patch) {
    return undefined;
  }
  const next: Record<string, unknown> = { ...patch };
  delete next.logoFile;
  return next;
}

function defined<T extends Record<string, unknown>>(value: T): Partial<T> {
  const entries = Object.entries(value).filter(([, entry]) => entry !== undefined);
  return Object.fromEntries(entries) as Partial<T>;
}
