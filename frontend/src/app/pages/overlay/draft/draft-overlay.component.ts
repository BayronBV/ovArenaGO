import { Component, computed, effect, inject } from '@angular/core';
import { seriesTeamForSide, type DraftAction, type DraftSlot, type Side } from '@arenago/shared';
import { BroadcastState } from '../../../core/broadcast-state';
import { ChampionCatalog } from '../../../core/champion-catalog';
import { StageFrameComponent } from '../../../overlay/stage/stage-frame.component';
import { DraftSlotComponent } from './draft-slot.component';

@Component({
  selector: 'app-draft-overlay',
  imports: [StageFrameComponent, DraftSlotComponent],
  templateUrl: './draft-overlay.component.html',
  styleUrl: './draft-overlay.component.css',
})
export class DraftOverlayComponent {
  private readonly state = inject(BroadcastState);
  private readonly catalog = inject(ChampionCatalog);
  protected readonly sides: Side[] = ['ORDER', 'CHAOS'];

  constructor() {
    effect(() => {
      const series = this.state.series();
      this.catalog.ensure(series?.patch ?? '', series?.locale ?? 'es_MX');
    });
  }

  protected readonly patch = computed(() => this.state.series()?.patch ?? '');

  protected readonly clock = computed(() => {
    const timer = this.state.draft()?.timer;
    if (!timer || timer.isInfinite) {
      return { label: '∞', urgent: false };
    }
    const left = Math.max(0, timer.remainingMs - (this.state.now() - timer.syncedAt));
    const seconds = Math.ceil(left / 1000);
    const label = seconds >= 60 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : String(seconds);
    return { label, urgent: seconds <= 10 };
  });

  protected picks(side: Side): DraftSlot[] {
    const current = this.state.draft()?.picks[side] ?? [];
    return Array.from({ length: 5 }, (_, slot) => {
      return (
        current[slot] ?? {
          cellId: side === 'ORDER' ? slot : slot + 5,
          side,
          slot,
          status: 'idle' as const,
          championId: null,
          championKey: null,
          position: '',
          spell1Id: null,
          spell2Id: null,
          displayName: '',
        }
      );
    });
  }

  protected bans(side: Side): Array<DraftAction | null> {
    const current = this.state.draft()?.bans[side] ?? [];
    return Array.from({ length: 5 }, (_, index) => current[index] ?? null);
  }

  protected banKey(action: DraftAction | null): string | null {
    if (!action?.championId) {
      return null;
    }
    return this.catalog.resolve(action.championId)?.key ?? null;
  }

  protected championLabel(slot: DraftSlot): string {
    return this.catalog.resolve(slot.championKey)?.name ?? slot.championKey ?? '';
  }

  protected tag(side: Side): string {
    const series = this.state.series();
    if (!series) {
      return side === 'ORDER' ? 'AZUL' : 'ROJO';
    }
    return seriesTeamForSide(series, side).tag;
  }
}
