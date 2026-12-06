import { Component, effect, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import {
  type DragonType,
  type SeriesFormat,
  type SeriesPatch,
  type SeriesTeamKey,
  type Side,
  type StampObjectivePayload,
} from '@arenago/shared';
import { BroadcastState } from '../../core/broadcast-state';
import { SocketService } from '../../core/socket.service';

interface ControlForm {
  title: string;
  format: SeriesFormat;
  gameIndex: number;
  patch: string;
  locale: string;
  blueSide: SeriesTeamKey;
  homeName: string;
  homeTag: string;
  homeScore: number;
  awayName: string;
  awayTag: string;
  awayScore: number;
  showPlayerNames: boolean;
  nameOverrides: Array<{ side: Side; slot: number; name: string }>;
}

@Component({
  selector: 'app-control',
  imports: [RouterLink, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  templateUrl: './control.component.html',
  host: { class: 'control-page' },
})
export class ControlComponent {
  protected readonly state = inject(BroadcastState);
  private readonly socket = inject(SocketService);
  protected readonly form = signal<ControlForm | null>(null);
  protected readonly jumpTime = signal(400);
  protected readonly speed = signal(1);
  protected readonly eventType = signal<StampObjectivePayload['objective'] | 'FirstBlood' | 'Ace'>('FirstBlood');
  protected readonly eventSide = signal<Side>('ORDER');
  protected readonly stampObjective = signal<StampObjectivePayload['objective']>('dragon');
  protected readonly stampSide = signal<Side>('ORDER');
  protected readonly dragonType = signal<DragonType>('Fire');
  protected readonly overrideSide = signal<Side>('ORDER');
  protected readonly overrideSlot = signal(0);
  protected readonly overrideName = signal('');

  constructor() {
    effect(() => {
      const series = this.state.series();
      if (!series || this.form()) {
        return;
      }
      this.form.set({
        title: series.title,
        format: series.format,
        gameIndex: series.gameIndex,
        patch: series.patch,
        locale: series.locale,
        blueSide: series.blueSide,
        homeName: series.teams.home.name,
        homeTag: series.teams.home.tag,
        homeScore: series.teams.home.score,
        awayName: series.teams.away.name,
        awayTag: series.teams.away.tag,
        awayScore: series.teams.away.score,
        showPlayerNames: series.privacy.showPlayerNames,
        nameOverrides: series.privacy.nameOverrides.map((entry) => ({ ...entry })),
      });
    });
    effect(() => {
      const patch = this.state.series()?.patch ?? '';
      if (!patch) {
        return;
      }
      this.form.update((current) => (current && !current.patch ? { ...current, patch } : current));
    });
  }

  protected text(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected number(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }

  protected setFormat(value: SeriesFormat): void {
    this.patch('format', value);
  }

  protected setBlueSide(value: SeriesTeamKey): void {
    this.patch('blueSide', value);
  }

  protected setSide(target: { set: (value: Side) => void }, value: Side): void {
    target.set(value);
  }

  protected setEventType(value: StampObjectivePayload['objective'] | 'FirstBlood' | 'Ace'): void {
    this.eventType.set(value);
  }

  protected setStampObjective(value: StampObjectivePayload['objective']): void {
    this.stampObjective.set(value);
  }

  protected setDragonType(value: DragonType): void {
    this.dragonType.set(value);
  }

  protected patch<K extends keyof ControlForm>(key: K, value: ControlForm[K]): void {
    this.form.update((current) => (current ? { ...current, [key]: value } : current));
  }

  protected save(): void {
    const form = this.form();
    if (!form) {
      return;
    }
    const patch: SeriesPatch = {
      title: form.title,
      format: form.format,
      gameIndex: form.gameIndex,
      patch: form.patch,
      locale: form.locale,
      blueSide: form.blueSide,
      teams: {
        home: { name: form.homeName, tag: form.homeTag, score: form.homeScore },
        away: { name: form.awayName, tag: form.awayTag, score: form.awayScore },
      },
      privacy: {
        showPlayerNames: form.showPlayerNames,
        nameOverrides: form.nameOverrides,
      },
    };
    this.socket.updateSeries(patch);
  }

  protected async upload(team: 'home' | 'away', event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }
    await fetch(`/api/series/logo/${team}`, {
      method: 'POST',
      headers: {
        'content-type': file.type || 'application/octet-stream',
        'x-filename': file.name,
      },
      body: file,
    });
  }

  protected async syncPatch(): Promise<void> {
    const version = this.form()?.patch ?? '';
    await fetch('/api/ddragon/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(version ? { version } : {}),
    });
  }

  protected addOverride(): void {
    const name = this.overrideName().trim();
    if (!name) {
      return;
    }
    this.form.update((current) => {
      if (!current) {
        return current;
      }
      const next = current.nameOverrides.filter(
        (entry) => !(entry.side === this.overrideSide() && entry.slot === this.overrideSlot()),
      );
      next.push({ side: this.overrideSide(), slot: this.overrideSlot(), name });
      return { ...current, nameOverrides: next };
    });
    this.overrideName.set('');
  }

  protected removeOverride(side: Side, slot: number): void {
    this.form.update((current) =>
      current
        ? {
            ...current,
            nameOverrides: current.nameOverrides.filter((entry) => entry.side !== side || entry.slot !== slot),
          }
        : current,
    );
  }

  protected setSource(mode: 'mock' | 'live'): void {
    this.socket.setSource(mode);
  }

  protected mock(action: 'play' | 'pause'): void {
    this.socket.mock({ action });
  }

  protected setSpeed(value: number): void {
    this.speed.set(value);
    this.socket.mock({ action: 'speed', speed: value });
  }

  protected jumpDraft(): void {
    this.socket.mock({ action: 'jump', target: 'draft' });
  }

  protected jumpGame(): void {
    this.socket.mock({ action: 'jump', target: 'ingame', gameTime: this.jumpTime() });
  }

  protected emitTest(): void {
    const type = this.eventType();
    if (type === 'FirstBlood' || type === 'Ace') {
      this.socket.mock({
        action: 'emit-event',
        event: { type, side: this.eventSide() },
      });
      return;
    }
    this.socket.stamp({
      objective: type,
      side: this.eventSide(),
      dragonType: type === 'dragon' ? this.dragonType() : undefined,
    });
  }

  protected stamp(): void {
    this.socket.stamp({
      objective: this.stampObjective(),
      side: this.stampSide(),
      dragonType: this.stampObjective() === 'dragon' ? this.dragonType() : undefined,
    });
  }
}
