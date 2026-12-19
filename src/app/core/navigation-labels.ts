import { Preferences } from '../models/platform';

interface NavigationLabels {
  sections: string[];
  map: string;
  globe: string;
  destinations: Record<string, string>;
}

export const navigationLabels: Record<Preferences['locale'], NavigationLabels> = {
  'fr-FR': {
    sections: ['Recherche scientifique','Laboratoires et outils','Observation','Communauté'], map:'Carte en direct', globe:'Terre 3D',
    destinations: {
      'ecosysteme':'Jumeau scientifique',
      'civilisations':'Civilisations fictives',
      'ressources':'Ressources planétaires',
      'itineraires':'Missions théoriques',
      'depots':'Dépôts scientifiques',
      'gouvernance':'Gouvernance et incidents',
      'investigation':'Laboratoire de recherche',
      'simulateur':'Simulateur cosmique',
      'extremes':'Physique extrême',
      'mondes':'Mondes planétaires',
      'modelisation':'Modélisation assistée',
      'galaxies':'Évolution galactique',
      'espace-temps':'Espace-temps',
      'confrontation':'Mesures et modèles',
      'physique':'Physique fondamentale',
      'immersion':'Immersion cosmique',
      'calculs':'Centre de calcul',
      'modeles':'Registre des modèles',
      agents:'Réseau d’agents', simulations:'Grille de simulations', federation:'Fédération scientifique',
      provenance:'Traçabilité et intégrité', coordination:'Coordination des sites',
      'recherche':'Centre de recherche',
      'reseau':'Observatoires',
      'donnees':'Labo de données',
      'imagerie':'Imagerie',
      'signaux':'Analyse des signaux',
      'projets':'Projets et collaboration',
      'pilotage':'Suivi des missions',
      'intelligence':'Revue de mission',
      'operations':'Atelier orbital 3D',
      'echange':'Sources et données',
      'ingenierie':'Ingénierie spatiale',
      'astronomie':'Tableau astronomique',
      '':'Centre de contrôle', ciel:'Observatoire du ciel', lune:'Lune', systeme:'Système solaire',
      planetarium:'Planétarium', assistant:'Intelligence universelle', meteo:'Environnement spatial', satellites:'Satellites',
      jumeau:'Jumeau Terre et espace', missions:'Missions interplanétaires', exoplanetes:'Labo exoplanètes',
      evenements:'Veille et événements', conditions:'Planifier la nuit', communaute:'Mon observatoire',
      'connaissances':'Graphe scientifique',
      'espace-profond':'Ciel profond',
      'decouverte':'Détection de candidats',
      'chronologie':'Temps cosmique',
      'conception':'Conception de mission',
      'defense':'Défense planétaire',
      'participer':'Science participative',
      eclipses:'Éclipses', photo:'Photographie', sites:'Ciel noir', academie:'Académie',
      alertes:'Notifications', reglages:'Réglages et intégrations'
    }
  },
  'en-GB': {
    sections: ['Research','Labs and tools','Observe','Community'], map:'Live map', globe:'3D Earth',
    destinations: {} // English route titles are the fallback.
  },
  'ar-TN': {
    sections: ['المنصة','الفهارس والحسابات','الرصد','المجتمع'], map:'الخريطة المباشرة', globe:'الأرض ثلاثية الأبعاد',
    destinations: {
      'ecosysteme':'التوأم العلمي',
      'civilisations':'حضارات افتراضية',
      'ressources':'الموارد الكوكبية',
      'itineraires':'بعثات افتراضية',
      'depots':'المستودع العلمي',
      'gouvernance':'الحوكمة والحوادث',
      'investigation':'مختبر البحث العلمي',
      'simulateur':'المحاكي الكوني',
      'extremes':'الفيزياء القصوى',
      'mondes':'العوالم الكوكبية',
      'modelisation':'النمذجة الذكية',
      'galaxies':'تطور المجرات',
      'espace-temps':'الزمكان',
      'confrontation':'القياس والمحاكاة',
      'physique':'الفيزياء الأساسية',
      'immersion':'الواقع الكوني',
      'calculs':'مركز الحوسبة',
      'modeles':'سجل النماذج',
      agents:'شبكة الوكلاء', simulations:'شبكة المحاكاة', federation:'اتحاد البحث',
      provenance:'المصدر والسلامة', coordination:'تنسيق الرصد', 'recherche':'مركز البحث',
      'reseau':'شبكة المراصد',
      'donnees':'مختبر البيانات',
      'imagerie':'معالجة الصور',
      'signaux':'تحليل الإشارات',
      'projets':'مشاريع البحث',
      'pilotage':'متابعة المهام',
      'intelligence':'تحليل المهمات',
      'operations':'العمليات المدارية',
      'echange':'مصادر البيانات',
      'ingenierie':'هندسة الفضاء',
      'astronomie':'اللوحة الفلكية',
      '':'مركز القيادة', ciel:'مرصد السماء', lune:'القمر', systeme:'النظام الشمسي',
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
