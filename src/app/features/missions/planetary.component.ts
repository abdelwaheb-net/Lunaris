import { Component, computed, inject, signal } from '@angular/core';
import { radii } from '../../core/body-facts';
import { Provenance } from '../../core/provenance';
import { getJson, record, Remote } from '../../core/remote';
import { destinations } from '../designer/transfer';
import { MissionControlService } from './missions.service';

interface RecordImage {title:string;id:string;date:string}
interface Plot {label:string;surface:boolean;source:string;rows:number[][];points:string[]}
@Component({
  selector:'app-planetary',
  template:`
  <section class="panel stack">
    <div class="row between">
      <h2>Archives · {{ mission().name }}</h2>
      <button [disabled]="feed.status()==='loading'" (click)="search()">Chercher les images NASA</button>
    </div>
    <div class="row">
      <a href="https://pds.nasa.gov/" target="_blank" rel="noopener">NASA PDS ↗</a>
      <a href="https://archives.esac.esa.int/psa/" target="_blank" rel="noopener">ESA PSA ↗</a>
      <a href="https://trek.nasa.gov/" target="_blank" rel="noopener">Atlas NASA Treks ↗</a>
      <a href="https://ssd.jpl.nasa.gov/horizons/" target="_blank" rel="noopener">Trajectoires JPL Horizons ↗</a>
    </div>
    @if(subject()===mission().name){
      <small>NASA Image and Video Library · {{ feed.status() }} · 12 premiers médias indexés, illustrations possibles.</small>
      @for(r of feed.data();track $index){<a [href]="'https://images.nasa.gov/details/'+r.id" rel="noopener" target="_blank">{{ r.date }} · {{ r.title }} ↗</a>}
    }
    <div class="split">
      <section class="stack">
        <h3>Environnements planétaires</h3>
        @for(p of planets;track p.name){<div class="rule"><b>{{ p.name }} · {{ radius[p.name] }} km</b>
          <p>{{ p.r.toFixed(3) }} ua · {{ (1/(p.r*p.r)).toPrecision(3) }} × flux à 1 ua</p>
          <meter min="0" max="7" [value]="1/(p.r*p.r)"></meter></div>}
        <small>Rayon moyen et flux solaire relatif au demi-grand axe J2000, loi en 1/r². Atmosphère et variations orbitales exclues.
          <a href="https://ssd.jpl.nasa.gov/planets/approx_pos.html" rel="noopener" target="_blank">JPL ↗</a></small>
      </section>
      <section class="stack">
        <h3>Cartographie et trajectoires</h3>
        <p>Charger des coordonnées préparées depuis une archive. Les points sont associés à la mission sélectionnée au moment de l’import.</p>
        <small>CSV de surface · longitude,latitude en degrés (est positif, −180 à 180). Trajectoire · jd,x,y,z en jours juliens croissants et km. Indiquez la cible, la source, le repère et l’échelle de temps.</small>
        <label>Provenance et repère<input #origin maxlength="300"></label>
        <label>CSV · 1 Mo maximum<input type="file" accept=".csv" #file (change)="read(file.files?.item(0),origin.value);file.value=''"></label>
        <p role="status">{{ issue() }}</p>
        @if(plot();as p){
          <h3>{{ p.label }}</h3>
          <svg viewBox="0 0 360 180" aria-label="Projection des coordonnées importées">
            <path stroke="#9dbdec55" d="M0 90H360M180 0V180M90 0V180M270 0V180M0 45H360M0 135H360"/>
            @if(p.surface){
              @for(r of p.rows;track $index){<circle [attr.cx]="180+r[0]" [attr.cy]="90-r[1]" r="1.6" fill="#84e9ff"><title>{{ r[0] }}° · {{ r[1] }}°</title></circle>}
            }@else{<polyline [attr.points]="p.points.join(' ')" fill="none" stroke="#89e8ff" stroke-width="1.3"/>}
          </svg>
          <p>{{ p.rows.length }} points · {{ p.surface?'Projection équirectangulaire':'Projection XY centrée sur l’origine, Z non affiché' }}</p>
          <small>Source déclarée · {{ p.source }} · association à vérifier.</small>
        }
      </section>
    </div>
  </section>`,
  styles:['svg{width:100%;background:#060e21;border-radius:14px}meter{width:100%}section{align-content:start}']
})
export class PlanetaryComponent{
  private readonly audit=inject(Provenance);
  readonly mission=inject(MissionControlService).selected;
  readonly planets=destinations;readonly radius=radii;
  readonly subject=signal('');readonly feed=new Remote<RecordImage[]>();
  readonly issue=signal('');
  private readonly data=signal<Plot|null>(null);
  readonly plot=computed(()=>this.data()?.label===this.mission().name?this.data():null);
  search(){
    const name=this.mission().name;this.subject.set(name);
    void this.feed.load(async signal=>{
      const v=await getJson('https://images-api.nasa.gov/search?media_type=image&q='+encodeURIComponent(name),signal);
      if(!record(v)||!record(v['collection'])||!Array.isArray(v['collection']['items']))throw new Error();
      return v['collection']['items'].slice(0,12).flatMap((item:unknown):RecordImage[]=>{
        const row=record(item)&&Array.isArray(item['data'])?item['data'][0]:null;
        if(!record(row)||typeof row['nasa_id']!=='string'||typeof row['title']!=='string')return [];
        return [{id:encodeURIComponent(row['nasa_id']),title:row['title'],date:String(row['date_created']??'').slice(0,10)}];
      });
    });
  }
  async read(file:File|null|undefined,source:string){
    if(!file)return;
    const label=this.mission().name;
    this.data.set(null);this.issue.set('');
    try{
      if(file.size>1000000||!source.trim())throw new Error();
      const raw=await file.text(),lines=raw.trim().split(/\r?\n/),header=lines.shift()?.trim().toLowerCase();
      const surface=header==='longitude,latitude';
      if(!surface&&header!=='jd,x,y,z'||lines.length<2||lines.length>5000)throw new Error();
      let last=-Infinity,extent=0;
      const rows=lines.map(line=>{
        const fields=line.split(','),r=fields.map(Number);
        if(fields.some(x=>!x.trim())||!r.every(Number.isFinite)||r.length!==(surface?2:4))throw new Error();
        if(surface?(Math.abs(r[0])>180||Math.abs(r[1])>90):r[0]<=last)throw new Error();
        last=r[0];if(!surface)extent=Math.max(extent,Math.abs(r[1]),Math.abs(r[2]));
        return r;
      });
      if(!surface&&!extent)throw new Error();
      const points=surface?[]:rows.map(r=>[180+r[1]/extent*85,90-r[2]/extent*85].join(','));
      this.data.set({label,surface,rows,points,source});
      this.audit.capture({domain:'Missions',title:label,revision:'csv-1',method:surface?'Équirectangulaire':'Projection XY',
        sources:[source],inputs:raw,parameters:{header,extent},steps:['Validation des coordonnées','Projection'],result:surface?rows:points,
        limits:'Provenance et repère déclarés par l’utilisateur, sans authentification.'});
    }catch{this.issue.set('Renseignez une source et vérifiez les colonnes, bornes et dates. De 2 à 5 000 lignes.');}
  }
}
