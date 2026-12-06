import { Component, inject, input } from '@angular/core';
import type { PlayerLiveState, Side } from '@arenago/shared';
import { championIcon, itemIcon, spellIcon } from '../../../core/assets';
import { ChampionCatalog } from '../../../core/champion-catalog';

@Component({
  selector: 'app-player-rail',
  templateUrl: './player-rail.component.html',
  styleUrl: './player-rail.component.css',
})
export class PlayerRailComponent {
  private readonly catalog = inject(ChampionCatalog);
  readonly side = input.required<Side>();
  readonly players = input.required<PlayerLiveState[]>();
  readonly patch = input('');
  readonly flashSlot = input<string | null>(null);

  protected champion(player: PlayerLiveState): string | null {
    const key = this.catalog.resolve(player.championName)?.key ?? player.championName;
    return championIcon(this.patch(), key);
  }

  protected spell(id: number | null): string | null {
    return spellIcon(this.patch(), id);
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
}
