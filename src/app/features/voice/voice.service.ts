import { Injectable, Injector, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { normalize, radii } from '../../core/body-facts';

interface Recognition {
  lang:string;
  onresult: (event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void;
  onend:()=>void;
  onerror:(event:{error:string})=>void;
  start():void;
  abort():void;
}
interface SpeechBrowser {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition}
const browser=window as Window & SpeechBrowser;
const RecognitionCtor=browser.SpeechRecognition??browser.webkitSpeechRecognition;
export type ViewAction='pause'|'play'|'zoom'|'out'|'reset';
const routes:[RegExp,string][]=[
  [/simulateur (du |de )?(hilal|croissant)/,'hilal/simulateur'],
  [/carte (mondiale )?(du )?hilal/,'hilal/carte'],
  [/hilal|croissant lunaire/,'hilal'],
  [/jumeau scientifique|ecosysteme/,'ecosysteme'],
  [/civilisations?/,'civilisations'],
  [/ressources planetaires/,'ressources'],
  [/missions? theoriques?|itineraires?/,'itineraires'],
  [/depots? scientifiques?/,'depots'],
  [/gouvernance|incidents?/,'gouvernance'],
  [/investigation|laboratoire de recherche|hypotheses?|calibrer/,'investigation'],
  [/simulateur cosmique/,'simulateur'],[/centre de calcul/,'calculs'],[/modelisation/,'modelisation'],[/registre des modeles/,'modeles'],
  [/physique extreme/,'extremes'],[/physique fondamentale/,'physique'],[/mondes planetaires/,'mondes'],[/evolution galactique/,'galaxies'],
  [/espace.temps/,'espace-temps'],[/mesures et modeles/,'confrontation'],[/immersion/,'immersion'],
  [/agents/,'agents'],[/provenance|tracabilite/,'provenance'],[/federation/,'federation'],
  [/coordination|coordonner/,'coordination'],[/simulations?/,'simulations'],[/candidats/,'decouverte'],
  [/centre de commande|centre de controle/,'commande'],[/tableau astronomique/,'astronomie'],[/revue de mission/,'intelligence'],
  [/ingenierie/,'ingenierie'],[/atelier orbital/,'operations'],[/sources et donnees/,'echange'],
  [/centre de recherche/,'recherche'],[/reseau|observatoires/,'reseau'],[/laboratoire|astrod(a|e)ta/,'donnees'],
  [/imagerie|astroimage/,'imagerie'],[/analyse des signaux/,'signaux'],[/projets/,'projets'],[/campagne|suivi des missions/,'pilotage'],
  [/graphe|connaissance/,'connaissances'],[/espace profond|ciel profond/,'espace-profond'],
  [/chronologie|histoire de l.univers/,'chronologie'],[/analyse scientifique|decouverte/,'decouverte'],
  [/conception|transfert/,'conception'],[/defense|geocroiseurs/,'defense'],
  [/carnet|mon observatoire/,'communaute'],[/participative|contribuer/,'participer'],
  [/planetarium|simulateur/,'planetarium'],[/jumeau/,'jumeau'],[/eclipse/,'eclipses'],[/lune/,'lune'],
  [/exoplanete/,'exoplanetes'],[/evenement/,'evenements'],[/mission/,'missions'],[/satellite/,'satellites'],
  [/photo/,'photo'],[/conditions/,'conditions'],[/meteo/,'meteo'],[/ciel/,'ciel'],[/accueil/,'']
];
@Injectable({providedIn:'root'})
export class VoiceService {
  private readonly router=inject(Router);
  private readonly injector=inject(Injector);
  private listener?:Recognition;
  readonly actions=new Subject<ViewAction>();
  readonly body=signal('');
  readonly text=signal('');
  readonly message=signal('');
  readonly listening=signal(false);
  readonly autoRead=signal(false);
  readonly supported=!!RecognitionCtor&&window.isSecureContext;
  readonly synthesis='speechSynthesis' in window&&'SpeechSynthesisUtterance' in window;
  speak(value:string){
    if(!this.synthesis)return;
    window.speechSynthesis.cancel();
    const phrase=new SpeechSynthesisUtterance(value);
    phrase.lang='fr-FR';
    phrase.onerror=()=>this.message.set('Lecture vocale interrompue ou indisponible.');
    window.speechSynthesis.speak(phrase);
  }
  start(){
    if(!RecognitionCtor||!this.supported||this.listening())return;
    try {
      const listener=this.listener=new RecognitionCtor();
      listener.lang='fr-FR';
      listener.onresult=e=>{
        if(this.listener!==listener)return;
        this.text.set(e.results[0][0].transcript);
        void this.submit(this.text());
      };
      listener.onerror=e=>{
        if(this.listener===listener)this.message.set(e.error==='not-allowed'?'Microphone refusé.':'Reconnaissance indisponible · '+e.error);
      };
      listener.onend=()=>{if(this.listener===listener)this.listening.set(false);};
      this.message.set('');this.listening.set(true);listener.start();
    }catch{this.listening.set(false);this.message.set('Impossible d’activer le microphone.');}
  }
  cancel(){
    const rec=this.listener;this.listener=undefined;this.listening.set(false);
    rec?.abort();
    if(this.synthesis)window.speechSynthesis.cancel();
  }
  async submit(question:string){
    const text=normalize(question);if(!text)return;
    this.message.set('');
    try{
      const body=Object.keys(radii).find(n=>text.includes(normalize(n)));
      const action:ViewAction|undefined=/pause|arrete/.test(text)?'pause':/lecture|reprends/.test(text)?'play':
        /dezoom|zoom arriere/.test(text)?'out':/zoom/.test(text)?'zoom':/recentre|reinitialise/.test(text)?'reset':undefined;
      if(action&&this.router.url.startsWith('/planetarium')){
        this.actions.next(action);this.message.set('Commande transmise au simulateur.');return;
      }
      if(!/explique|pourquoi|quand|comment|quelle|rapport|phase|score|qualite|observer|photographier/.test(text)){
        if(body&&body!=='Lune'){
          this.body.set(body);
          await this.router.navigate(['/planetarium'],{queryParams:{astre:body}});
          this.message.set('Sélection · '+body);return;
        }
        const match=routes.find(([re])=>re.test(text));
        if(match){await this.router.navigateByUrl('/'+match[1]);this.message.set('Vue ouverte.');return;}
      }
      const {AssistantService}=await import('../assistant/assistant.service');
      const ai=this.injector.get(AssistantService);
      if(ai.busy()){this.message.set('Une réponse est déjà en cours.');return;}
      const prompt=/cette planete/.test(text)&&this.body()?'Explique '+this.body():question;
      await ai.ask(prompt,false);
      const reply=ai.history()[0]?.answer;
      await this.router.navigateByUrl('/assistant');
      if(reply){
        this.message.set(reply.title);
        if(this.autoRead())this.speak([reply.title,...reply.lines].join('. '));
      }
    }catch{this.message.set('La commande n’a pas pu être exécutée.');}
  }
}
