import type { Citation } from '../../core/science-data';

export interface SkyObject {name:string;alias:string;type:string;ra:number;dec:number;source:Citation}
// Extrait OpenNGC de Mattia Verga, 2026-12-18. Conversion en degrés et libellés français.
// Données adaptées sous CC BY-SA 4.0 · https://creativecommons.org/licenses/by-sa/4.0/
export const openNGC={name:'OpenNGC · Mattia Verga',url:'https://github.com/mattiaverga/OpenNGC'};
export const objects:SkyObject[]=[
  {name:'M 110',alias:'NGC 205',type:'Galaxie',ra:10.09200,dec:41.68531,source:openNGC},
  {name:'M 32',alias:'NGC 221',type:'Galaxie',ra:10.67429,dec:40.86528,source:openNGC},
  {name:'M 31',alias:'NGC 224 · Andromède',type:'Galaxie',ra:10.68479,dec:41.26906,source:openNGC},
  {name:'NGC 253',alias:'NGC0253',type:'Galaxie',ra:11.88800,dec:-25.28822,source:openNGC},
  {name:'M 33',alias:'NGC 598',type:'Galaxie',ra:23.46204,dec:30.66022,source:openNGC},
  {name:'NGC 869',alias:'NGC0869',type:'Amas ouvert',ra:34.74400,dec:57.11725,source:openNGC},
  {name:'NGC 884',alias:'NGC0884',type:'Amas ouvert',ra:35.63375,dec:57.14411,source:openNGC},
  {name:'NGC 1300',alias:'NGC1300',type:'Galaxie',ra:49.92117,dec:-19.41136,source:openNGC},
  {name:'M 1',alias:'NGC 1952 · Crabe',type:'Rémanent de supernova',ra:83.63321,dec:22.01447,source:openNGC},
  {name:'M 42',alias:'NGC 1976 · Orion',type:'Nébuleuse et amas',ra:83.81867,dec:-5.38967,source:openNGC},
  {name:'M 44',alias:'NGC 2632',type:'Amas ouvert',ra:130.09250,dec:19.67206,source:openNGC},
  {name:'M 81',alias:'NGC 3031',type:'Galaxie',ra:148.88821,dec:69.06531,source:openNGC},
  {name:'M 82',alias:'NGC 3034',type:'Galaxie',ra:148.96971,dec:69.67939,source:openNGC},
  {name:'M 87',alias:'NGC 4486',type:'Galaxie',ra:187.70592,dec:12.39111,source:openNGC},
  {name:'M 104',alias:'NGC 4594 · Sombrero',type:'Galaxie',ra:189.99762,dec:-11.62306,source:openNGC},
  {name:'M 51',alias:'NGC 5194 · Tourbillon',type:'Galaxie',ra:202.46962,dec:47.19517,source:openNGC},
  {name:'NGC 5195',alias:'NGC5195',type:'Galaxie',ra:202.49829,dec:47.26614,source:openNGC},
  {name:'M 101',alias:'NGC 5457',type:'Galaxie',ra:210.80225,dec:54.34894,source:openNGC},
  {name:'M 13',alias:'NGC 6205',type:'Amas globulaire',ra:250.42346,dec:36.46131,source:openNGC},
  {name:'M 22',alias:'NGC 6656',type:'Amas globulaire',ra:279.10083,dec:-23.90342,source:openNGC},
  {name:'M 57',alias:'NGC 6720 · Anneau',type:'Nébuleuse planétaire',ra:283.39587,dec:33.02858,source:openNGC},
  {name:'NGC 7000',alias:'NGC7000',type:'Nébuleuse',ra:314.82142,dec:44.52878,source:openNGC},
  {name:'SN 1987A',alias:'Grand Nuage de Magellan',type:'Supernova',ra:83.86792,dec:-69.26975,source:{name:'Chandra · champ',url:'https://chandra.harvard.edu/photo/2017/sn1987a/'}},
  {name:'Sgr A*',alias:'Sagittarius A*',type:'Trou noir',ra:266.41667,dec:-29.00778,source:{name:'Chandra · champ',url:'https://chandra.harvard.edu/photo/2013/sgra/'}},
  {name:'Sirius',alias:'Champ de Sirius A et B',type:'Étoile',ra:101.29583,dec:-16.70139,source:{name:'Chandra · champ',url:'https://chandra.harvard.edu/photo/2000/0065/'}},
  {name:'3C 273',alias:'3C273',type:'Quasar',ra:187.27792,dec:2.05239,source:{name:'SIMBAD · CDS',url:'https://simbad.harvard.edu/simbad/sim-id?Ident=3C%20273'}},
  {name:'PSR B0531+21',alias:'Pulsar du Crabe',type:'Pulsar',ra:83.63311,dec:22.01449,source:{name:'SIMBAD · CDS',url:'https://simbad.harvard.edu/simbad/sim-id?Ident=PSR%20B0531%2B21'}},
];
