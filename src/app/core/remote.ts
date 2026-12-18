import { DestroyRef, inject, signal } from '@angular/core';
import { Channel, SyncLedger } from './registry';

export type Status = 'idle' | 'loading' | 'ready' | 'empty' | 'error';
export async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal, credentials: 'omit' });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}
export function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function numeric(value: unknown): number | null {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return null;
  return Number.isFinite(+value) ? +value : null;
}

// One independent resource per feed. Never display an old city's results on failure.
export class Remote<T> {
  readonly status = signal<Status>('idle');
  readonly data = signal<T | null>(null);
  readonly fetched = signal(0);
  private request?: AbortController;

  private readonly ledger:SyncLedger|undefined;
  constructor(private readonly channel?:Channel) {
    if(channel)this.ledger=inject(SyncLedger);
    inject(DestroyRef).onDestroy(() => this.request?.abort());
  }

  clear() {
    this.request?.abort();
    this.request = undefined;
    this.fetched.set(0);
    this.status.set('idle');
    if(this.channel)this.ledger?.write(this.channel,'idle');
    this.data.set(null);
  }

  async load(load: (signal: AbortSignal) => Promise<T>, timeout = 16000) {
    this.clear();
    const controller = this.request = new AbortController();
    this.status.set('loading');
    const start=Date.now();
    if(this.channel)this.ledger?.write(this.channel,'loading',start);
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const result = await load(controller.signal);
      if (controller !== this.request) return;
      controller.signal.throwIfAborted();
      this.data.set(result);
      this.fetched.set(Date.now());
      this.status.set(Array.isArray(result) && result.length === 0 ? 'empty' : 'ready');
    } catch {
      if (controller === this.request) this.status.set('error');
    } finally {
      window.clearTimeout(timer);
      if(controller===this.request&&this.channel)this.ledger?.write(this.channel,this.status(),start);
    }
  }
}

export function stored(key: string): unknown {
  try { return JSON.parse(localStorage.getItem('lunaris.2.' + key) ?? 'null'); }
  catch { return null; }
}
export function save(key: string, value: unknown) {
  try { localStorage.setItem('lunaris.2.' + key, JSON.stringify(value)); return true; }
  catch { return false; }
}
