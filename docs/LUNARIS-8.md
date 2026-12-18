# Lunaris 8.0 · The Cosmic Digital Universe

*Model the Universe. Explore the Infinite.*

Cette version utilise Angular, les signaux, les Web Workers du navigateur et Three.js déjà présents dans Lunaris. Le calcul local ne requiert aucun compte ni nouveau service. Les modèles n’ont pas fait l’objet d’une validation scientifique indépendante. Aucune compilation, exécution ou campagne de tests n’a été effectuée pendant cette intervention.

## Parcours d’une expérience

1. Dans `/modeles`, filtrer les fiches et comparer jusqu’à trois méthodes. Le [registre](../src/app/features/cosmic/registry.ts) définit les clés, unités, valeurs initiales, bornes, choix discrets, contraintes croisées, références et versions. Les bornes limitent les entrées. Elles ne garantissent pas la plausibilité de chaque combinaison.
2. Sélectionner un modèle ou préparer un brouillon dans `/modelisation`. Par exemple, « expansion h=68 omega=0.31 » désigne deux hypothèses en unités du registre. L’assistance locale utilise des mots-clés, des règles de domaine et des diagnostics sur les sorties. Vérifier la sélection, les valeurs implicites et les avertissements avant de lancer le calcul.
3. Nommer et lancer l’expérience dans `/simulateur` ou dans un des ateliers `/extremes`, `/mondes`, `/galaxies`, `/espace-temps` et `/physique`. Modifier un paramètre, relancer et superposer les deux courbes d’une même grandeur. Les tracés gardent leurs propres abscisses et les entrées de chaque exécution.
4. Examiner les résultats dans `/chronologie` pour l’expansion ou dans `/immersion` pour les neuf scènes disponibles. La lecture avance d’un échantillon à la fois. L’axe peut représenter une latitude, une distance ou une croissance sans dimension. Une cadence visuelle régulière peut donc correspondre à des durées physiques variables.
5. Confronter une courbe aux mesures dans `/confrontation`. Archiver les résultats et le rapport dans le projet actif ou les exporter en JSON. Les dossiers de provenance sont consultables dans `/provenance`.
6. Dans `/calculs`, reprendre une simulation archivée ou importer son export `lunaris-cosmic-1` de 12 Mio au plus. Le lecteur exige un modèle et une version installés et vérifie les paramètres. Il ignore les résultats et les méthodes inclus dans le fichier. La relance explicite utilise le code local. Les rapports de confrontation se reproduisent avec la simulation, le CSV et les transformations du rapport.

Le centre de contrôle regroupe les calculs, les comparaisons et les favoris. La grille orbitale antérieure reste accessible sous `/simulations`. Les vues du réseau de recherche, du graphe et des intégrations conservent leurs services.

## Méthodes et hypothèses

