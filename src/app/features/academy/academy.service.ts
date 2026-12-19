import { Injectable, computed, signal } from '@angular/core';
import { stored, save } from '../../core/remote';

export interface Lesson {
  id: string;
  level: 'Débutant' | 'Intermédiaire' | 'Avancé' | 'Universitaire' | 'Recherche spécialisée';
  topic: 'phase' | 'horizon' | 'orbit' | 'transit' | 'atelier';
  source?: string;
  title: string;
  explanation: string;
  experiment: string;
  question: string;
  choices: string[];
  answer: number;
  reason: string;
  link: string;
}
export const lessons: Lesson[] = [
  {
    id:'light', level:'Débutant', topic:'phase', title:'Où passe la Lune ?',
    explanation:'Le Soleil éclaire toujours environ la moitié de la Lune, hors éclipse. Depuis la Terre, on voit une part variable de cette moitié éclairée. Un croissant montre son bord lumineux du côté du Soleil.',
    experiment:'Placez la Lune entre la Terre et le Soleil, puis passez de l’autre côté de la Terre. Comparez les deux disques vus du sol.',
    question:'Quand voit-on la plus grande fraction éclairée ?',
    choices:['À la nouvelle lune','À la pleine lune','Au premier quartier'], answer:1,
    reason:'À la pleine lune, la face tournée vers nous est aussi celle que le Soleil éclaire.',link:'/lune'
  },
  {
    id:'up', level:'Débutant', topic:'horizon', title:'Lire le ciel local',
    explanation:'La hauteur se mesure depuis l’horizon, dans un plan vertical. L’azimut donne la direction autour de vous, depuis le nord vers l’est. Ces deux angles changent avec le lieu et le temps.',
    experiment:'Déplacez l’astre du dessous de l’horizon jusqu’au zénith. Repérez la position à mi-chemin entre l’horizon et le zénith.',
    question:'Quelle hauteur correspond au zénith ?', choices:['0°','45°','90°'],answer:2,
    reason:'La verticale fait un angle droit avec le plan horizontal.',link:'/ciel'
  },
  {
    id:'eclipse', level:'Intermédiaire', topic:'phase', title:'Les rendez-vous manqués',
    explanation:'Le plan de l’orbite lunaire est incliné sur celui de l’orbite terrestre. Il le coupe en deux nœuds. Une éclipse exige une syzygie près d’un nœud, sinon les ombres passent au-dessus ou au-dessous de la cible.',
    experiment:'Cherchez les deux alignements dans la vue de dessus. Cette vue écrase l’inclinaison et ne permet donc pas de prédire une éclipse.',
    question:'Quelle condition supplémentaire faut-il à la pleine lune pour une éclipse lunaire ?',
    choices:['Passer près d’un nœud','Être au zénith de votre ville','Être au plus près de la Terre'],answer:0,
    reason:'Près d’un nœud, la Lune peut traverser l’ombre de la Terre.',link:'/eclipses'
  },
  {
    id:'twilight', level:'Intermédiaire', topic:'horizon', title:'Les trois crépuscules',
    explanation:'La lumière diffusée par l’atmosphère persiste après le coucher du Soleil. Les limites conventionnelles du soir sont −6° pour le crépuscule civil, −12° pour le nautique et −18° pour l’astronomique. Le matin, l’ordre est inverse.',
    experiment:'Passez de 0° à −20°. La nuit astronomique ne garantit pas un ciel noir en présence de la Lune ou d’éclairage urbain.',
    question:'À −10° le soir, dans quel crépuscule se trouve-t-on ?',
    choices:['Civil','Nautique','Astronomique'],answer:1,
    reason:'Le centre du Soleil est entre −6° et −12°.',link:'/photo'
  },
  {
    id:'depth',level:'Intermédiaire',topic:'transit',title:'La profondeur d’un transit',
    explanation:'Lors d’un passage central devant une étoile de brillance uniforme, la fraction de flux perdue est le carré du rapport des rayons. Ce modèle ignore l’assombrissement du bord et toute autre source de lumière.',
    experiment:'Passez de 5 à 10 % du rayon de l’étoile. Comparez les profondeurs puis cherchez les mesures d’une exoplanète observée par transit.',
    question:'Si la planète couvre un disque de rayon égal à 10 % du rayon stellaire, quelle est la baisse de flux ?',
    choices:['10 %','1 %','0,1 %'],answer:1,reason:'La fraction masquée vaut 0,1², soit 0,01.',link:'/exoplanetes'
  },
  {
    id:'candidate',level:'Avancé',topic:'transit',title:'D’une baisse de flux à une hypothèse',
    explanation:'Un événement isolé peut provenir du capteur ou d’une étoile variable. Un accord entre une baisse et une prédiction de profondeur ne détermine pas la nature de l’objet.',
    experiment:'Choisissez un rapport des rayons et relevez la profondeur obtenue. Dans le laboratoire, examinez les intervalles entre baisses sur une série réelle et essayez plusieurs périodes de repliement.',
    question:'Que faire après avoir repéré une baisse isolée ?',
    choices:['Annoncer une planète','Déduire sa masse','Contrôler les mesures et chercher une répétition'],answer:2,
    reason:'Des observations indépendantes sont nécessaires pour écarter les autres explications.',link:'/signaux'
  },
  {
    id:'period', level:'Avancé', topic:'orbit', title:'La troisième loi de Kepler',
    explanation:'Pour un corps de masse négligeable autour du Soleil, le carré de la période en années est approximativement égal au cube du demi-grand axe en unités astronomiques. Ce modèle néglige les perturbations des autres planètes.',
    experiment:'Faites passer le rayon de l’orbite circulaire de 1 à 4 ua. Laissez le temps simulé à un an. Comparez les angles parcourus.',
    question:'Quelle est la période à 4 ua dans ce modèle ?',
    choices:['2 ans','4 ans','8 ans'],answer:2,
    reason:'La racine carrée de 4³ vaut 8. La période augmente plus vite que le rayon.',link:'/planetarium'
  },
  {
    id:'motion', level:'Avancé', topic:'orbit', title:'Vitesse angulaire et distance',
    explanation:'En orbite circulaire, la vitesse angulaire vaut 360° divisés par la période. La vitesse linéaire est la circonférence divisée par la période. À masse centrale constante, elle varie donc comme l’inverse de la racine carrée du rayon.',
    experiment:'Comparez les vitesses angulaires à 1 ua et 4 ua. Ramenez ensuite le temps à zéro pour retrouver la position initiale.',
    question:'Si le rayon quadruple, que devient la vitesse linéaire ?',
    choices:['Elle est divisée par deux','Elle est divisée par huit','Elle quadruple'],answer:0,
    reason:'La distance à parcourir quadruple et la période est multipliée par huit. Le rapport vaut donc un demi.',link:'/systeme'
  },
  {
    "id": "radiation",
    "level": "Universitaire",
    "topic": "atelier",
    "title": "Astrophysique · rayonnement stellaire",
    "explanation": "La luminosité bolométrique est donnée par L = 4πR²σT⁴ pour une étoile sphérique de température effective T en kelvins. À rayon fixé, seul le rapport de températures intervient dans le rapport des luminosités.",
    "experiment": "Comparez deux étoiles fictives de même rayon. Enregistrez ensuite l’effet de leur luminosité sur un monde à une unité astronomique.",
    "question": "Si la température effective double, quel est le facteur de luminosité à rayon fixé ?",
    "choices": [
      "2",
      "4",
      "16"
    ],
    "answer": 2,
    "reason": "Le rapport des températures est élevé à la puissance quatre.",
    "link": "/mondes",
    "source": "https://astro.unl.edu/newRTs/Luminosity/Background/HR_Luminosity1.html"
  },
  {
    "id": "redshift",
    "level": "Universitaire",
    "topic": "atelier",
    "title": "Cosmologie · étirement des longueurs d’onde",
    "explanation": "Dans un modèle en expansion homogène, 1 + z = λ reçue / λ émise = a réception / a émission. On néglige ici les vitesses locales et les effets gravitationnels.",
    "experiment": "Étirez une raie fictive à 500 nm. Comparez ensuite deux histoires d’expansion dans le laboratoire.",
    "question": "Une raie de 500 nm est reçue à 750 nm. Quel est z ?",
    "choices": [
      "0,5",
      "1,5",
      "250 nm"
    ],
    "answer": 0,
    "reason": "Le rapport vaut 1,5 et on lui soustrait 1. Le décalage z est sans dimension.",
    "link": "/chronologie",
    "source": "https://science.nasa.gov/asset/webb/what-is-cosmological-redshift/"
  },
  {
    "id": "albedo",
    "level": "Universitaire",
    "topic": "atelier",
    "title": "Planétologie · énergie absorbée",
    "explanation": "La moyenne du flux incident sur une sphère vaut S/4. Un albédo de Bond A renvoie la fraction A de cette énergie. Cette moyenne masque les écarts entre jour et nuit.",
    "experiment": "Choisissez un albédo pour S = 1 360 W/m². Comparez deux mondes fictifs à albédo différent et discutez les limites du bilan moyen.",
    "question": "Pour A = 0,5, quelle puissance moyenne est absorbée par mètre carré ?",
    "choices": [
      "680 W/m²",
      "170 W/m²",
      "340 W/m²"
    ],
    "answer": 1,
    "reason": "Le flux absorbé vaut 1 360 × (1 − 0,5) / 4.",
    "link": "/civilisations",
    "source": "https://brian-rose.github.io/ClimateLaboratoryBook/courseware/insolation/"
  },
  {
    "id": "residual",
    "level": "Universitaire",
    "topic": "atelier",
    "title": "Analyse de données · écarts au modèle",
    "explanation": "La racine de la moyenne des carrés des écarts (RMSE) est exprimée dans l’unité de mesure. Les grandes erreurs pèsent fortement. Des séries portant sur des intervalles différents restent difficiles à comparer.",
    "experiment": "Modifiez le dernier des trois résidus fictifs en kelvins. Confrontez ensuite une simulation à des données compatibles et consignez les exclusions.",
    "question": "Que vaut la RMSE de trois résidus de −2, 2 et 2 K ?",
    "choices": [
      "0 K",
      "2 K",
      "4 K"
    ],
    "answer": 1,
    "reason": "La moyenne des carrés vaut 4 K². Sa racine vaut 2 K.",
    "link": "/confrontation",
    "source": "https://www.itl.nist.gov/div898/handbook/"
  },
  {
    "id": "resolution",
    "level": "Recherche spécialisée",
    "topic": "atelier",
    "title": "Simulation numérique · convergence",
    "explanation": "Pour un schéma d’ordre deux dans son régime asymptotique, on modélise ici l’erreur dominante par C h². Un raffinement isolé ne démontre ni convergence ni validité physique.",
    "experiment": "Consignez trois résolutions successives, l’observable, les unités, les écarts et le coût attendu dans un protocole.",
    "question": "Quel est le rapport des erreurs prévu si le pas h est divisé par deux ?",
    "choices": [
      "1/4",
      "1/2",
      "2"
    ],
    "answer": 0,
    "reason": "Le rapport vaut (h/2)² / h² = 1/4 si C reste constant et non nul.",
    "link": "/depots",
    "source": "https://www.grc.nasa.gov/www/wind/valid/tutorial/spatconv.html"
  },
  {
    "id": "ai-audit",
    "level": "Recherche spécialisée",
    "topic": "atelier",
    "title": "IA scientifique · indépendance des preuves",
    "explanation": "Deux outils qui citent la même mesure partagent aussi ses erreurs possibles. Une revue doit retracer les données, rechercher des contre-exemples et consigner une décision humaine motivée.",
    "experiment": "Demandez deux analyses. Retrouvez leurs références communes et déposez un protocole de contrôle indépendant.",
    "question": "Quel contrôle apporte une nouvelle preuve empirique ?",
    "choices": [
      "Multiplier les votes",
      "Interroger le même agent",
      "Comparer à un jeu indépendant compatible"
    ],
    "answer": 2,
    "reason": "L’indépendance des mesures, la traçabilité et le protocole comptent davantage que le nombre de réponses.",
    "link": "/agents",
    "source": "https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.100-1.pdf"
  }
];

