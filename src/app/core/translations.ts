import { cameraLabels } from './i18n/hilal-camera';
import { horizonEnglish, horizonLabels } from './i18n/hilal-horizon';
import { intelligenceLabels } from './i18n/hilal-intelligence';
import { languages, Locale } from './locales';
import { notes } from './i18n/notes';
import { studioEnglish, studioLabels } from './i18n/studio';
import { english, messages, patterns } from './i18n/messages';
import fr from './i18n/fr';
import ar from './i18n/ar';
import es from './i18n/es';
import de from './i18n/de';
import it from './i18n/it';
import pt from './i18n/pt';
import tr from './i18n/tr';
import id from './i18n/id';
import ms from './i18n/ms';
import ur from './i18n/ur';
import fa from './i18n/fa';
import bn from './i18n/bn';
import hi from './i18n/hi';
import zh from './i18n/zh';
import ja from './i18n/ja';
import ru from './i18n/ru';
const tables:Record<string,string[]>={fr,ar,es,de,it,pt,tr,id,ms,ur,fa,bn,hi,zh,ja,ru};
const ids=new Map(messages.map((key,i)=>[key,i]));
const fragments:Record<string,string>={
  "18": "Official announcement",
  "20": "Calculated",
  "26": "Select",
  "27": "Suggested time",
  "37": "Pending",
  "46": "Favorable",
  "49": "Very difficult",
  "50": "Impossible under this model",
  "62": "Optics may help locate it.",
  "67": "Local date",
  "69": "Today",
  "73": "Astronomical forecast",
  "81": "Conjunction",
  "102": "A prediction does not confirm a sighting. Only the relevant authorities officially announce the start of a month.",
  "103": "Setting interval",
  "111": "Azimuth",
  "114": "Log an observation",
  "117": "Country",
  "124": "Save on this device",
  "126": "Photos",
  "128": "Verification",
  "136": "Below horizon",
  "140": "Grid",
  "143": "Hilal reports",
  "147": "Local time",
  "151": "Altitude",
  "152": "Elongation",
  "153": "Age",
  "154": "Width",
  "171": "New moon",
  "172": "Moon",
  "173": "Observing window",
  "181": "Clear sky",
  "183": "Optical aid",
  "188": "City",
  "189": "Search",
  "191": "No results",
  "192": "Latitude",
  "193": "Longitude",
  "194": "Elevation",
  "196": "Forecast weather",
  "207": "Horizontal visibility",
  "208": "Direct sky transparency",
  "210": "Aerosol optical depth at 550 nm",
  "212": "Rise",
  "215": "Ephemerides",
  "229": "Civil twilight",
  "230": "Nautical twilight",
  "231": "Astronomical twilight",
  "234": "Sun",
  "248": "IANA time zone",
  "254": "Appearance",
  "255": "Night",
  "258": "Distance units",
  "283": "Detail level",
  "292": "Unavailable",
  "294": "Sunset",
  "295": "Moonset",
  "296": "Observing site",
  "310": "World map",
  "326": "Settings",
  "347": "Language"
};
const directions:Record<string,string>={
  fr:'N NE E SE S SO O NO',ar:'ش شق ق جق ج جغ غ شغ',es:'N NE E SE S SO O NO',de:'N NO O SO S SW W NW',
  it:'N NE E SE S SO O NO',pt:'N NE E SE S SO O NO',tr:'K KD D GD G GB B KB',id:'U TL T TG S BD B BL',
  ms:'U TL T TG S BD B BL',ur:'شمال شمال‌مشرق مشرق جنوب‌مشرق جنوب جنوب‌مغرب مغرب شمال‌مغرب',
  fa:'شمال شمال‌شرق شرق جنوب‌شرق جنوب جنوب‌غرب غرب شمال‌غرب',bn:'উত্তর উত্তর-পূর্ব পূর্ব দক্ষিণ-পূর্ব দক্ষিণ দক্ষিণ-পশ্চিম পশ্চিম উত্তর-পশ্চিম',
  hi:'उत्तर उत्तर-पूर्व पूर्व दक्षिण-पूर्व दक्षिण दक्षिण-पश्चिम पश्चिम उत्तर-पश्चिम',zh:'北 东北 东 东南 南 西南 西 西北',
  ja:'北 北東 東 南東 南 南西 西 北西',ru:'С СВ В ЮВ Ю ЮЗ З СЗ'
};
const cache=new Map<string,string>();
function months(locale:Locale){
  const fmt=new Intl.DateTimeFormat(locale,{month:'long',calendar:'islamic-civil',timeZone:'UTC'});
  const number=new Intl.DateTimeFormat('en-GB',{month:'numeric',calendar:'islamic-civil',timeZone:'UTC'});
  const result:string[]=[];
  for(let i=0;i<370;i+=10){
    const date=Date.UTC(2025,0,1+i);
    result[Number(number.format(date))-1]=fmt.format(date);
  }
  return result;
}
function resolve(locale:Locale,key:string):string{
  const lang=locale.slice(0,2);
  if(Object.hasOwn(cameraLabels,key))return cameraLabels[key][languages.findIndex(([id])=>id===locale)]??key;
  if(lang==='en')return horizonEnglish[key]??studioEnglish[key]??english[key]??key;
  if(horizonLabels[key])return horizonLabels[key][languages.findIndex(([id])=>id===locale)-1]??key;
  if(intelligenceLabels[key])return intelligenceLabels[key][languages.findIndex(([id])=>id===locale)-1]??key;
  if(studioLabels[key])return studioLabels[key][languages.findIndex(([id])=>id===locale)-1]??key;
  if(notes[key])return notes[key][languages.findIndex(([id])=>id===locale)-1]??key;
  if(key.startsWith('Muharram|'))return months(locale).join('|');
  if(key==='Ramadan'||key==='Muharram')return months(locale)[key==='Ramadan'?8:0];
  const compass=directions[lang]?.split(' ');
  if(key.startsWith('North|')&&compass)return compass.join('|');
  if(['N','E','S','W'].includes(key)&&compass)return compass[['N','E','S','W'].indexOf(key)*2];
  if(key.startsWith('Unaided|'))return ['Unaided eye','Binoculars','Telescope','Photography','Other'].map(k=>translate(locale,k)).join('|');
  const i=ids.get(key);
  if(i!==undefined && tables[lang]?.[i])return tables[lang][i];
  if(key==='ARCL (geo)'||key==='ARCV'||key==='|DAZ|')return key;
  const pattern=patterns[key];
  if(!pattern||pattern===key)return english[key]??key;
  if(ids.has(pattern)||notes[pattern]||patterns[pattern])return translate(locale,pattern);
  return pattern.replace(/\{([^}]+)\}/g,(_,name:string)=>translate(locale,fragments[name]??name));
}
export function translate(locale:Locale,key:string){
  const id=locale+'::'+key;
  const found=cache.get(id);
  if(found!==undefined)return found;
  const value=resolve(locale,key);
  cache.set(id,value);
  return value;
}
