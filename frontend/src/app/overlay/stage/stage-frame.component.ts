import { Component, HostListener, computed, input, signal } from '@angular/core';

const STAGE_W = 1920;
const STAGE_H = 1080;

@Component({
  selector: 'app-stage',
  templateUrl: './stage-frame.component.html',
  styleUrl: './stage-frame.component.css',
})
export class StageFrameComponent {
  readonly solid = input(false);
  private readonly viewport = signal(readViewport());
  protected readonly frame = computed(() => {
    const { w, h } = this.viewport();
    const scale = Math.min(w / STAGE_W, h / STAGE_H);
    return {
      width: STAGE_W * scale,
      height: STAGE_H * scale,
      transform: `scale(${scale})`,
    };
  });

  constructor() {
    this.viewport.set(readViewport());
  }

  @HostListener('window:resize')
  protected onResize(): void {
    this.viewport.set(readViewport());
  }
}

function readViewport(): { w: number; h: number } {
  return { w: window.innerWidth, h: window.innerHeight };
}
