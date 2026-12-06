import { Injectable, signal } from '@angular/core';

interface ChampionRow {
  key: string;
  name: string;
}

@Injectable({ providedIn: 'root' })
export class ChampionCatalog {
  private readonly rows = signal<Map<string, ChampionRow>>(new Map());
  private loaded = '';

  ensure(patch: string, locale: string): void {
    const token = `${patch}:${locale || 'es_MX'}`;
    if (!patch || this.loaded === token) {
      return;
    }
    this.loaded = token;
    const localeName = locale || 'es_MX';
    void fetch(`/assets/ddragon/${patch}/data/${localeName}/champion.json`)
      .then((response) => (response.ok ? response.json() : null))
      .then((file: { data?: Record<string, { key?: string; name?: string }> } | null) => {
        const map = new Map<string, ChampionRow>();
        for (const [id, champion] of Object.entries(file?.data ?? {})) {
          const row = { key: id, name: champion.name || id };
          map.set(id.toLowerCase(), row);
          map.set(row.name.toLowerCase(), row);
          if (champion.key) {
            map.set(champion.key, row);
          }
        }
        this.rows.set(map);
      })
      .catch(() => {
        this.loaded = '';
      });
  }

  resolve(raw: string | number | null | undefined): ChampionRow | null {
    if (raw == null || raw === '') {
      return null;
    }
    const map = this.rows();
    return map.get(String(raw).toLowerCase()) ?? map.get(String(raw)) ?? null;
  }
}
