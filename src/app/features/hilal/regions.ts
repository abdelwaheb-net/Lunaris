import { Location } from '../../models/astronomy.models';

// Reference sites, not country-wide predictions.
export const regions: (Location & {names:string[]})[] = [
  {city:'Tunis',names:['Tunis','Tunis','تونس'],country:'TN',latitude:36.807,longitude:10.181,timezone:'Africa/Tunis'},
  {city:'Makkah',names:['La Mecque','Makkah','مكة المكرمة'],country:'SA',latitude:21.423,longitude:39.826,timezone:'Asia/Riyadh'},
  {city:'Jakarta',names:['Jakarta','Jakarta','جاكرتا'],country:'ID',latitude:-6.2,longitude:106.845,timezone:'Asia/Jakarta'},
  {city:'Dakar',names:['Dakar','Dakar','داكار'],country:'SN',latitude:14.717,longitude:-17.467,timezone:'Africa/Dakar'},
  {city:'New York',names:['New York','New York','نيويورك'],country:'US',latitude:40.713,longitude:-74.006,timezone:'America/New_York'},
  {city:'Sydney',names:['Sydney','Sydney','سيدني'],country:'AU',latitude:-33.869,longitude:151.209,timezone:'Australia/Sydney'}
];
