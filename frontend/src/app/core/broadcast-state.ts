import { computed, inject, Injectable, signal } from '@angular/core';
import type { BroadcastEvent, BroadcastSnapshot } from '@arenago/shared';
import { SocketService } from './socket.service';

@Injectable({ providedIn: 'root' })
export class BroadcastState {
  private readonly socket = inject(SocketService);
  private readonly snapshotState = signal<BroadcastSnapshot | null>(null);
  readonly now = signal(Date.now());
  readonly snapshot = this.snapshotState.asReadonly();
  readonly series = computed(() => this.snapshotState()?.series ?? null);
  readonly draft = computed(() => this.snapshotState()?.draft ?? null);
  readonly live = computed(() => this.snapshotState()?.live ?? null);
  readonly source = computed(() => this.snapshotState()?.source ?? null);
  readonly phase = computed(() => this.snapshotState()?.phase ?? 'idle');
  readonly events = computed(() => this.snapshotState()?.recentEvents ?? []);
  readonly gameClock = computed(() => {
    const live = this.snapshotState()?.live;
    if (!live) {
      return 0;
    }
    return live.gameTime + Math.max(0, this.now() - live.receivedAt) / 1000;
  });

  constructor() {
    this.socket.onSnapshot((snapshot) => this.snapshotState.set(snapshot));
    this.socket.onSeries((series) => this.patch({ series }));
    this.socket.onDraft((draft) => this.patch({ draft }));
    this.socket.onLive((live) => this.patch({ live }));
    this.socket.onSource((source) => this.patch({ source }));
    this.socket.onEvent((event) => this.pushEvent(event));
    setInterval(() => this.now.set(Date.now()), 200);
  }

  private patch(
    partial: Partial<
      Pick<BroadcastSnapshot, 'series' | 'draft' | 'live' | 'source' | 'phase'>
    >,
  ): void {
    this.snapshotState.update((current) => (current ? { ...current, ...partial } : current));
  }

  private pushEvent(event: BroadcastEvent): void {
    this.snapshotState.update((current) => {
      if (!current || current.recentEvents.some((entry) => entry.id === event.id)) {
        return current;
      }
      return { ...current, recentEvents: [...current.recentEvents, event].slice(-20) };
    });
  }
}
