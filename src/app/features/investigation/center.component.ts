import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DocumentInfo } from '../../core/workspace';
import { normalize } from '../../core/body-facts';
import { CosmicEntityService, Entity } from '../graph/cosmic-graph';
import { ExoplanetsService } from '../exoplanets/exoplanets.service';
import { models, lookup, Recipe } from '../cosmic/registry';
import { prepare, recommend } from '../cosmic/advisor';
import { planetRecipe } from '../cosmic/planet-recipe';
import { Investigation } from './investigation';
import { gaps, lastStage, workflow } from './study';
import { discrepancies, planFor } from './director';
import { ExperimentComponent } from './experiment.component';
import { PlannerComponent } from './planner.component';
import { SourcesComponent } from './sources.component';
import { ReviewComponent } from './review.component';
import { EvolutionComponent } from './evolution.component';

@Component({
  imports:[RouterLink,ExperimentComponent,PlannerComponent,SourcesComponent,ReviewComponent,EvolutionComponent],
  templateUrl:'./center.component.html',styleUrl:'./research.css'
})
export class CenterComponent{
  readonly engine=inject(Investigation);readonly journal=this.engine.journal;readonly space=this.journal.space;
  private readonly graph=inject(CosmicEntityService);private readonly planets=inject(ExoplanetsService);
  private readonly params=inject(ActivatedRoute).snapshot.queryParamMap;
  readonly models=models;readonly tabs=['Direction','Expérience','Publications','Observations','Graphe','Revue et rapport','Historique'];
  readonly page=signal(0);readonly create=signal(false);readonly author=signal('');readonly question=signal('');
  readonly filter=signal('');readonly selected=signal<Entity|undefined>(undefined);readonly override=signal('');
  readonly seed=signal<Recipe|undefined>(undefined);readonly status=lastStage;
  readonly options=computed(()=>this.filter().trim()?this.graph.search(this.filter(),'').slice(0,7):[]);
  readonly study=this.engine.study;
  readonly suggestions=computed(()=>recommend(this.question()+' '+(this.selected()?.type??'')));
  readonly model=computed(()=>lookup(this.override())??lookup(this.seed()?.model??'')??this.suggestions()[0]);
  readonly prepared=computed(()=>{
    const m=this.model(),seed=this.seed();
    if(!m)return null;
    if(seed&&seed.model===m.id)return {spec:seed,warnings:[]};
    const p=prepare(m,this.question()),planet=this.planets.all().find(v=>v.name===this.selected()?.name);
    if(planet&&m.id==='world'&&!this.question().includes('='))p.spec=planetRecipe(planet,!!this.planets.feed.data()?.length);
    return p;
  });
  readonly steps=computed(()=>{const s=this.study();return s?workflow(s):[];});
  readonly done=computed(()=>this.steps().filter(w=>w.detail).length);
  readonly gaps=computed(()=>{const s=this.study();return s?gaps(s):[];});
  readonly issues=computed(()=>{const s=this.study();return s?discrepancies(s):[];});
  readonly parts=computed(()=>{const s=this.study();return s?planFor(s):[];});
  readonly next=computed(()=>{
    const s=this.study();if(!s)return 0;
    if(!s.articles.length&&!s.approved)return 2;
    return s.result?5:1;
  });
  constructor(){
    const object=this.graph.index().get(this.params.get('objet')??'');
    const run=this.engine.lab.completed().find(r=>r.id===this.params.get('run'));
    if(object)this.choose(object);
    if(run){this.seed.set(run.spec);this.question.set('Quels paramètres influencent '+run.spec.name+' ?');}
    this.create.set(!!run||!!object||this.params.has('nouvelle'));
    const id=this.params.get('version');
    if(id)void this.space.ready.then(()=>{
      const doc=this.journal.records().find(d=>d.id===id);if(doc&&!this.engine.busy())void this.open(doc);
    });
  }
  choose(e:Entity){
    this.selected.set(e);this.filter.set('');this.seed.set(undefined);
    const type=normalize(e.type);
    this.override.set(type.includes('galax')?'halo':type.includes('planete')?'world':type.includes('etoile')?'star':'');
    this.question.set('Comment étudier '+e.name+' avec les observations et les modèles disponibles ?');
  }
  async start(){
    const plan=this.prepared();
    if(!plan||plan.warnings.length)return;
    if(await this.engine.start(this.question(),this.author(),plan.spec,this.selected())){
      this.page.set(0);this.create.set(false);this.seed.set(undefined);this.selected.set(undefined);this.question.set('');this.override.set('');
    }
  }
  async reload(file:File|null|undefined){
    if(await this.engine.importFile(file,this.author())){this.page.set(0);this.create.set(false);}
  }
  async open(doc:DocumentInfo){
    await this.journal.open(doc);
    this.page.set(0);this.create.set(false);
  }
  stamp(t:number){return new Date(t).toLocaleString('fr-FR');}
}
