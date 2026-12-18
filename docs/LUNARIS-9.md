# Lunaris 9.0 · The Autonomous Scientific Intelligence

## Audit initial et choix d’architecture

L’application Angular 22 utilise des composants autonomes, des routes chargées à la demande, des signaux et des services injectables. Les menus sont construits depuis `core/navigation.ts`, les libellés sont traduits dans `core/navigation-labels.ts`. Le tableau de bord et la recherche globale utilisent ce même catalogue.

- L’observatoire conserve son horloge, ses éphémérides, ses cartes et ses vues célestes. Astronomy Engine fournit les positions. Les services de prévision et l’inventaire d’instruments sont déjà séparés des commandes matérielles.
- Les quinze méthodes du registre 8.0 utilisent les solveurs TypeScript, un pool de Web Workers, des courbes SVG et neuf projections Three.js avec solution de repli 2D. Les simulations et comparaisons récentes de Lab disparaissent à la fermeture de l’onglet hors archivage volontaire.
- Le moteur ResearchEngine et les agents existants agrègent des outils locaux, le catalogue PSCompPars, les références PS et des résultats contextualisés. Le graphe relie catalogues et candidats. La revue des anomalies et les rapports de simulation ont des historiques distincts.
- Workspace gère les projets du navigateur et les documents IndexedDB versionnés par parent. Provenance fournit un journal temporaire et des dossiers signés quand Web Crypto est disponible. La fédération optionnelle utilise une API Fetch, une identité fournie par l’hôte et PostgreSQL. Le stockage personnel et les droits d’une équipe distante sont deux périmètres différents.
- Le plan retenu relie ces modules par une investigation attachée au projet. Le protocole, les données, les résultats et les décisions sont conservés ensemble. Les calculs reprennent le pool borné. Les contributions distantes passent par l’espace fédéré déjà soumis à confirmation. Aucune nouvelle pile d’exécution n’est nécessaire.

L’état initial a été étudié par lecture du code et des documents des versions précédentes. Aucune disponibilité de service externe, conformité des résultats ou compatibilité d’exécution n’a été déduite de cette inspection.

## Entrer dans le laboratoire

Depuis l’accueil, ouvrir **Laboratoire de recherche** sous `/investigation`. Le tableau de bord conserve les widgets des versions précédentes et ajoute un widget désactivable. Les liens du graphe et du simulateur préparent respectivement une cible ou une recette de calcul.

1. Créer ou sélectionner un projet local, indiquer le responsable et la question. Le modèle suggéré est modifiable. Le texte peut inclure des paramètres sous la forme `clé=nombre` dans les unités du registre. Un scénario repris du simulateur garde ses propres entrées. Une exoplanète connue peut fournir les conditions initiales du modèle planétaire.
2. Examiner le plan, les tâches, les deux hypothèses et les lacunes. Les douze étapes indiquent les éléments présents, dont certaines étapes facultatives. Chaque étape mène au volet concerné. Une étape documentée ne vaut pas validation scientifique.
3. Dans **Expérience**, fixer la variable, le domaine, la grandeur de sortie, les paramètres fixes et les seuils. Enregistrer les modifications avant de changer de volet. Joindre éventuellement des mesures. Relire les unités et la provenance, approuver le protocole, puis lancer le calcul. Ces actions sont distinctes.
4. Consulter les scénarios, la calibration, les résidus et les diagnostics. Un scénario peut être repris dans le simulateur 8.0 pour relancer la visualisation complète. Les projections 3D restent limitées aux modèles compatibles.
5. Dans **Publications**, examiner les notices, conserver celles qui sont pertinentes et comparer leurs méthodes et résultats. **Observations** propose des fenêtres locales. **Graphe** permet de suivre les relations et de revenir au catalogue.
6. Dans **Revue et rapport**, documenter les objections, examiner les hypothèses ou un signalement individuel, produire la synthèse et exporter. Une version historique s’ouvre en lecture seule. La reprise en branche conserve le contexte et demande une nouvelle approbation.

## Périmètre des douze modules

