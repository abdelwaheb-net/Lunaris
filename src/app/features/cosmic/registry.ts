export type Params=Record<string,number>;
export interface Field{key:string;label:string;unit:string;min:number;max:number;initial:number;choices?:string[]}
export interface Model{
  id:string;name:string;domain:string;description:string;formula:string;fields:Field[];limits:string;references:string[];
  version:string;author:string;fidelity:string;resources:string;validity:string;agent:string;
}
export interface Recipe {name:string;model:string;version:string;params:Params;source:string}
export interface Axis {label:string;unit:string}
export interface Series extends Axis {values:number[]}
export interface Point {x:number;y:number;z:number;group:number}
export interface Result{
  x:Series;curves:Series[];metrics:{label:string;unit:string;value:number}[];
  notes:string[];frames?:Point[][];spaceUnit?:string;
}
export const constants={
  c:299792458,gmSun:1.3271244004127942e20,gmEarth:3.98600435507e14,earthRadius:6371008.4,
  sunRadius:695700000,sunLum:3.828e26,au:149597870700,year:31557600,sigma:5.670374419e-8,gas:8.314462618
};
export const pc=648000/Math.PI*constants.au;
const physical='https://physics.nist.gov/cuu/pdf/wallet_2022.pdf';
const jpl='https://ssd.jpl.nasa.gov/astro_par.html';
const iau='https://www.iau.org/static/resolutions/IAU2015_English.pdf';
const unit=(key:string,label:string,symbol:string,initial:number,min:number,max:number,choices?:string[]):Field=>
  ({key,label,unit:symbol,initial,min,max,choices});