@Injectable()
export class AcademyService {
  private readonly profile=stored('academy-level');
  readonly level=signal(lessons.find(l=>l.level===this.profile)?.level??'Débutant');
  readonly recommendation=computed(()=>lessons.find(l=>l.level===this.level()&&!this.completed().includes(l.id))??
    lessons.find(l=>!this.completed().includes(l.id)));
  readonly challenges=['Comparer deux scénarios fictifs, archiver les hypothèses et justifier les écarts.',
    'Écrire un protocole avec des critères chiffrés puis demander une revue indépendante.',
    'Noter la phase lunaire à deux dates et comparer les fractions éclairées.',
    'Relever une hauteur au crépuscule et la comparer à la prédiction du site.',
    'Archiver une série et discuter les sources de dispersion dans une note de recherche.'];
  private readonly prior=stored('academy-challenges');
  readonly achieved=signal(this.challenges.filter(c=>Array.isArray(this.prior)&&this.prior.includes(c)));
  learn(level:Lesson['level']){
    this.level.set(level);
    this.saved.set(save('academy-level',level));
    const target=this.recommendation();
    if(target)this.select(target);
  }
  challenge(text:string){
    this.achieved.update(old=>old.includes(text)?old.filter(c=>c!==text):[...old,text]);
    this.saved.set(save('academy-challenges',this.achieved()));
  }
  private readonly previous = stored('lessons');
  readonly completed = signal(lessons.filter(l => Array.isArray(this.previous) && this.previous.includes(l.id)).map(l=>l.id));
  readonly lesson = signal(lessons.find(l => !this.completed().includes(l.id)) ?? lessons[0]);
  readonly choice = signal<number | null>(null);
  readonly saved = signal(true);
  readonly correct = computed(() => this.lesson().answer === this.choice());
  readonly levels = [...new Set(lessons.map(l=>l.level))].map(level=>({level, lessons:lessons.filter(l=>l.level===level)}));
  progress(group:Lesson[]){return group.filter(l=>this.completed().includes(l.id)).length;}
  select(lesson: Lesson) {
    this.lesson.set(lesson);
    this.choice.set(null);
  }
  answer(index: number) {
    this.choice.set(index);
    if (!this.correct() || this.completed().includes(this.lesson().id)) return;
    this.completed.update(ids => [...ids, this.lesson().id]);
    this.saved.set(save('lessons', this.completed()));
  }
}
