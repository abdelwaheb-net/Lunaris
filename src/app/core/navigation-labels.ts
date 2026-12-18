import { Preferences } from '../models/platform';

interface NavigationLabels {
  sections: string[];
  map: string;
  globe: string;
  destinations: Record<string, string>;
}

export const navigationLabels: Record<Preferences['locale'], NavigationLabels> = {
  'fr-FR': {
    sections: ['Explorer','Observer','Mon espace'], map:'Carte en direct', globe:'Terre 3D',
    destinations: {
      '':'Centre de contrôle', ciel:'Observatoire du ciel', lune:'Lune', systeme:'Système solaire',
      planetarium:'Simulateur 3D', assistant:'Intelligence', meteo:'Météo spatiale', satellites:'Satellites',
      jumeau:'Jumeau Terre-espace', missions:'Missions', exoplanetes:'Exoplanètes',
      evenements:'Événements', conditions:'Planifier la nuit', communaute:'Communauté',
      eclipses:'Éclipses', photo:'Photographie', sites:'Ciel noir', academie:'Académie',
      alertes:'Notifications', reglages:'Préférences'
    }
  },
  'en-GB': {
    sections: ['Explore','Observe','My space'], map:'Live map', globe:'3D Earth',
    destinations: {} // English route titles are the fallback.
  },
  'ar-TN': {
    sections: ['استكشف','راقب','مساحتي'], map:'الخريطة المباشرة', globe:'الأرض ثلاثية الأبعاد',
    destinations: {
      '':'لوحة التحكم', ciel:'مرصد السماء', lune:'القمر', systeme:'النظام الشمسي',
      jumeau:'التوأم الرقمي', missions:'المهمات', exoplanetes:'الكواكب الخارجية',
      evenements:'الأحداث', conditions:'تخطيط الرصد', communaute:'المجتمع',
      planetarium:'القبة الفلكية', assistant:'Lunaris AI', meteo:'طقس الفضاء', satellites:'الأقمار الصناعية',
      eclipses:'الكسوف والخسوف', photo:'التصوير الفلكي', sites:'السماء المظلمة', academie:'الأكاديمية',
      alertes:'الإشعارات', reglages:'الإعدادات'
    }
  }
};
