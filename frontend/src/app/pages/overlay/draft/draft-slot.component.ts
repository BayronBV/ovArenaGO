import { animate, style, transition, trigger } from '@angular/animations';
import { Component, computed, input } from '@angular/core';
import type { Side, SlotStatus } from '@arenago/shared';
import { championIcon, spellIcon } from '../../../core/assets';

@Component({
  selector: 'app-draft-slot',
  templateUrl: './draft-slot.component.html',
  styleUrl: './draft-slot.component.css',
  animations: [
    trigger('lock', [
      transition('* => locked', [
        style({ transform: 'scale(1.06)', filter: 'brightness(2.2)' }),
        animate('280ms cubic-bezier(.2, .7, .2, 1)', style({ transform: 'scale(1)', filter: 'brightness(1)' })),
      ]),
      transition('idle => hovering', [
        style({ opacity: 0.35, transform: 'scale(0.96)' }),
        animate('180ms ease-out', style({ opacity: 1, transform: 'scale(1)' })),
      ]),
    ]),
  ],
})
export class DraftSlotComponent {
  readonly status = input<SlotStatus>('idle');
  readonly championKey = input<string | null>(null);
  readonly name = input('');
  readonly championName = input('');
  readonly side = input<Side>('ORDER');
  readonly kind = input<'pick' | 'ban'>('pick');
  readonly patch = input('');
  readonly spell1 = input<number | null>(null);
  readonly spell2 = input<number | null>(null);

  protected readonly icon = computed(() => championIcon(this.patch(), this.championKey()));
  protected readonly spells = computed(() =>
    [spellIcon(this.patch(), this.spell1()), spellIcon(this.patch(), this.spell2())].filter(
      (src): src is string => src != null,
    ),
  );
}
