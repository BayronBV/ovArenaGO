import { Injectable } from '@angular/core';
import {
  ClientEvents,
  ServerEvents,
  type BroadcastEvent,
  type BroadcastSnapshot,
  type DataSourceMode,
  type DraftState,
  type LiveGameState,
  type MockCommand,
  type SeriesConfig,
  type SeriesPatch,
  type SourceStatus,
  type StampObjectivePayload,
} from '@arenago/shared';
import { io, type Socket } from 'socket.io-client';

@Injectable({ providedIn: 'root' })
export class SocketService {
  private readonly socket: Socket = io({ transports: ['websocket', 'polling'] });

  onSnapshot(handler: (snapshot: BroadcastSnapshot) => void): void {
    this.socket.on(ServerEvents.snapshot, handler);
  }

  onSeries(handler: (series: SeriesConfig) => void): void {
    this.socket.on(ServerEvents.series, handler);
  }

  onDraft(handler: (draft: DraftState | null) => void): void {
    this.socket.on(ServerEvents.draft, handler);
  }

  onLive(handler: (live: LiveGameState | null) => void): void {
    this.socket.on(ServerEvents.live, handler);
  }

  onEvent(handler: (event: BroadcastEvent) => void): void {
    this.socket.on(ServerEvents.event, handler);
  }

  onSource(handler: (source: SourceStatus) => void): void {
    this.socket.on(ServerEvents.source, handler);
  }

  setSource(mode: DataSourceMode): void {
    this.socket.emit(ClientEvents.setSource, { mode });
  }

  updateSeries(patch: SeriesPatch): void {
    this.socket.emit(ClientEvents.updateSeries, patch);
  }

  mock(command: MockCommand): void {
    this.socket.emit(ClientEvents.mock, command);
  }

  stamp(payload: StampObjectivePayload): void {
    this.socket.emit(ClientEvents.stampObjective, payload);
  }
}