| Module | Fonction présente dans le code | Portée |
| --- | --- | --- |
| Direction | Décomposition lexicale, stratégie par sous-question, responsables, tâches, données manquantes, synthèse | Orientation assistée. L’utilisateur confirme le domaine. |
| Hypothèses | H₀ et H₁ liées au seuil, prédictions opposées, contrôle, références et explications alternatives | Hypothèses sur la sensibilité numérique du modèle retenu. |
| Conception | Choix des variables, conditions fixes, grille, critères, scénarios réutilisables | Un paramètre principal à la fois. |
| Orchestration | Douze jalons calculés depuis les pièces du dossier, calcul asynchrone, journal des erreurs, reprise | Validation humaine avant exécution. Pas de processus continu en arrière-plan. |
| Observations | Comparaison de créneaux, conditions disponibles, matériel local, programme privé | Planètes du planificateur et Lune. Aucun pilotage. |
| Calibration | Ajustement sur grille, analyse locale, courbes, résidus, comparaisons, intervalle discret sous conditions | Exploration statistique. Pas de calibration multivariée. |
| Littérature | PS, Crossref, résumés fournis, sélection, extraits attribués, références DOI, intervalles PS disjoints | Aucun accès général aux articles complets. |
| Reproductibilité | Révisions IndexedDB, dossiers de provenance, relance et réimport borné | Recalcul avec les versions disponibles. |
| Collaboration | Contributions, responsabilités, historique et passage volontaire d’une synthèse à la fédération | Identités locales déclarées. Le partage distant demande une infrastructure. |
| Comité | Neuf états de revue, signalement par ligne, motif, référence, reproduction puis expertise | Aucune promotion automatique en résultat expertisé. |
| Graphe évolutif | Relations datées par version, sources, statut, voisinage et divergences | Graphe du dossier et voisinage du catalogue actuel. Pas d’inférence générale de contradictions. |
| Jumeau de recherche | Cible, données, modèle, programme, résultats et contrôles reliés | Les associations et la pertinence de la cible doivent être vérifiées. |

## Direction et attribution

Les agents locaux utilisent les fonctions de `AiAgentRegistry`, le modèle retenu et les données du dossier. Le domaine et les termes de la question orientent le choix des spécialistes. Les contributions indiquent rôle, outil, instant, éléments disponibles, sources et limites. Le directeur coordonne aussi données, littérature, simulation, statistiques et vérification. Le classement lexical extrait au maximum six notices retenues par recouvrement des termes significatifs. Les comparaisons d’intervalles, les dépassements de tolérance et les résultats divergents sont exposés séparément. Aucune confiance probabiliste n’est attribuée aux agents.

Un rapport de simulation seule reste possible sans observations. Le dossier mentionne les éléments absents. Un outil contextuel peut refléter le lieu ou la sélection en cours au moment de sa consultation. Le catalogue et l’environnement réel peuvent évoluer entre deux révisions.

## Calcul et incertitudes

Les [modèles physiques, conventions et domaines de validité de Lunaris 8](LUNARIS-8.md) restent applicables. Les grilles comportent 3, 5, 7 ou 9 points équidistants et sont validées point par point. Un seul worker exécute séquentiellement le lot dans la file existante. Les plafonds sont de dix tâches en attente ou actives par onglet, un ou deux workers simultanés et 30 secondes par tâche démarrée. Annuler arrête la tâche. Une reprise recommence le lot depuis la recette sauvegardée.

Pour chaque abscisse d’une grille de 81 positions sur l’intersection des domaines, le programme interpole linéairement les courbes et calcule leur étendue. Le maximum E de ces étendues est comparé au seuil ε déclaré. H₀ prévoit E ≤ ε et H₁ prévoit E > ε. E divisé par la largeur du balayage mesure une variation par unité du paramètre. Cette grandeur diffère d’une dérivée locale. Le classement optionnel mesure l’écart maximal entre variations de −5 % et +5 % autour du scénario central, une variable numérique à la fois. Les paramètres discrets et les écarts d’entrée du modèle planétaire sont exclus. Zéros, combinaisons invalides et domaines sans intersection donnent une influence indisponible. Le classement dépend de la plage et peut refléter des erreurs d’interpolation.

Les mesures sont importées en CSV UTF-8 de 1 Mio maximum avec l’en-tête exact `x,y` ou `x,y,sigma`. Prévoir 2 à 3 000 lignes, décimales avec point, abscisses distinctes et σ strictement positifs. La source, la version et les conventions sont déclarées par le responsable. Les unités sont converties avant le décalage de x. Le modèle est interpolé aux mesures sans extrapolation. Les exclusions sont conservées. Si les scénarios ne retiennent pas les mêmes lignes, la comparaison est refusée.

