import { scientificSources } from './sources';
import { Injectable, computed, inject } from '@angular/core';
import { CosmicEntityService } from '../graph/cosmic-graph';
import { Orchestrator } from '../agents/orchestrator';
import { Journal } from '../investigation/journal';
import { discrepancies } from '../investigation/director';
import { lastStage } from '../investigation/study';
import { models } from '../cosmic/registry';
import { category, kinds, Records } from './records';
import { sites } from './scenarios';

export interface Node {
  id:string;name:string;type:string;status:string;source:string;url:string;at:number|null;
  limits:string;route:string;detail:string;
}
interface Edge {a:string;b:string;relation:string;source:string;status:string;at:number|null}
export interface Snapshot {at:number;nodes:Node[];edges:Edge[]}
@Injectable({providedIn:'root'})
export class Ecosystem{
  private readonly catalogue=inject(CosmicEntityService);
  private readonly network=inject(Orchestrator);
  readonly journal=inject(Journal);readonly records=inject(Records);
  readonly issues=computed(()=>{const s=this.journal.study();return s?discrepancies(s):[];});
  readonly graph=computed<Snapshot>(()=>{
    const raw=this.catalogue.graph.snapshot(),nodes=new Map<string,Node>(),edges:Edge[]=[];
    const put=(id:string,name:string,type:string,status:string,source:string,detail:string,limits:string,route:string,at:number|null=null,url='')=>{
      if(!nodes.has(id))nodes.set(id,{id,name,type,status,source,detail,limits,route,at,url});
      return id;
    };
    const connect=(a:string,b:string,relation:string,source:string,status:string,at:number|null=null)=>{
      if(nodes.has(a)&&nodes.has(b))edges.push({a,b,relation,source,status,at});
    };
    const root=put('home','Lunaris','Plateforme','Inventaire','Session locale','Services et travaux consultables','Couverture partielle','/');
    const providers=put('providers','Sources scientifiques','Index','Documentation','Registre local','Portails et services référencés','Disponibilité à vérifier','/reglages');
    connect(root,providers,'documente','Registre','Consultation');
    for(const p of scientificSources){
      const id=put('provider/'+p.name,p.name,'Fournisseur','Documentation',p.name,p.method+' · '+p.freshness,p.terms,p.route,null,p.url);
      connect(providers,id,'référence',p.name,'Lien documentaire');
    }
    for(const e of raw.entities){
      const group=put('group/'+e.type,e.type,'Famille','Index local',this.catalogue.graph.label,'Regroupement du catalogue','Échantillon chargé','/connaissances');
      const id=put('obj/'+e.name,e.name,e.type,'Notice à vérifier',e.source.name,e.detail,'Époque et précision à vérifier à la source',e.route??'/connaissances',null,e.source.url);
      connect(group,id,'répertorie',e.source.name,'Catalogue');
    }
    for(const k of nodes.keys())if(k.startsWith('group/'))connect(root,k,'indexe','Graphe local','Regroupement');
    for(const e of raw.edges)connect('obj/'+e.from,'obj/'+e.to,e.label,e.source.name,e.proposed?'Proposé':'Référencé');
    for(const agent of this.network.agents){
      const agentId=put('agent/'+agent.name,agent.name,'Agent','Outil local','Registre des capacités',agent.skill,this.network.restrictions,'/agents');
      connect(root,agentId,'mobilise','Registre','Disponible dans le code');
    }
    for(const m of models){
      const domain=put('domain/'+m.domain,m.domain,'Discipline','Index','Registre','Méthodes de la discipline','Fiches locales','/modeles');
      if(!edges.some(e=>e.a===root&&e.b===domain))connect(root,domain,'couvre','Registre','Index');
      const id=put('model/'+m.id,m.name,'Modèle',m.fidelity,m.author+' · '+m.version,m.formula,m.limits,'/simulateur',null,m.references[0]);
      connect(domain,id,'inclut',m.version,m.fidelity);
      connect('agent/'+m.agent,id,'explique',m.version,'Assistance');
      for(const url of m.references){
        const ref=put('ref/'+url,url,'Référence','Lien documentaire',m.name,'Référence du registre','Contenu externe à vérifier','/modeles',null,url);
        connect(id,ref,'documenté par',url,'Référencé');
      }
    }
    for(const site of sites){
      const id=put('site/'+site.site,site.site,'Géologie',site.kind,'NASA · '+site.year,site.finding,'Aucune réserve confirmée','/ressources',null,site.url);
      connect('obj/'+site.body,id,'localise',site.url,site.kind);
    }
    const project=this.records.space.active();
    if(project){
      const key=put('project/'+project.id,project.name,'Projet','Personnel','IndexedDB',project.objective,'Projet actif uniquement','/projets',project.created);
      connect(root,key,'projet actif','Choix local','Privé',project.created);
      for(const d of this.records.space.documents()){
        const k=category(d);if(k==='snapshot')continue;
        const route=k?({world:'/civilisations',resource:'/ressources',mission:'/itineraires',release:'/depots',incident:'/gouvernance',analysis:'/agents'})[k]:d.method.startsWith('investigation-1 · ')?'/investigation':'/projets';
        const id=put('doc/'+d.id,d.title,k?kinds[k]:d.kind,(d.status??'Archive')+' · v'+d.version,d.method,d.summary,d.limits||'Métadonnées locales',route,d.created);
        connect(key,id,'contient',d.method,'Privé',d.created);
        if(k==='world')connect(id,'model/world','réutilise','Société fictive','Pédagogique',d.created);
      }
      for(const d of this.records.space.documents()){
        if(category(d)==='snapshot')continue;
        const id='doc/'+d.id;
        if(d.parent)connect(id,'doc/'+d.parent,'révise',d.method,'Historique',d.created);
        for(const link of d.links??[])connect(id,'doc/'+link.target,link.relation,d.method,'Version liée',d.created);
        for(const ref of d.citations){
          if(!ref.url.startsWith('https://'))continue;
          const key=put('ref/'+ref.url,ref.name,'Référence','À vérifier',d.method,ref.url,'Date de publication à vérifier', '/projets',null,ref.url);
          connect(id,key,'cite',d.method,'Référence déclarée',d.created);
        }
      }
      const study=this.journal.study();
      if(study){
        const id='doc/'+this.journal.head();
        connect(id,'model/'+study.model.id,'applique',study.id,study.model.fidelity,study.at);
        if(study.object)connect(id,'obj/'+study.object.name,'concerne',study.object.source.name,'Proposé',study.at);
        for(const a of study.articles){
          const ref=put('article/'+a.url,a.title,'Publication','À relire',a.origin,a.summary||a.result,'Notice datée · '+(a.date||'année inconnue'),'/investigation',null,a.url);
          connect(id,ref,'cite',a.origin,'Retenu localement');
        }
        for(const h of study.theories){
          const node=put('h/'+h.id,h.claim,'Hypothèse',lastStage(study,h.id),h.id,h.prediction,h.limits,'/investigation',study.at);
          connect(id,node,'propose',h.id,lastStage(study,h.id),study.at);
          if(h.theory){
            const theory=put('theory/'+h.theory,h.theory,'Cadre théorique','Déclaré dans le dossier',study.id,h.domain,h.assumptions,'/investigation',study.at);
            connect(node,theory,'se rattache à',study.id,'À examiner',study.at);
          }
        }
        if(study.result){
          const result=study.result;
          const run=put('run/'+result.id,'Expérience · '+study.model.name,'Expérience',lastStage(study,'résultat'),result.trace,
            result.findings.scenarios.length+' scénarios · '+result.findings.anomalies.length+' écarts',study.model.limits,'/investigation',result.at);
          connect(id,run,'produit',study.id,'Expérience locale',result.at);
          connect(run,'model/'+study.model.id,'emploie',study.model.version,study.model.fidelity,result.at);
          const data=result.request.data;
          if(data){
            const sample=put('sample/'+data.digest,data.file,'Données',data.checkedBy?'Examen déclaré':'À contrôler',data.source,
              data.version+' · '+data.xUnit+' / '+data.yUnit,'Origine et calibration à contrôler','/investigation',data.at);
            connect(run,sample,'compare à',data.digest,'Série importée',result.at);
          }
        }
        for(const a of study.agents)connect('agent/'+a.name,id,'analyse',a.tools,'Avis automatique',a.at);
      }
    }
    return {at:Date.now(),nodes:[...nodes.values()],edges};
  });
}
export function changes(before:Snapshot,after:Snapshot){
  function diff(a:string[],b:string[]){
    const x=new Set(a),y=new Set(b);
    return {added:[...y].filter(k=>!x.has(k)).length,removed:[...x].filter(k=>!y.has(k)).length};
  }
  const prior=new Map(before.nodes.map(n=>[n.id,JSON.stringify(n)]));
  return {nodes:diff(before.nodes.map(n=>n.id),after.nodes.map(n=>n.id)),
    changed:after.nodes.filter(n=>prior.has(n.id)&&JSON.stringify(n)!==prior.get(n.id)).map(n=>n.name),
    edges:diff(before.edges.map(e=>JSON.stringify(e)),after.edges.map(e=>JSON.stringify(e)))};
}
