import { Component, effect, inject, signal } from '@angular/core';
import type { Side } from '@arenago/shared';
import { BroadcastState } from '../../../core/broadcast-state';
import { ChampionCatalog } from '../../../core/champion-catalog';
import { StageFrameComponent } from '../../../overlay/stage/stage-frame.component';
import { PlayerRailComponent } from './player-rail.component';
import { ScoreboardComponent } from './scoreboard.component';
import { ScorebugComponent } from './scorebug.component';

@Component({
  selector: 'app-ingame-overlay',
  imports: [StageFrameComponent, ScorebugComponent, PlayerRailComponent, ScoreboardComponent],
  templateUrl: './ingame-overlay.component.html',
  styleUrl: './ingame-overlay.component.css',
})
export class IngameOverlayComponent {
  protected readonly state = inject(BroadcastState);
  private readonly catalog = inject(ChampionCatalog);
  protected readonly sides: Side[] = ['ORDER', 'CHAOS'];
  protected readonly flashSlot = signal<string | null>(null);
  private primed = false;
  private lastEventId: string | null = null;

  constructor() {
    effect(() => {
      const series = this.state.series();
      this.catalog.ensure(series?.patch ?? '', series?.locale ?? 'es_MX');
    });
    effect(() => {
      const latest = this.state.events().at(-1);
      const live = this.state.live();
      if (!latest) {
        return;
      }
      if (!this.primed) {
        this.primed = true;
        this.lastEventId = latest.id;
        return;
      }
      if (latest.id === this.lastEventId) {
        return;
      }
      this.lastEventId = latest.id;
      const name = latest.killerName;
      const player = name
        ? [...(live?.teams.ORDER.players ?? []), ...(live?.teams.CHAOS.players ?? [])].find(
            (entry) => entry.riotIdGameName === name || entry.displayName === name,
          )
        : undefined;
      const key = player ? `${player.side}:${player.slot}` : null;
      this.flashSlot.set(key);
      window.setTimeout(() => {
        if (this.flashSlot() === key) {
          this.flashSlot.set(null);
        }
      }, 700);
    });
  }

  protected clock(): number {
    const live = this.state.live();
    if (!live) {
      return 0;
    }
    return live.gameTime + Math.max(0, (this.state.now() - live.receivedAt) / 1000);
  }
}