const mass=unit('mass','Masse','M☉',10,0.1,1e10);
function define(id:string,name:string,domain:string,agent:string,description:string,formula:string,fields:Field[],
  validity:string,limits:string,references:string[],fidelity='Analytique simplifié'):Model{
  return {id,name,domain,agent,description,formula,fields,validity,limits,references,version:'1.0.0',author:'Lunaris · implémentation locale',
    fidelity,resources:id==='encounter'?'1 worker · 2 noyaux, 360 traceurs, 800 pas':id==='web'?'1 worker · 1 000 traceurs':'1 worker · courbes bornées'};
}
export const models:Model[]=[
  define('web','Réseau de matière','Cosmologie','Cosmology Modeling',
    'Déformation d’une grille comobile en feuillets, filaments et nœuds par trois modes sinusoïdaux.',
    'xᵢ = qᵢ − D Aᵢ sin(kᵢ qᵢ)/kᵢ · ρ/ρ̄ = 1/det(∂x/∂q)',
    [unit('box','Côté comobile','Mpc',120,1,1000),unit('amplitude','Amplitude maximale','1',.85,.05,.96),
      unit('waves','Périodes par côté','entier',2,1,3)],
    'Déplacement lagrangien avant croisement des trajectoires, croissance D de 0 à 1.',
    'Conditions initiales idéalisées, sans spectre mesuré. D est un paramètre de croissance sans datation.',
    ['https://arxiv.org/abs/1311.7134'],'Pédagogique'),
  define('expansion','Expansion et âge cosmique','Cosmologie','Cosmology Modeling',
    'Comparer les âges et les distances physiques d’une paire de points comobiles en univers plat.',
    'H(a) = H₀ √(Ωₘ/a³ + 1 − Ωₘ) · t(a) = 2 asinh(√(ΩΛ/Ωₘ) a³ᐟ²)/(3H₀√ΩΛ)',
    [unit('h','Constante de Hubble','km/s/Mpc',70,30,110),unit('omega','Fraction de matière Ωₘ','1',.3,.05,.99),
      unit('distance','Séparation comobile','Mpc',100,1,10000),unit('end','Facteur final a','1',2,1.1,5)],
    'Modèle FLRW plat, matière et constante cosmologique. a = 1 aujourd’hui, a > 1 en projection.',
    'Sans rayonnement ni courbure. Les âges précoces sont approximatifs. La séparation n’est pas une distance de luminosité.',
    ['https://ethz.ch/content/dam/ethz/special-interest/phys/particle-physics/cosmologygroup-dam/Courses/Cosmological%20Probes/solutions2_HS2017.pdf','https://arxiv.org/abs/astro-ph/9905116']),
  define('encounter','Rencontre galactique','Galaxies','Galaxy Evolution',
    'Suivre deux noyaux mobiles et leurs traceurs sans masse. Une réserve de gaz indépendante alimente une loi de formation stellaire.',
    'a = −GM r/(r² + ε²)³ᐟ² · intégrateur saute-mouton · M gaz = M₀ exp(−t/τ)',
    [unit('mass','Masse primaire','10¹¹ M☉',1,.2,4),unit('ratio','Rapport secondaire/primaire','1',.65,.1,1),
      unit('gap','Séparation initiale','kpc',36,20,60),unit('speed','Vitesse tangentielle / circulaire','1',.45,.05,1.8),
      unit('shape','Morphologie initiale','indice',0,0,2,['Spirale','Elliptique','Irrégulière']),
      unit('gas','Gaz initial','10⁹ M☉',3,0,30),unit('tau','Temps de consommation','Myr',900,50,5000)],
    '400 Myr, pas de 0,5 Myr, adoucissement de 3 kpc. Profils initiaux illustratifs.',
    'Sans autogravité des traceurs, friction dynamique ni hydrodynamique. Un rapprochement ne démontre aucune fusion. Le gaz ne modifie pas la gravité.',
    ['https://www.giss.nasa.gov/pubs/abs/to03000u.html','https://ned.ipac.caltech.edu/level5/March17/Bouche/Bouche1.html',jpl],'Numérique restreint'),
  define('decay','Friction dynamique','Galaxies','Galaxy Evolution',
    'Estimer le rapprochement d’une petite galaxie satellite avant une éventuelle fusion mineure.',
    't df ≈ 1,17 r₀² v / (G m ln Λ) · r(t) = r₀ √(1 − t/t df)',
    [unit('sat','Masse satellite','10⁹ M☉',1,.01,20),unit('radius','Distance initiale','kpc',40,10,200),
      unit('speed','Vitesse circulaire','km/s',220,100,450),unit('log','Logarithme de Coulomb','1',3,1,10)],
    'Orbite quasi circulaire dans une sphère isotherme singulière. Masse du satellite fixe et inférieure à 10 % de la masse intérieure.',
    'Arrêt à 10 % du rayon initial ou dès que le rapport de masse atteint 0,1. Une durée formelle ne prédit ni la coalescence ni le résidu.',
    ['https://www.astro.yale.edu/vdbosch/Astrophysical_Flows.pdf#page=154',jpl]),
  define('halo','Courbe de rotation','Galaxies','Galaxy Evolution',
    'Comparer une composante baryonique ponctuelle et un halo pseudo-isotherme hypothétique.',
    'v² = GM/r + v∞² [1 − (r₀/r) atan(r/r₀)]',
    [unit('mass','Masse centrale','10¹⁰ M☉',3,.01,100),unit('core','Rayon de cœur','kpc',4,.1,50),unit('speed','Vitesse asymptotique','km/s',180,0,700)],
    'Symétrie sphérique, orbites circulaires de 0,5 à 60 kpc.',
    'Modèle de distribution de masse, sans preuve de la nature de la matière noire. Pas de disque étendu.',
    ['https://doi.org/10.1088/0004-6256/136/6/2648',jpl]),
  define('hole','Géométrie de Schwarzschild','Relativité','Black Hole Physics',
    'Comparer horloges statiques et décalage gravitationnel vers l’infini.',
    'rₛ = 2GM/c² · dτ/dt = √(1 − rₛ/r) · 1 + z = dt/dτ',
    [mass,unit('outer','Bord externe','rₛ',12,4,100)],
    'Extérieur statique, sphérique, sans charge ni rotation. Rayon minimal 1,05 rₛ.',
    'Le plongement de Flamm illustre une coupe spatiale équatoriale. Il ne représente ni l’intérieur ni une trajectoire de photon.',
    ['https://homepage.univie.ac.at/piotr.chrusciel/teaching/Black%20Holes/BlackHolesVienna.pdf',jpl]),
  define('lens','Microlentille ponctuelle','Relativité','Relativity',
    'Amplification photométrique d’une source en mouvement relatif uniforme.',
    'u² = u₀² + (t/tE)² · A = (u²+2)/(u√(u²+4))',
    [unit('impact','Impact minimal','θE',.25,.02,4),unit('duration','Temps d’Einstein','j',20,.01,500)],
    'Lentille mince, source ponctuelle isolée, pic à t = 0.',
    'Sans taille finie, parallaxe ni lumière de fond. Amplification relative et non flux absolu.',
    ['https://www.physics.uwyo.edu/~mpierce/A5465/Lecture_18.pdf']),
  define('binary','Binaire compacte','Relativité','Relativity',
    'Évolution de la fréquence dominante des ondes pendant une inspirale circulaire.',
    'df/dt = (96/5) π⁸ᐟ³ (Gℳ/c³)⁵ᐟ³ f¹¹ᐟ³',
    [unit('primary','Masse A','M☉',12,1,100),unit('secondary','Masse B','M☉',8,1,100),unit('start','Fréquence initiale','Hz',12,.1,300)],
    'Quadrupôle au premier ordre. Arrêt à (πGMf/c³)¹ᐟ³ = 0,30.',
    'Sans spins, excentricité, fusion ni réponse instrumentale. L’animation représente la séparation, sans phase physique.',
    ['https://dcc.ligo.org/public/0126/P1600161/016/BBHBasicsANDPFullAuth.pdf',jpl]),
  define('pulsar','Freinage d’un pulsar','Astrophysique','Stellar Physics',
    'Évolution de la période et de la puissance perdue par une étoile à neutrons isolée.',
    'P² = P₀² + 2P₀Ṗ₀t · L = 4π² I P₀Ṗ₀/P⁴',
    [unit('period','Période initiale','ms',33,1,10000),unit('rate','Dérivée initiale','10⁻¹⁵ s/s',100,.001,100000),unit('inertia','Moment d’inertie','10³⁸ kg m²',1,.1,5)],
    'Freinage dipolaire constant sur 100 000 ans.',
    'Sans sursauts ni changement de champ, aucune équation d’état déduite.',
    ['https://science.nrao.edu/facilities/gbt/single-dish-school-lectures/sds-2011/Pulsars_SDSS_2011.pdf']),
  define('shell','Expansion de supernova','Astrophysique','Stellar Physics',
    'Rayon et taille angulaire d’une coquille en expansion libre.',
    'R = vt · θ = 2 atan(R/d)',
    [unit('speed','Vitesse','km/s',5000,100,20000),unit('distance','Distance','kpc',5,.2,100)],
    'Projection géométrique sur les cent premières années, vitesse constante supposée.',
    'Milieu ambiant et décélération ignorés. La durée réelle de l’expansion libre varie.',
    ['https://science.nasa.gov/missions/hubble/hubble-views-edge-of-stellar-blast/'],'Pédagogique'),
  define('jet','Jets relativistes','Relativité','Relativity',
    'Explorer la vitesse apparente et le facteur Doppler selon la ligne de visée.',
    'βapp = β sin θ/(1−β cos θ) · δ = √(1−β²)/(1−β cos θ)',
    [unit('beta','Vitesse intrinsèque','c',.96,.01,.9999)],'Mouvement rectiligne uniforme, angle de 0 à 90°.',
    'Une vitesse apparente supérieure à c relève de la géométrie de réception.',
    ['https://articles.adsabs.harvard.edu/pdf/1995PASP..107..803U']),
  define('world','Bilan radiatif planétaire','Planétologie','Exoplanet Modeling',
    'Énergie reçue par latitude, température radiative globale et hauteur d’échelle atmosphérique.',
    'g = GM/R² · T⁴ = S(1−A)/(4σ) · H = RT/(μg)',
    [unit('mass','Masse','M⊕',1,.01,5000),unit('radius','Rayon','R⊕',1,.1,40),unit('axis','Demi-grand axe','ua',1,.005,100),
      unit('ecc','Excentricité','1',0,0,.8),unit('phase','Anomalie vraie depuis le périastre','°',90,0,360),
      unit('light','Luminosité stellaire','L☉',1,.00001,10000),unit('albedo','Albédo de Bond','1',.3,0,.99),
      unit('tilt','Obliquité','°',23.4,0,90),unit('rotation','Période de rotation','h',24,1,10000),
      unit('pressure','Pression de référence','bar',1,.001,1000),unit('gas','Gaz idéal pur','indice',0,0,2,['N₂','CO₂','H₂']),
      unit('warming','Décalage thermique supposé','K',0,0,500),
      unit('mminus','Écart inférieur de masse','M⊕',0,0,5000),unit('mplus','Écart supérieur de masse','M⊕',0,0,5000),
      unit('rminus','Écart inférieur de rayon','R⊕',0,0,40),unit('rplus','Écart supérieur de rayon','R⊕',0,0,40)],
    'Sphère en équilibre instantané, périastre à l’équinoxe. Moyenne sur une rotation.',
    'Gaz isotherme idéal. Pression et composition déterminent la densité, sans transfert radiatif. Aucune conclusion biologique.',
    ['https://brian-rose.github.io/ClimateLaboratoryBook/courseware/insolation/',iau,jpl,physical]),
  define('particle','Énergie relativiste','Physique fondamentale','Relativity',
    'Comparer énergies cinétiques classique et relativiste de particules massives.',
    'γ = 1/√(1−β²) · Eₖ = (γ−1)mc²',
    [unit('energy','Énergie de repos','MeV',1,.001,1e6),unit('end','Vitesse maximale','c',.99,.1,.99999)],
    'Particule libre, référentiel inertiel. Approximation classique à basse vitesse.',
    'Aucune interaction, désintégration ou dynamique quantique.',
    ['https://www.monash.edu/student-academic-success/physics/relativity/mass-energy-theorem',physical]),
  define('star','Luminosité stellaire','Astrophysique','Stellar Physics',
    'Comparer la luminosité bolométrique et le flux à une unité astronomique selon la température.',
    'L = 4πR²σT⁴ · F = L/(4πd²)',
    [unit('radius','Rayon','R☉',1,.01,1000),unit('temperature','Température maximale','K',10000,3000,100000)],
    'Émetteur sphérique, température effective uniforme à partir de 2 000 K.',
    'Sans évolution stellaire ni spectre. Flux géométrique uniquement hors de la photosphère.',
    [iau,physical]),
  define('orbit','Orbite képlérienne','Gravitation','Orbital Simulation',
    'Réutilisation du solveur elliptique de la grille orbitale.',
    'E − e sin E = nt · v² = GM(2/r − 1/a)',
    [unit('near','Péricentre','km',6900,6379,100000),unit('far','Apocentre','km',20000,6379,500000)],
    'Deux corps géocentriques ponctuels. Apocentre au moins égal au péricentre.',
    'Sans perturbations ni traînée. Tracé échantillonné, aucune trajectoire de vol certifiée.',
    [jpl,'https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/'],'Numérique restreint')
];
export const lookup=(id:string)=>models.find(m=>m.id===id);
export const defaults=(m:Model):Params=>Object.fromEntries(m.fields.map(f=>[f.key,f.initial]));
export function problem(m:Model,p:Params){
  for(const f of m.fields){
    const v=p[f.key];
    if(!Number.isFinite(v)||v<f.min||v>f.max||((f.choices||f.unit==='entier')&&!Number.isInteger(v)))
      return f.label+' · valeur attendue entre '+f.min+' et '+f.max+'.';
  }
  if(m.id==='world'&&(p['mass']-p['mminus']<.01||p['mass']+p['mplus']>5000||
    p['radius']-p['rminus']<.1||p['radius']+p['rplus']>40))
    return 'La plage de masse ou de rayon sort du domaine du modèle. Réduisez les écarts ou ajustez le centre.';
  if(m.id==='decay'&&constants.gmSun*1e9*p['sat']/(p['radius']*pc*1000*(p['speed']*1000)**2)>=.1)
    return 'Satellite trop massif pour cette approximation de friction dynamique.';
  if(m.id==='orbit'&&p['far']<p['near'])return 'L’apocentre doit être supérieur ou égal au péricentre.';
  if(m.id==='binary'&&p['start']>=.027*constants.c**3/(Math.PI*constants.gmSun*(p['primary']+p['secondary'])))
    return 'Fréquence de départ hors domaine du modèle faible vitesse. Réduisez-la.';
  if(m.id==='star'&&p['radius']*constants.sunRadius>=constants.au)return 'Le rayon dépasse le point de mesure à 1 ua.';
  return '';
}
export function recipe(value:unknown):Recipe{
  if(!value||typeof value!=='object')throw new Error();
  const input=value as Partial<Recipe>;
  const m=lookup(input.model??'');
  if(!m||input.version!==m.version||typeof input.name!=='string'||!input.name.trim()||input.name.length>90||
    typeof input.source!=='string'||input.source.length>1000||!input.params||typeof input.params!=='object'||Array.isArray(input.params)||
    Object.keys(input.params).length!==m.fields.length||problem(m,input.params))throw new Error('Scénario incompatible.');
  const p=input.params;
  return {name:input.name.trim(),model:m.id,version:m.version,source:input.source,params:Object.fromEntries(m.fields.map(f=>[f.key,p[f.key]]))};
}
