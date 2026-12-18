import { Injectable, computed, signal } from '@angular/core';
import { Citation, sources } from '../../core/science-data';

interface Era {
  title:string;when:string;basis:'Modèle'|'Observation et modèle'|'Reconstitution'|'Projection';
  text:string;limit:string;source:Citation;route?:string;
}
const universe=sources.history;
const sun={name:'NASA · Le Soleil',url:'https://science.nasa.gov/sun/facts/'};
const earth={name:'NASA · La Terre',url:'https://science.nasa.gov/earth/facts/'};
const eras:Era[]=[
  {title:'Inflation et Big Bang chaud',when:'Il y a environ 13,8 milliards d’années',basis:'Modèle',source:universe,
    text:'Le modèle cosmologique décrit une expansion initiale extrêmement rapide suivie d’un état chaud et dense. L’expansion refroidit la matière et le rayonnement.',
    limit:'Le moteur de l’inflation et les conditions antérieures restent inconnus.'},
  {title:'Premiers noyaux',when:'Quelques minutes après le Big Bang',basis:'Observation et modèle',source:universe,
    text:'Protons et neutrons forment des noyaux légers. Les abondances des éléments légers permettent de confronter les calculs à des observations.',
    limit:'Les atomes neutres ne sont pas encore stables dans ce plasma.'},
  {title:'Lumière fossile',when:'Vers 380 000 ans',basis:'Observation et modèle',source:universe,
    text:'Les électrons sont captés par les noyaux. La lumière se propage beaucoup plus librement. Son empreinte se mesure aujourd’hui dans les micro-ondes.',
    limit:'Le rayonnement est mesuré, son âge est déduit du modèle cosmologique.'},
  {title:'Premières étoiles',when:'Après environ 200 millions d’années',basis:'Modèle',source:universe,
    text:'Dans les régions les plus denses, la gravité concentre le gaz. Des cœurs assez chauds déclenchent la fusion nucléaire.',
    limit:'La date exacte de l’allumage des premières étoiles reste incertaine.'},
  {title:'Galaxies et réionisation',when:'Durant le premier milliard d’années',basis:'Observation et modèle',source:universe,route:'/espace-profond',
    text:'Les premières galaxies assemblent gaz et étoiles. Leur rayonnement transforme progressivement l’hydrogène neutre du milieu intergalactique.',
    limit:'Cette transition s’étend sur une longue période et varie selon les régions.'},
  {title:'Naissance du système solaire',when:'Il y a environ 4,6 milliards d’années',basis:'Reconstitution',source:sun,route:'/planetarium',
    text:'Une nébuleuse se contracte. Un disque en rotation entoure le jeune Soleil. Les matériaux du disque se rassemblent pour former des planètes.',
    limit:'Les trajectoires précoces des planètes ne sont pas reconstituées dans le planétarium.'},
  {title:'Formation de la Terre',when:'Il y a environ 4,5 milliards d’années',basis:'Reconstitution',source:earth,route:'/observatoire',
    text:'L’accrétion de matière rocheuse construit la Terre. Les matériaux se différencient et une structure interne en couches se met en place.',
    limit:'Cet âge résume une phase de formation étendue.'},
  {title:'La jeune Terre et la Lune',when:'Au début de l’histoire terrestre',basis:'Modèle',source:earth,route:'/lune',
    text:'Un impact géant aurait projeté en orbite les débris qui ont donné naissance à la Lune.',
    limit:'La géométrie de la collision et les détails de la formation lunaire sont encore étudiés.'},
  {title:'Avenir du Soleil',when:'Dans plusieurs milliards d’années',basis:'Projection',source:sun,route:'/systeme',
    text:'À mesure que le combustible du cœur s’épuise, le Soleil évoluera vers une géante rouge. Il laissera finalement une naine blanche.',
    limit:'La trajectoire future de la Terre durant cette expansion est incertaine.'}
];
@Injectable({providedIn:'root'})
export class UniverseHistoryEngine{
  readonly eras=eras;
  readonly index=signal(0);
  readonly current=computed(()=>eras[this.index()]);
  move(i:number){this.index.set(Math.max(0,Math.min(eras.length-1,i)));}
}
