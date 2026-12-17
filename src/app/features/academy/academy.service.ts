import { Injectable, computed, signal } from '@angular/core';
import { stored, save } from '../../core/remote';

export interface Lesson {
  id: string;
  level: 'Débutant' | 'Intermédiaire' | 'Avancé';
  topic: 'phase' | 'horizon' | 'orbit';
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
  }
];

@Injectable()
export class AcademyService {
  private readonly previous = stored('lessons');
  readonly completed = signal(lessons.filter(l => Array.isArray(this.previous) && this.previous.includes(l.id)).map(l=>l.id));
  readonly lesson = signal(lessons.find(l => !this.completed().includes(l.id)) ?? lessons[0]);
  readonly choice = signal<number | null>(null);
  readonly saved = signal(true);
  readonly correct = computed(() => this.lesson().answer === this.choice());
  readonly levels = [...new Set(lessons.map(l=>l.level))].map(level=>({level, lessons:lessons.filter(l=>l.level===level)}));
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
