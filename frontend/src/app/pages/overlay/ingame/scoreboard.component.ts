import { Component, inject, input } from '@angular/core';
import { seriesTeamForSide, type LiveGameState, type PlayerLiveState, type SeriesConfig, type Side } from '@arenago/shared';
import { championIcon, itemIcon, teamLogo } from '../../../core/assets';
import { ChampionCatalog } from '../../../core/champion-catalog';

@Component({
  selector: 'app-scoreboard',
  templateUrl: './scoreboard.component.html',
  styleUrl: './scoreboard.component.css',
})
export class ScoreboardComponent {
  private readonly catalog = inject(ChampionCatalog);
  readonly live = input.required<LiveGameState>();
  readonly series = input.required<SeriesConfig>();
  readonly patch = input('');
  readonly flashSlot = input<string | null>(null);
  protected readonly sides: Side[] = ['ORDER', 'CHAOS'];

  protected players(side: Side): PlayerLiveState[] {
    return this.live().teams[side].players;
  }

  protected champion(player: PlayerLiveState): string | null {
    const key = this.catalog.resolve(player.championName)?.key ?? player.championName;
    return championIcon(this.patch(), key);
  }

  protected items(player: PlayerLiveState): Array<string | null> {
    const slots: Array<string | null> = Array.from({ length: 6 }, () => null);
    for (const item of player.items) {
      if (item.slot >= 0 && item.slot < 6) {
        slots[item.slot] = itemIcon(this.patch(), item.itemId);
      }
    }
    return slots;
  }

  protected flashing(player: PlayerLiveState): boolean {
    return this.flashSlot() === `${player.side}:${player.slot}`;
  }

  protected logo(side: Side): string | null {
    return teamLogo(seriesTeamForSide(this.series(), side).logoFile);
  }

  protected tag(side: Side): string {
    return seriesTeamForSide(this.series(), side).tag;
  }
}