Le critère sur la grille est la RMSE minimale sans σ ou le χ² brut minimal avec σ. Biais et résidus suivent la convention observation moins simulation. En cas d’égalité le premier minimum est affiché avec avertissement. Le modèle de rotation galactique, l’énergie relativiste et le réseau de matière peuvent aussi comparer la première courbe avec leur variante à paramètres identiques. L’évaluation utilise l’échantillon d’ajustement. Aucune performance hors échantillon n’est établie.

L’option bayésienne exige σ et l’acceptation du modèle d’erreurs gaussiennes indépendantes de variances connues. Les hypothèses de grille ont un a priori uniforme discret. Le poids du point i est proportionnel à exp[−(χ²ᵢ − min χ²)/2]. Les quantiles discrets à 2,5 % et 97,5 % définissent l’intervalle affiché. Il peut se réduire à un point ou être tronqué par les bornes. Les paramètres fixes, corrélations et erreurs structurelles du modèle ne sont pas marginalisés.

La détection utilise les résidus, divisés par σ si disponible. Le score vaut 0,6745 × (résidu − médiane) / MAD. Seuls les scores absolus au-dessus de 3,5 sont signalés, conformément à la [méthode décrite par le NIST](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35h.htm). Par choix conservateur, Lunaris suspend ce calcul sous cinq paires ou si la MAD est nulle. Le signalement après ajustement est exploratoire et aucune donnée n’est supprimée.

## Sources et opérations externes

- NASA PS utilise le connecteur existant, avec extrait local TRAPPIST-1 daté du 18 décembre 2026 et accès TAP facultatif. Les alertes comparent les intervalles déclarés de rayon ou de flux pour une même cible. Un écart exige de lire les études originales. PSCompPars fournit les paramètres utilisables des exoplanètes.
- La [recherche Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) accepte une requête publique confirmée. Six notices au plus sont demandées, délai de 15 s et plafond de réponse de 2 Mio. Les métadonnées absentes restent absentes. Les passages affichés sont des extraits automatiques du résumé disponible ou fourni. Vérifier leur contexte, les droits de réutilisation et le DOI avant diffusion. Aucune clé dans Angular.
- Le planificateur réutilise les positions d’Astronomy Engine, la sélection du site, les préférences, la disponibilité et les réservations locales. Il examine 24 h par pas de dix minutes. La note combine hauteur, effet lunaire et nébulosité disponible. Le seuil de fraîcheur choisi est de trois heures pour les prévisions Open-Meteo, actualisées sur confirmation de l’envoi des coordonnées. Les créneaux sont des propositions, avec au plus deux fenêtres disjointes par cible. Une acceptation n’effectue aucune réservation ni commande de télescope.
- Les services publics n’ont pas été sollicités depuis l’application pendant l’intervention. Une source peut refuser une requête ou être indisponible. Aucun nouveau fournisseur génératif, cluster, observatoire partenaire ou compte externe n’a été configuré.

## Dossiers et contrôle humain

Les révisions du schéma `investigation-1` sont des documents privés du projet actif. Elles comprennent le plan, la fiche physique, les constantes, la version `lunaris-sweep-1`, les paramètres, le texte CSV et l’empreinte SHA-256 si possible, la série, les transformations, les décisions et les contributions. Les références de provenance renvoient au journal de session. Leur contenu utile reste dans la révision après fermeture. Le stockage local dépend du quota du navigateur. Les versions complètes peuvent occuper un volume important. Éviter les modifications simultanées depuis plusieurs onglets.

Un import JSON de 12 Mio maximum reconstruit un nouveau dossier depuis la question, les paramètres et la série. Il contrôle la version, les constantes, les unités et les bornes. Il ignore les avis, instructions, méthodes et résultats du fichier. L’empreinte du CSV réimporté porte sur le texte UTF-8 décodé. Un octet d’ordre initial peut donc différer du fichier original. Le responsable doit vérifier les données et approuver le protocole. Le recalcul compare les sorties sérialisées à celles de la précédente exécution du même dossier. Cette égalité locale n’établit aucune reproduction indépendante.

