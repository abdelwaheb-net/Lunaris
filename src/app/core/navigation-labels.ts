import { Preferences } from '../models/platform';

interface NavigationLabels {
  sections: string[];
  map: string;
  globe: string;
  destinations: Record<string, string>;
}

export const navigationLabels: Record<Preferences['locale'], NavigationLabels> = {
  'fr-FR': {
    sections: ['Plateforme','Catalogues et calculs','Observation','Communauté'], map:'Carte en direct', globe:'Terre 3D',
    destinations: {
      'recherche':'Centre de recherche',
      'reseau':'Observatoires',
      'donnees':'Labo de données',
      'imagerie':'Imagerie',
      'signaux':'Analyse des signaux',
      'projets':'Mes projets',
      'pilotage':'Suivi des missions',
      '':'Tableau de bord', ciel:'Observatoire du ciel', lune:'Lune', systeme:'Système solaire',
      planetarium:'Planétarium', assistant:'Intelligence universelle', meteo:'Météo spatiale', satellites:'Satellites',
      jumeau:'Jumeau cosmique', missions:'Missions', exoplanetes:'Labo exoplanètes',
      evenements:'Événements', conditions:'Planifier la nuit', communaute:'Mon observatoire',
      'connaissances':'Graphe cosmique',
      'espace-profond':'Ciel profond',
      'decouverte':'Analyse scientifique',
      'chronologie':'Histoire de l’Univers',
      'conception':'Conception de mission',
      'defense':'Défense planétaire',
      'participer':'Science participative',
      eclipses:'Éclipses', photo:'Photographie', sites:'Ciel noir', academie:'Académie',
      alertes:'Notifications', reglages:'Réglages et intégrations'
    }
  },
  'en-GB': {
    sections: ['Platform','Catalogues and models','Observe','Community'], map:'Live map', globe:'3D Earth',
    destinations: {} // English route titles are the fallback.
  },
  'ar-TN': {
    sections: ['المنصة','الفهارس والحسابات','الرصد','المجتمع'], map:'الخريطة المباشرة', globe:'الأرض ثلاثية الأبعاد',
    destinations: {
      'recherche':'مركز البحث',
      'reseau':'شبكة المراصد',
      'donnees':'مختبر البيانات',
      'imagerie':'معالجة الصور',
      'signaux':'تحليل الإشارات',
      'projets':'مشاريع البحث',
      'pilotage':'متابعة المهام',
      '':'لوحة التحكم', ciel:'مرصد السماء', lune:'القمر', systeme:'النظام الشمسي',
      jumeau:'التوأم الرقمي', missions:'المهمات', exoplanetes:'الكواكب الخارجية',
      evenements:'الأحداث', conditions:'تخطيط الرصد', communaute:'مرصدي',
      'connaissances':'المعرفة الكونية',
      'espace-profond':'الفضاء العميق',
      'decouverte':'الاكتشاف العلمي',
      'chronologie':'تاريخ الكون',
      'conception':'تصميم المهمات',
      'defense':'الدفاع الكوكبي',
      'participer':'علم المواطن',
      planetarium:'القبة الفلكية', assistant:'Lunaris AI', meteo:'طقس الفضاء', satellites:'الأقمار الصناعية',
      eclipses:'الكسوف والخسوف', photo:'التصوير الفلكي', sites:'السماء المظلمة', academie:'الأكاديمية',
      alertes:'الإشعارات', reglages:'الإعدادات'
    }
  }
};
