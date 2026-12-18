import { Component, computed, inject, input, output } from '@angular/core';
import { CosmicRelationshipService } from './cosmic-graph';

@Component({
  selector:'app-relationships',
  template:`
    @if(links().length){
      @if(draw()){
        <svg viewBox="-250 -153 500 306" role="img" aria-label="Voisinage direct de l’objet">
          @for(node of nodes();track node.neighbor.name){
            <line x1="0" y1="0" [attr.x2]="node.x" [attr.y2]="node.y" stroke="#7261ae" stroke-dasharray="4 3"/>
            <g [attr.transform]="'translate('+node.x+','+node.y+')'" (click)="choose.emit(node.neighbor.name)">
              <circle r="9" fill="#96e3ff"/><text y="25">{{ node.neighbor.name.slice(0,20) }}</text>
            </g>
          }
          <circle r="26" fill="#433683" stroke="#c3baff"/><text y="4">{{ name() }}</text>
        </svg>
      }
      @for(item of links();track item.edge){
        <div class="rule row between"><button (click)="choose.emit(item.neighbor.name)">
          {{ item.edge.from }} {{ item.edge.label }} {{ item.edge.to }} →</button>
          <a [href]="item.edge.source.url" target="_blank" rel="noopener">{{ item.edge.source.name }} ↗</a>
        </div>
      }
    } @else {<p>Aucune relation documentée dans cet extrait.</p>}
  `,
  styles:[`svg{width:100%;max-height:370px;background:radial-gradient(ellipse,#31265955,transparent 70%)}text{fill:#eeeaff;text-anchor:middle;font:12px system-ui;paint-order:stroke;stroke:#101229;stroke-width:3}g{cursor:pointer}g:hover circle{fill:#ffcb75}`]
})
export class RelationshipsComponent {
  readonly name=input.required<string>();
  readonly draw=input(true);
  readonly choose=output<string>();
  private readonly relationships=inject(CosmicRelationshipService);
  readonly links=computed(()=>this.relationships.neighbors(this.name()));
  readonly nodes=computed(()=>{
    const items=this.links().slice(0,9);
    return items.map((item,i)=>({...item,x:157*Math.cos(2*Math.PI*i/items.length),y:117*Math.sin(2*Math.PI*i/items.length)}));
  });
}