Un changement de protocole ou de données réinitialise les approbations et les conclusions du calcul courant. Les états précédents restent consultables dans l’historique. Une décision d’expertise exige une demande de validation indépendante, un recalcul identique, une reproduction déclarée avec référence HTTPS, puis une autre personne déclarée avec référence. Les noms et les liens du dossier personnel ne constituent aucune preuve d’identité ou de qualification.

Les cinq profils locaux servent à attribuer les contributions. Toute personne ayant accès au même profil de navigateur peut consulter le stockage personnel. Les permissions effectives d’une équipe distante sont celles du serveur. Le résumé est préparé dans le navigateur, chargé volontairement dans le formulaire du groupe et présenté pour confirmation. La question, la source de mesure et les références peuvent elles-mêmes être sensibles. Le CSV et les notes privées ne sont pas joints automatiquement.

| Profil fédéré | Rôle PostgreSQL | Droits principaux |
| --- | --- | --- |
| Administrateur | owner | Ensemble des contributions, dont publication interne |
| Chercheur | editor | Création et révision, attribution, avis indépendant |
| Étudiant | student | Lecture, annotation et commentaire liés à un document |
| Contributeur | contributor | Références, observations, annotations, commentaires |
| Observateur | reader | Lecture |

Les contrôles fédérés exigent une origine HTTPS identique, authentification et quotas fournis par l’opérateur, `researchPool`, appartenances actives et `config.federation` activé. L’API contrôle l’organisation et l’espace à chaque requête. Un avis indépendant doit porter sur un document d’un autre compte dans ce même espace. La configuration initiale reste désactivée. Le schéma SQL mis à jour couvre les nouvelles installations. Pour une base existante, l’opérateur doit faire évoluer la contrainte de rôle de `lunaris.access` pour admettre `student`. Aucune migration n’a été exécutée.

## Inventaire de l’intervention

Les fichiers suivants sont nouveaux sous `src/app/features/investigation/`.

| Groupe | Fichiers |
| --- | --- |
| Direction et interface centrale | `center.component.ts`, `center.component.html`, `overview.component.ts`, `research.css` |
| Dossier, agents et orchestration | `study.ts`, `director.ts`, `investigation.ts`, `journal.ts`, `replay.ts` |
| Expérience, calibration et analyse | `protocol.ts`, `sweep.worker.ts`, `experiment.component.ts`, `experiment.component.html` |
| Documentation et observation | `literature.ts`, `sources.component.ts`, `planner.component.ts` |
| Revue, graphe et collaboration | `review.component.ts`, `evolution.component.ts`, `handoff.ts` |

La nouvelle fonction partagée `src/app/features/cosmic/planet-recipe.ts` centralise la reprise des données planétaires.

| Fichiers existants modifiés | Objet |
| --- | --- |
| `src/index.html`, `src/app/app.component.html`, `src/app/routes.ts` | Identité et route |
| `src/app/core/config.ts`, `navigation.ts`, `navigation-labels.ts`, `provenance.ts` | Configuration, navigation multilingue et version |
| `src/app/features/command/command.component.ts`, `dashboard/dashboard.component.html`, `voice/voice.service.ts`, `settings/integrations.component.ts` | Accueil, préférences, accès vocal et documentation du connecteur |
| `src/app/features/cosmic/lab.ts`, `cosmic/studio.component.ts`, `cosmic/studio.component.html`, `graph/graph.component.ts`, `simulation/pool.ts` | Provenance, réutilisation de scénarios, accès par objet, remontée des erreurs |
| `src/app/features/federation/federation.component.ts`, `server/federation.mjs`, `server/federation.sql` | Partage volontaire et autorisations |
| `docs/LUNARIS-9.md` | Nouveau rapport d’architecture, méthodes et limites |

## Statut et suites

Le code local est écrit. L’inspection a été strictement statique, sans compilation, vérification automatisée, test, serveur ou installation. Aucun nouveau module n’est certifié opérationnel en exécution. L’interface de partage est préparée, la fédération reste à provisionner. Les simulations pédagogiques et modèles simplifiés gardent les limites du registre.

Restent à mener indépendamment la validation des parcours et calculs, la vérification de compatibilité Angular et des anciennes vues, la comparaison à des références numériques, la revue d’accès avant déploiement et la qualification du matériel d’observation. Le suivi durable multi-utilisateur des workflows, la reproduction indépendante attestée, l’inférence statistique multidimensionnelle, le raisonnement scientifique autonome général et la commande de matériel ne sont pas implémentés.
