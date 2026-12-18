import { SkyEvent } from '../models/platform';

// Selected predicted maxima from the IMO Meteor Shower Calendar 2027.
// Times are UT at the precision of the publication, not observations or annual recurrences.
export const meteorSource='https://www.imo.net/files/data/calendar/cal2027.pdf';
const predictions=[
  ['Quadrantides','01-04T03:25'],
  ['Lyrides','04-23T01:40'],
  ['Êta Aquarides','05-06T09:00'],
  ['Perséides · début du maximum prévu de 08 à 10 h UT','08-13T08:00'],
  ['Aurigides','09-01T15:30'],
  ['Draconides','10-09T07:00'],
  ['Léonides','11-18T06:00'],
  ['Géminides · vers 20 h UT','12-14T20:00'],
  ['Ursides','12-23T04:00']
];
export const meteorCalendar:SkyEvent[]=predictions.map(([title,instant])=>({
  title,time:Date.parse('2027-'+instant+':00Z'),type:'meteor',link:'/evenements',
  detail:'Prévision mondiale · International Meteor Organization 2027'
}));
