import { Component, computed, input } from '@angular/core';
import { seriesTeamForSide, type LiveGameState, type ObjectiveTimer, type SeriesConfig, type Side } from '@arenago/shared';
import { teamLogo } from '../../../core/assets';
import { formatGameTime, formatGold } from '../../../core/time';

interface ObjectiveView {
  id: string;
  label: string;
  time: string;
}

@Component({
  selector: 'app-scorebug',
  templateUrl: './scorebug.component.html',
  styleUrl: './scorebug.component.css',
})
export class ScorebugComponent {
  readonly live = input.required<LiveGameState>();
  readonly series = input.required<SeriesConfig>();
  readonly clock = input(0);

  protected readonly gold = formatGold;
  protected readonly sides: Side[] = ['ORDER', 'CHAOS'];

  protected team(side: Side) {
    return seriesTeamForSide(this.series(), side);
  }

  protected logo(side: Side): string | null {
    return teamLogo(this.team(side).logoFile);
  }

  protected readonly objectives = computed<ObjectiveView[]>(() => {
    const live = this.live();
    const drift = Math.max(0, this.clock() - live.gameTime);
    const rows: Array<[string, string, ObjectiveTimer]> = [
      ['dragon', 'Dragón', live.objectives.dragon],
      ['elder', 'Elder', live.objectives.elder],
      ['grubs', 'Grubs', live.objectives.voidGrubs],
      ['herald', 'Heraldo', live.objectives.herald],
      ['baron', 'Barón', live.objectives.baron],
    ];
    return rows.map(([id, label, timer]) => ({
      id,
      label,
      time: objectiveTime(timer, drift),
    }));
  });

  protected gameClock(): string {
    return formatGameTime(this.clock());
  }
}

function objectiveTime(timer: ObjectiveTimer, drift: number): string {
  if (timer.status === 'alive') {
    return 'UP';
  }
  if (timer.status === 'taken' || timer.status === 'despawned' || timer.remaining == null) {
    return timer.status === 'despawned' ? '—' : '';
  }
  return formatGameTime(Math.max(0, timer.remaining - drift));
}
