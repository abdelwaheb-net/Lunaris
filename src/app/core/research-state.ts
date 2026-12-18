import { Injectable, signal } from '@angular/core';
import { save, stored } from './remote';

export interface AnalysisSummary {
  source:string;
  method:string;
  uncertainty:string;
  findings:string[];
  created:number;
}

@Injectable({providedIn:'root'})
export class ResearchState {
  readonly lastAnalysis=signal<AnalysisSummary|null>(null);
  readonly assistant=signal<{title:string;time:number}|null>(null);
  readonly favorites=signal(this.loadNames());
  readonly temporary=signal(false);
  private loadNames():string[] {
    const values=stored('objects');
    return Array.isArray(values)?values.filter((s):s is string=>typeof s==='string').slice(0,100):[];
  }
  toggle(name:string){
    const list=this.favorites();
    const next=list.includes(name)?list.filter(n=>n!==name):[name,...list].slice(0,100);
    this.favorites.set(next);
    this.temporary.set(!save('objects',next));
  }
}

export function exportJson(name:string, value:unknown){
  const link=document.createElement('a');
  link.download=name+'.json';
  link.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1500);
}
