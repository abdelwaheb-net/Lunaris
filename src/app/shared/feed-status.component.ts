import { Component, input, output } from '@angular/core';
import { Status } from '../core/remote';

@Component({
  selector:'app-feed-status',
  template:`
  <div role="status">
    @switch (status()) {
      @case ('loading') { <small>Chargement…</small> }
      @case ('empty') { <small>Aucun relevé dans la période.</small> }
      @case ('error') { <span class="error">Source indisponible. </span><button (click)="retry.emit()">Réessayer</button> }
      @case ('idle') { <small>Données non chargées.</small> }
    }
  </div>`
})
export class FeedStatusComponent {
  readonly status=input.required<Status>();
  readonly retry=output<void>();
}
