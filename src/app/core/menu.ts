import { navigation } from './navigation';
import { LunarisText } from './lunaris-text';
import { normalize } from './body-facts';

export function menuGroups(ui: LunarisText, filter: string) {
  const t = ui.t, query = normalize(filter.trim());
  const link = (url: string, label?: string) => {
    const [path,fragment] = url.split('#');
    const route = navigation.find(r => r.path === path);
    const title = label ?? ui.labels()[path] ?? route?.title ?? path;
    return { path, fragment, url, title, search:normalize([url,title,route?.title].join(' ')) };
  };
  const groups = [
    { title:t('Accueil','Home','الرئيسية'), icon:'M3 11l9-8 9 8v10h-7v-7h-4v7H3z', links:[
      link(''), link('#sky',t('Soleil et Lune du jour','Sun & Moon today','الشمس والقمر اليوم')),
      link('#events',t('Prochains événements','Upcoming events','الأحداث القادمة')),
      link('#hilal',ui.next), link('hilal/intelligence'), link('hilal/horizon'), link('hilal/camera')
    ]},
    { title:t('Croissant lunaire · Hilal','Lunar crescent · Hilal','الهلال'), icon:'M21 14A9.5 9.5 0 0 1 10 3 9.5 9.5 0 1 0 21 14ZM17 3v6m-3-3h6',
      links:navigation.filter(r => r.path.startsWith('hilal')).map(r => link(r.path)) },
    { title:t('Observer le ciel','Observe the sky','رصد السماء'), icon:'M2 11l14-7 3 7-14 6zm16-5 3-1 1 4-3 1M12 15l-4 7m4-7 5 7', links:[
      link('hilal/assistant#guide',t('Guide d’observation','Observing guide','دليل الرصد')),
      link('#sun',t('Position du Soleil','Sun position','موقع الشمس')),link('#moon',t('Position de la Lune','Moon position','موقع القمر')),
      link('astronomie#sky',t('Orientation dans le ciel','Find your bearings','الاتجاهات في السماء')),
      link('conditions',t('Fenêtres d’observation','Observing windows','فترات الرصد')),
      link('hilal/conditions#weather',t('Météo du soir','Evening weather','طقس المساء')),
      link('sites'),link('photo'),link('planetarium')
    ]},
    { title:t('Carte du monde','World map','خريطة العالم'),icon:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18', links:[
      link('live',ui.t('Carte astronomique','Astronomical map','الخريطة الفلكية')),link('observatoire',t('Terre en 3D','3D Earth','الأرض ثلاثية الأبعاد')),
      link('hilal/carte#zones',t('Zones de visibilité','Visibility zones','مناطق الرؤية')),
      link('hilal/carte#places',t('Pays, ville et localisation','Country, city and location','البلد والمدينة والموقع'))
    ]},
    { title:t('Calendrier','Calendar','التقويم'), icon:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2', links:[
      link('calendrier'),link('hilal/calendrier#year',t('Calendrier hégirien','Hijri calendar','التقويم الهجري')),
      link('hilal/calendrier#m9',t('Ramadan','Ramadan','رمضان')),
      link('hilal/calendrier#m10',t('Chawwal · Aïd al-Fitr','Shawwal · Eid al-Fitr','شوال · عيد الفطر')),
      link('hilal/calendrier#m12',t('Dhul-Hijja · Aïd al-Adha','Dhul-Hijjah · Eid al-Adha','ذو الحجة · عيد الأضحى')),
      link('hilal/calendrier#m1',t('Muharram','Muharram','محرم')),
      link('astronomie#prieres',t('Heures de prière','Prayer times','أوقات الصلاة'))
    ]},
    { title:t('Explorer','Explore','استكشاف'),icon:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 8l-2 6-6 2 2-6z', links:[
      link('astronomie'),link('astronomie#today',t('Soleil et éphémérides','Sun & ephemerides','الشمس والمواقيت')),link('lune'),
      link('astronomie#solar-map',t('Carte solaire','Solar map','خريطة الشمس')),link('ciel'),link('eclipses'),link('evenements'),
      link('systeme'),link('commande')
    ]},
    { title:t('Communauté','Community','المجتمع'), icon:'M2 20v-2a6 6 0 0 1 12 0v2M5 6a3 3 0 1 1 6 0 3 3 0 0 1-6 0M16 4a3 3 0 0 1 0 6m1 3q5 1 5 7', links:[
      link('hilal/historique#reports',t('Rapports et vérification','Reports & verification','التقارير والتحقق')),
      link('hilal/historique#contribute',t('Consigner une observation','Log an observation','تسجيل رصد')),
      link('hilal/historique#gallery',t('Galerie de photos','Photo gallery','معرض الصور')),
      link('communaute'),link('participer'),link('projets'),link('coordination'),link('reseau'),link('federation')
    ]},
    { title:t('Paramètres','Settings','الإعدادات'), icon:'M3 7h4m5 0h9M3 17h10m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0', links:[
      link('reglages#site',ui.location),link('reglages#display',t('Langue, apparence et unités','Language, appearance & units','اللغة والمظهر والوحدات')),
      link('reglages#level',t('Niveau et préférences','Level & preferences','المستوى والتفضيلات')),link('reglages'),link('alertes')
    ]}
  ];
  const used = new Set(groups.flatMap(g => g.links.map(l => l.path)));
  const others = navigation.filter(r => !used.has(r.path)).map(r => link(r.path));
  return groups.map((group,index) => {
    const match = (item: ReturnType<typeof link>) => !query || item.search.includes(query) || normalize(group.title).includes(query);
    return {...group,index,links:group.links.filter(match),more:index === 5 ? others.filter(match) : []};
  }).filter(g => g.links.length || g.more.length);
}
