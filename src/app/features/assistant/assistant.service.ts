import { Injectable, inject, signal } from '@angular/core';
import { ToolExecutionManager } from './agents';
import { config } from '../../core/config';
import { record } from '../../core/remote';
import { Answer, AssistantRequest, ConversationManager, ScientificContextEngine, ResponseFormatter } from './intelligence';

@Injectable({providedIn:'root'})
export class UniversalIntelligenceOrchestrator {
  private readonly context=inject(ScientificContextEngine);
  private readonly tools=inject(ToolExecutionManager);
  readonly conversation=inject(ConversationManager);
  readonly history=this.conversation.history;
  readonly formatter=inject(ResponseFormatter);
  readonly busy=signal(false);
  readonly available=!!config.assistant;
  private request?:AbortController;
  private readonly localError:Answer={title:'Calcul indisponible',lines:['Réessayez depuis une autre position ou un autre instant.']};
  async ask(input:string, remote:boolean) {
    const question=input.trim().slice(0,600);
    if (!question || this.busy()) return;
    this.busy.set(true);
    try {
      await this.respond(question,remote);
    } finally {this.busy.set(false);}
  }
  private async respond(question:string,remote:boolean) {
    const data=this.context.snapshot();
    const context=this.context.location.label();
    let answer:Answer|null;
    try { answer=await this.tools.execute(question); } catch { answer=this.localError; }
    if (!answer && remote && config.assistant) {
      const controller=this.request=new AbortController();
      const timer=window.setTimeout(()=>controller.abort(),25000);
      try {
        const request:AssistantRequest={question,context:data};
        const response=await fetch(config.assistant,{method:'POST',mode:'same-origin',signal:controller.signal,
          headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
        const body:unknown=await response.json();
        if(!response.ok || !record(body) || typeof body['answer']!=='string' || !body['answer'].trim()) throw new Error();
        const refs=Array.isArray(body['sources'])?body['sources']:[];
        const sources=refs.flatMap((item:unknown)=>record(item)&&typeof item['url']==='string'&&
          item['url'].startsWith('https://')&&typeof item['name']==='string'?[{name:item['name'],url:item['url']}]:[]);
        answer={title:'Réponse du modèle distant · à vérifier',lines:[body['answer'].slice(0,4000)],sources};
      } catch {answer={title:'Service distant indisponible',lines:['Les calculs locaux restent accessibles.']};}
      finally {clearTimeout(timer);}
    }
    const reply=answer ?? {title:'Question hors du domaine local',lines:['Je peux calculer les phases, les horaires solaires, les éclipses et les créneaux d’observation. Essayez un exemple.']};
    this.conversation.remember({question,context,answer:reply});
  }
  ngOnDestroy(){this.request?.abort();}
}
export { UniversalIntelligenceOrchestrator as AssistantService, UniversalIntelligenceOrchestrator as AstronomyAiOrchestrator };