Les quinze fiches ont la version `1.0.0`. Les sorties proviennent des [solveurs locaux](../src/app/features/cosmic/solve.ts) et du [module de structures](../src/app/features/cosmic/structures.ts). Les calculs utilisent les nombres à double précision de JavaScript. Les conversions reposent sur les [paramètres du JPL](https://ssd.jpl.nasa.gov/astro_par.html), les [constantes du NIST](https://physics.nist.gov/cuu/pdf/wallet_2022.pdf) et les [grandeurs nominales de l’UAI](https://www.iau.org/static/resolutions/IAU2015_English.pdf). L’année vaut 31 557 600 s. Les valeurs numériques employées sont exportées avec la fiche. Les sources documentent les méthodes et conventions. Elles ne certifient pas cette implémentation.

| Identifiant | Méthode et paramètres déterminants | Domaine et limites |
| --- | --- | --- |
| `web` | Grille comobile de 10³ traceurs dans une boîte de côté L en Mpc. Déplacement xᵢ = qᵢ − D Aᵢ sin(k qᵢ)/k, k = 2πn/L. Amplitudes A, 0,88 A, 0,76 A. Densité relative par jacobien inverse. | D varie de 0 à 1 avant croisement. Le pic analytique sert de repère au pic échantillonné. Les nœuds sont des concentrations idéalisées. [Dynamique lagrangienne](https://arxiv.org/abs/1311.7134). |
| `expansion` | Univers plat matière et Λ, ΩΛ = 1 − Ωₘ. H(a) = H₀√(Ωₘ/a³ + ΩΛ). Âge t(a) = 2 asinh(√(ΩΛ/Ωₘ) a³ᐟ²)/(3H₀√ΩΛ). Séparation physique a × distance comobile. | De a = 0,01 au facteur final choisi, au plus 5. a > 1 est une projection. Sans rayonnement, l’âge précoce est approximatif. [Distances cosmologiques](https://arxiv.org/abs/astro-ph/9905116). |
| `encounter` | Deux noyaux gravitationnels et 360 traceurs sans masse. Intégration saute-mouton avec ε = 3 kpc, 800 pas de 0,5 Myr, sortie tous les 5 Myr. Formation stellaire imposée M₀ exp(−t/τ)/τ. | Dérive maximale de l’énergie spécifique des noyaux divisée par GM total/d₀. Morphologies déterministes, gaz découplé, sans hydrodynamique ni fusion résolue. [Interactions de galaxies](https://www.giss.nasa.gov/pubs/abs/to03000u.html). |
| `decay` | Friction dynamique, tdf ≈ 1,17 r₀²v/(Gm ln Λ), r = r₀√(1 − t/tdf). | Satellite à masse fixe, orbite quasi circulaire dans un halo isotherme. Arrêt à max(0,1 r₀, 10 Gm/v²). Durée formelle, aucune prédiction du résidu de fusion. [Cours de Yale](https://www.astro.yale.edu/vdbosch/Astrophysical_Flows.pdf#page=154). |
| `halo` | v² = GM/r + v∞² [1 − atan(x)/x], x = r/r₀. Comparaison des composantes de 0,5 à 60 kpc. | Masse centrale ponctuelle et halo pseudo-isotherme sphérique hypothétique. [Étude des courbes de rotation](https://doi.org/10.1088/0004-6256/136/6/2648). |
| `hole` | rₛ = 2GM/c². Pour une horloge statique, dτ/dt = √(1 − rₛ/r) et 1 + z = dt/dτ. | Extérieur à partir de 1,05 rₛ. Le plongement de Flamm représente une coupe spatiale. La hauteur affichée est translatée de −2 rₛ. |
| `lens` | u² = u₀² + (t/tE)² et amplification (u² + 2)/(u√(u² + 4)). | De −3 à +3 temps d’Einstein. Lentille et source ponctuelles, sans parallaxe ni mélange de flux. |
| `binary` | Inspirale circulaire, df/dt = (96/5)π⁸ᐟ³(Gℳ/c³)⁵ᐟ³ f¹¹ᐟ³, avec ℳ la masse de chirp. | Arrêt à (πGMf/c³)¹ᐟ³ = 0,30. Sans spin, fusion ou phase physique dans le rendu. Ondulations illustratives. [Introduction de LIGO](https://dcc.ligo.org/public/0126/P1600161/016/BBHBasicsANDPFullAuth.pdf). |
| `pulsar` | Freinage dipolaire P² = P₀² + 2P₀Ṗ₀t, puissance 4π² I P₀Ṗ₀/P⁴. | Champ et moment d’inertie constants sur 100 000 ans. Aucune inférence sur la structure interne. |
| `shell` | R = vt et diamètre angulaire 2 atan(R/d) en secondes d’arc. | Cent premières années à vitesse constante. Interaction avec le milieu ignorée. |
| `jet` | βapp = β sin θ/(1 − β cos θ) et facteur Doppler √(1 − β²)/(1 − β cos θ). | Mouvement uniforme, angle de visée de 0 à 90°. La vitesse apparente dépend du délai de réception. |
| `world` | g = GM/R², S = L/(4πr²), Téquilibre = [S(1 − A)/(4σ)]¹ᐟ⁴. Moyenne par latitude sur une rotation. Hauteur H = RT/(μg) pour N₂, CO₂ ou H₂ pur. | Périastre à l’équinoxe. Décalage thermique choisi, gaz idéal isotherme, sans transfert radiatif. Aucune conclusion sur la présence de vie. [Insolation quotidienne](https://brian-rose.github.io/ClimateLaboratoryBook/courseware/insolation/). |
| `particle` | Cinétique (γ − 1)mc² comparée à mv²/2, γ = 1/√(1 − β²). | Particule massive libre, énergie en MeV. Aucune interaction quantique. |
| `star` | L = 4πR²σT⁴ et flux L/(4πd²) à 1 ua. | Sphère uniforme, température effective à partir de 2 000 K. Rayon inférieur à la distance de mesure. |
| `orbit` | [Solveur orbital existant](../src/app/features/simulation/models.ts), Newton sur E − e sin E = nt et v² = GM(2/r − 1/a). | Deux corps géocentriques isolés, 500 intervalles sur une révolution, au plus 30 itérations par point et résidu maximal 10⁻¹⁰ rad. |

Les mesures du catalogue d’exoplanètes et les estimations publiées restent identifiables par leur provenance. L’initialisation du modèle planétaire reprend les valeurs exploitables de la sélection PSCompPars via le service NASA existant. Elle écarte les limites signalées pour la masse, le rayon et le demi-grand axe et convertit la luminosité logarithmique. Les autres réglages sont des hypothèses. Lorsque les quatre écarts de masse et de rayon sont renseignés, cohérents et admissibles, ils initialisent une plage de sensibilité de la gravité. Les quatre écarts sont modifiables et exportés. La borne basse utilise la masse minimale et le rayon maximal, la borne haute la masse maximale et le rayon minimal. Une amplitude nulle maintient la valeur centrale du côté choisi. Cette enveloppe ignore les corrélations et ne possède aucun niveau de confiance. Les autres résultats utilisent les valeurs centrales.

## Confrontation aux observations

Le CSV local UTF-8 doit peser au maximum 1 Mio. En-tête exact `x,y` ou `x,y,sigma`, virgules entre colonnes, point décimal, 2 à 3 000 mesures à abscisses numériques distinctes. La provenance doit identifier la cible, l’instrument, la calibration et l’origine de l’axe. Pour un temps absolu, préparer une origine commune et documenter sa convention. La compatibilité des unités ne prouve pas que les grandeurs ont le même sens physique.

La [méthode](../src/app/features/cosmic/comparison.ts) convertit x′ = kx + décalage et y′ = sy. Le décalage est en unité du modèle. σ′ = sσ doit être strictement positif si fourni. La série calculée est interpolée linéairement aux abscisses retenues après tri. Les points hors domaine restent dans le rapport et sont exclus des statistiques. Deux paires au minimum sont nécessaires.

Pour Δ = observation − modèle, les indicateurs sont la moyenne de Δ, la moyenne de sa valeur absolue et la racine de la moyenne de Δ². Le χ² brut vaut Σ(Δ/σ′)² sous hypothèse d’erreurs indépendantes. Le maximum de la différence absolue entre fonctions de répartition empiriques compare les distributions appariées de manière descriptive. Aucun ajustement automatique, seuil de découverte ou niveau de significativité n’en découle. Les barres représentent les incertitudes déclarées des mesures.

Le rapport contient le texte CSV décodé, le nom, l’empreinte SHA-256 du fichier si disponible, la provenance saisie, la simulation, les conversions, les exclusions et les indicateurs. Le conserver comme un document potentiellement confidentiel. Les empreintes et signatures locales aident au contrôle d’intégrité. Elles ne certifient ni l’identité de l’auteur ni l’exactitude scientifique.

## Calcul, stockage et intégration

La [file partagée](../src/app/features/simulation/pool.ts) accepte dix tâches au total dans l’onglet. Elle utilise un worker pour deux processeurs logiques annoncés ou moins, deux au maximum sinon. Le délai d’arrêt est de 30 secondes par tâche démarrée, sous réserve de l’ordonnancement du navigateur. La progression suit les échantillons traités. Une relance recommence depuis les entrées. La file et les résultats récents sont en mémoire. L’archivage volontaire dans le projet IndexedDB ou l’export préserve les expériences au-delà de l’onglet.

Le rendu Three.js est chargé à la demande. La projection XY reste disponible sans WebGL. WebXR requiert un contexte compatible, l’autorisation du navigateur et un appareil adapté. Les coordonnées s’interprètent dans les unités de chaque scène. Une même taille d’écran peut représenter des distances très différentes.

### Moteur distant facultatif

Le [client](../src/app/features/cosmic/remote-engine.ts) et la [passerelle](../server/computing.mjs) fournissent une interface à un opérateur. Aucun fournisseur de calcul, secret, cluster ou ordonnanceur n’est livré. La configuration initiale `config.computing = null` maintient le calcul local. Le serveur renvoie 503 en l’absence des services requis.

- Côté Angular, renseigner le libellé et les modèles explicitement autorisés, par exemple `{label: 'Moteur institutionnel', models: ['web@1.0.0']}`, ou fournir le jeton `ENGINE`. La soumission demande une confirmation et le client HTTP envoie uniquement identifiant, version, paramètres et consentement. Les CSV et dossiers locaux restent sur l’appareil.
- Côté serveur, fixer `LUNARIS_ORIGIN` à l’origine HTTPS exacte et fournir à `createLunarisApi` les fonctions `authenticate(request)` renvoyant un acteur avec `id` et `org`, `consumeQuota(actor)` et l’adaptateur `compute`. L’hôte gère les sessions, les secrets, l’isolation, la rétention et les journaux.
- `compute.catalog` est une Map indexée par `id@version`. Chaque définition serveur fixe `fields` avec bornes min/max et indicateur integer éventuel, et `valid(params)` pour les contraintes croisées. Les méthodes `authorize(actor,action,model,version)` et `audit(event)` sont requises. Aucun programme ou chemin fourni par l’utilisateur n’est exécuté.
- `enqueue(owner,{model,version,params},budget)` doit réserver les ressources de façon atomique et retourner `{ticket}` ou refuser. L’ordonnanceur doit effectivement imposer les plafonds transmis de 300 s, 512 Mio et un calcul simultané par propriétaire. La passerelle seule ne peut pas imposer les limites matérielles.
- `find(owner,ticket)` fournit `org`, `actor` sous forme de chaîne, `ticket`, `model`, `version` et `status`. Les opérations `cancel(owner,ticket)` et `result(owner,ticket)` doivent respecter la même propriété. Une série contient 2 à 3 000 couples finis à x strictement croissant, `xUnit`, `yUnit`, `method`, `limits` et `engine`.

| Requête sur la même origine | Opération |
| --- | --- |
| POST `/api/compute` | Soumission JSON avec consentement explicite, corps limité à 8 192 octets |
| GET `/api/compute/{ticket}` | Consultation de l’état queued, running, complete, failed ou cancelled |
| POST `/api/compute/{ticket}/cancel` | Demande d’annulation avec consentement |
| GET `/api/compute/{ticket}/result` | Série externe après achèvement, affichée séparément |

Seul le dernier ticket reçu est suivi dans l’onglet. Une interruption réseau ne prouve pas l’arrêt du traitement. Vérifier son état avant de soumettre à nouveau. Une exploitation multi-utilisateur exige un suivi durable côté opérateur, une validation indépendante des solveurs et une revue de sécurité de l’intégration.
