# Lunaris 4.0 · The Universe Intelligence Platform

**Beyond the Known Universe**  
Rapport de livraison · 18 décembre 2026

## Portée de cette livraison

Le projet Angular existant a été modifié en place. Les mentions « local » et « réseau » ci-dessous décrivent les chemins d’exécution présents dans les sources. **Aucune compilation, aucun test, aucun serveur ni aucune vérification automatisée n’ont été lancés pour cette version.** L’exécution, les performances et le rendu visuel restent à confirmer. Les acquisitions documentaires et les extraits de catalogues proviennent de sources publiques.

## Architecture

- Angular 22 et TypeScript strict restent le socle. La navigation comporte 27 entrées, dont sept nouvelles vues chargées à la demande. Le globe Cesium conserve sa route immersive distincte. Les calculs astronomiques, cartes, localisation, horloge, planificateur, météo, notifications, carnet et préférences de la version précédente sont conservés.
- Les composants autonomes rendent les données et délèguent les calculs aux moteurs spécialisés. Les signaux Angular propagent les sélections et les résultats. `ResearchState` partage les favoris, le dernier titre de réponse et le résumé du dernier rapport. `StellarCatalog` mutualise l’asset stellaire. Le catalogue NASA et les flux de missions sont partagés en mémoire. Le moteur 3D du concepteur est importé séparément.
- `ScientificRecord<T>` et `ScientificResult<T>` décrivent provenance, instant, unité, nature, précision, observation et récupération quand connues. Le second impose méthode, incertitude et disponibilité. Les modèles spécialisés conservent les champs métiers, par exemple les bornes des passages JPL ou les dates des publications. Le type commun est utilisé pour le bilan thermique, la durée simulée et le rapport statistique. Toutes les anciennes données ne possèdent pas des métadonnées complètes.
- Le serveur conserve des gestionnaires compatibles Fetch dans un monolithe modulaire. Le point d’entrée existant [createLunarisApi](../server/lunaris.mjs) délègue les flux et l’assistant. Les fichiers fournis ne démarrent aucun service. Il n’y a aucune nouvelle dépendance npm, aucun changement du manifeste ou du fichier de verrouillage.

## Modules et composants

| Entrée | Composants et logique | Ce que permet le code livré | Limites |
|---|---|---|---|
| `/` | DashboardComponent, ResearchOverviewComponent, DiscoveriesFeed | Éphémérides, événements, Kp, créneau recommandé, publications récentes, lancements à la demande, favoris, dernière activité | Publications triées par mois de publication, lancement prévisionnel. Les dates de réception locale peuvent suivre celle de la passerelle. |
| `/assistant` | AssistantComponent, UniversalIntelligenceOrchestrator, AiAgentRegistry, ToolExecutionManager | Routage et synthèse multi-outils avec références, accès au graphe, catalogue, Kp chargé, missions et analyse courante. Entrée et lecture vocales existantes | Sélection déterministe par mots-clés français. L’agent peut demander un identifiant ou signaler une absence de données. Aucun modèle distant connecté par défaut. |
| `/connaissances` | GraphComponent, RelationshipsComponent, CosmicEntityService, CosmicRelationshipService, LocalGraph | Recherche par type ou texte, fiche, favoris, navigation par relations documentées et liens vers les autres vues | 60 premiers résultats par recherche. Schéma de voisinage direct limité à neuf nœuds, liste des liens sous le dessin. Certains objets ne possèdent aucun lien documenté. |
| `/espace-profond` | DeepSpaceComponent, DeepSpaceCatalog, SurveyComponent, StellarCatalog | Carte équatoriale, recherche, comparaison, séparation angulaire, hauteur théorique, deux champs optiques et accès au graphe | 27 entrées documentaires complétées par le catalogue stellaire embarqué. Galerie et archives externes accessibles en réseau. |
| `/exoplanetes` | ExoplanetsComponent, LabComponent, ExoplanetsService, HabitabilityAnalysisEngine | Comparaison terrestre, systèmes, chronologie, albédo réglable, flux et équilibre, zone conservatrice et indices atmosphériques | 35 planètes dans l’extrait. Le catalogue complet se charge sur demande et reste en mémoire. Indices atmosphériques documentés pour trois planètes seulement. |
| `/decouverte` | DiscoveryComponent, SeriesComponent, DiscoveryEngine, DataQualityEngine, TimeSeriesAnalyzer, AnomalyDetectionService, ResearchHypothesisManager, DiscoveryReportGenerator | Import CSV, série NOAA, contrôle des entrées, visualisation, mesures atypiques, comparaison, hypothèse et export JSON | Statistiques descriptives. Aucun transit ni aucune découverte confirmée. Rapport et référence en mémoire jusqu’à effacement ou rechargement. |
| `/chronologie` | TimelineComponent, UniverseHistoryEngine | Navigation entre neuf époques, récits, degré d’établissement, liens scientifiques et vues associées | Intervalles non proportionnels. Frise pédagogique indépendante de la date locale. |
| `/conception` | DesignerComponent, TrajectoryComponent, OrbitalTransferEngine, LaunchWindowCalculator, createRenderer | Huit planètes, trois alignements, ellipse, curseur de vol, temps, Δv, trois dimensions avec commandes orbitales ou projection SVG, comparaison de quatre scénarios | Modèle simplifié orienté vers l’enseignement. Scénarios propres à la vue. Aucune utilisation opérationnelle pour le vol. |
| `/defense` | DefenseComponent, NearEarthObjectsService, adaptateur CNEOS | Calendrier filtrable, historique, diamètres, vitesses, distances, projection orbitale ESA, liens vers SBDB et évaluations de risque. Flux JPL via serveur optionnel | Archive datée, aucune alerte ou probabilité calculée. Orbites tracées pour la sélection ESA, incertitudes numériques issues de JPL si fournies. |
| `/communaute` | CommunityComponent, ProgramsComponent, Programs, JournalService existant | Profil, carnet photo, objectifs datés par site et fuseau, inventaire, favoris, lien au planificateur et export du programme | Données du navigateur. Pas de compte ni d’équipement connecté. |
| `/participer` | CitizenComponent, Contributions, SurveyComponent | Classer les images DSS2 des galaxies du catalogue, documenter un avis, échanger des exports, comparer les réponses par champ, suivre l’historique | Aucune soumission publique automatique. Tous les avis locaux ou importés sont non vérifiés. |

La navigation propose un filtre par libellé local, nom anglais et chemin. Les libellés du menu sont adaptés au français, à l’anglais et à l’arabe. Les nouveaux textes scientifiques restent en français. Les vues existantes de planétarium, ciel, satellites, météo spatiale et réglages conservent leurs adresses.

## Méthodes, données et limites

### Assistant et connaissances

Les agents Solar, Lunar, Planetary, Deep Space, Exoplanet, Space Weather, Mission, Observation et Discovery interrogent des outils locaux. Le gestionnaire sélectionne les agents, isole leurs erreurs et assemble les références par URL. `ScientificContextEngine` donne les conditions locales. `KnowledgeRetrievalEngine`, `SourceAttributionEngine`, `ConversationContextManager` et `ScientificResponseGenerator` reprennent les responsabilités des services 3.0 avec des alias de compatibilité. L’historique conserve au plus 40 échanges dans l’onglet.

Le graphe construit des relations orientées issues des [rayons planétaires JPL](https://ssd.jpl.nasa.gov/planets/phys_par.html), des [satellites](https://ssd.jpl.nasa.gov/sats/phys_par/), du catalogue exoplanétaire, des fiches NASA de missions et des notices Hubble sur [M 1](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-1/), [M 32](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-32/), [M 110](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-110/) et [M 51](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51/). Les libellés servent de clés locales. Il faudra des identifiants pérennes et un rapprochement des alias pour fusionner de grands catalogues.

### Ciel profond

Les 22 lignes du catalogue [OpenNGC de Mattia Verga](https://github.com/mattiaverga/OpenNGC) ont été sélectionnées le 18 décembre 2026. Les positions sexagésimales sont converties en degrés, les classes traduites et les désignations Messier développées. Cette adaptation des données est distribuée sous [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Les cinq autres fiches citent directement [Chandra](https://chandra.harvard.edu/photo/) et [SIMBAD, CDS Strasbourg](https://simbad.cds.unistra.fr/simbad/). L’interrogation groupée de SIMBAD était indisponible lors de la collecte. Les étoiles additionnelles proviennent de l’asset existant [D3-Celestial, Olaf Frohn](https://github.com/ofrohn/d3-celestial/tree/master/data), avec sa [licence](../src/app/features/sky/catalog/LICENSE.txt). La date individuelle d’observation n’est pas connue.

[Astronomy Engine](https://github.com/cosinekitty/astronomy/tree/master/source/js) transforme les directions J2000 vers l’équateur de date puis l’horizon local. La hauteur géométrique ignore le mouvement propre, la réfraction et les obstacles. Les positions Chandra sont des centres de champs. Une position projetée ne garantit aucune détection. Les champs [DSS2 couleur](https://alasky.cds.unistra.fr/MocServer/query?ID=CDS%2FP%2FDSS2%2Fcolor&fmt=html&get=record) viennent de [HiPS2FITS](https://alasky.cds.unistra.fr/hips-image-services/hips2fits), STScI et CDS, CNRS / Unistra. Les plaques peuvent dater d’époques différentes. Le lien [Gaia ESA](https://gea.esac.esa.int/archive/) exécute à la demande une requête TAP DR3 de rayon 0,05° et 50 lignes maximum. Les images et téléchargements sont soumis à la disponibilité des fournisseurs.

### Exoplanètes

L’extrait du [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html), exploité par Caltech/IPAC pour la NASA, conserve les valeurs composites, données absentes, indicateurs de limite et écarts disponibles. Voir les [modalités de citation de l’archive](https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html). La requête d’origine est reproduite ci-dessous. Les hôtes demandés ne disposent pas nécessairement tous de lignes dans cette table.

```sql
select pl_name,hostname,pl_bmasse,pl_bmasselim,pl_bmassprov,pl_rade,pl_radelim,sy_dist,pl_orbper,pl_orbsmax,discoverymethod,disc_year,st_teff,st_lum,pl_insol,pl_eqt,pl_insolerr1,pl_insolerr2,pl_radeerr1,pl_radeerr2,pl_bmasseerr1,pl_bmasseerr2,pl_orbpererr1,pl_orbpererr2,pl_insollim,st_tefflim,st_lumlim,pl_orbsmaxlim,disc_pubdate from pscomppars where hostname in ('TRAPPIST-1','Kepler-90','Proxima Cen','51 Peg','Kepler-11','HD 209458','TOI-700','Kepler-186','Kepler-62','HR 8799')
```

Le tableau de bord garde six entrées de repli, dont trois sont présentées. La date de publication peut différer de l’année de découverte. La requête de mise à jour est la suivante.

```sql
select top 6 pl_name,hostname,discoverymethod,disc_year,disc_pubdate from pscomppars where disc_pubdate is not null order by disc_pubdate desc,pl_name
```

L’équilibre radiatif utilise environ 278,3 × [S × (1 − A)]^¼ K avec redistribution uniforme et albédo de Bond A. S est le flux reçu en unités terrestres ou, si possible, 10^st_lum / a² pour un demi-grand axe a en ua. L’intervalle de température ne propage que les écarts fournis sur le flux. Le modèle de [Kopparapu et al. 2014, tableau 1](https://arxiv.org/abs/1404.5292) emploie les bornes d’emballement et d’effet de serre maximal à une masse terrestre, entre 2 600 et 7 200 K. Il suppose une étoile de séquence principale sans en contrôler la classe. Les indicateurs ne mesurent pas la température de surface et ne prouvent aucune présence d’eau ou de vie. Les encadrés atmosphériques citent [TRAPPIST-1 b](https://science.nasa.gov/universe/exoplanets/webb-measures-the-temperature-of-a-trappist-1-exoplanet/), [TRAPPIST-1 c](https://science.nasa.gov/missions/webb/webb-rules-out-thick-carbon-dioxide-atmosphere-for-rocky-exoplanet/) et [HD 209458 b](https://science.nasa.gov/missions/hubble/hubble-makes-first-direct-measurements-of-atmosphere-on-world-around-another-star/).

### Analyse des séries

Le format CSV simple accepte les en-têtes `time,flux` ou `time,flux,sigma`, des instants ISO 8601 en UTC terminés par Z, un flux relatif positif et, si présente, une incertitude positive dans la même unité. Le séparateur est la virgule et le point sert de séparateur décimal. Les fichiers sont limités à 2 Mio et 20 000 points valides, avec un minimum de cinq points distincts. Le tri conserve la première mesure d’un instant dupliqué. Le code signale les inversions, rejets, doublons et écarts dépassant trois pas médians. Pour [Kp NOAA](https://www.swpc.noaa.gov/products/planetary-k-index), ces indicateurs portent sur les points déjà filtrés par le service de météo spatiale.

Le [Z modifié du NIST](https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm) utilise 0,6745 × (x − médiane) / MAD. Un score absolu dépassant 3,5 déclenche un classement exploratoire. Une MAD nulle suspend ce classement. Les barres d’erreur individuelles sont conservées, sans pondération ni modèle du bruit. Pas de correction de tendance, d’échantillonnage ou de corrélations. Les compteurs et l’écart entre médianes ne représentent pas une significativité statistique. Le rapport JSON contient les points acceptés, les dates en millisecondes UTC, les résultats, les limites, les pistes de recherche et la référence éventuelle.

### Temps et trajectoires

La chronologie synthétise les dossiers NASA sur [l’Univers](https://science.nasa.gov/universe/overview/), [le Soleil](https://science.nasa.gov/sun/facts/) et [la Terre](https://science.nasa.gov/earth/facts/). Les durées sont arrondies et les étapes distinguent observations interprétées, reconstitutions, modèles et projections.

Le concepteur initialise les longitudes héliocentriques avec Astronomy Engine entre 1800 et 2050, puis utilise les [axes J2000 du JPL](https://ssd.jpl.nasa.gov/planets/approx_pos.html) et des mouvements circulaires uniformes. La Terre est approchée par l’axe du barycentre Terre-Lune. La période en jours est approchée par 365,2568983 × a^1,5 pour a en ua. Le temps de transfert correspond à une demi-période de l’ellipse tangente. La phase requise de la destination vaut π − n₂ × durée, modulo 2π. Les alignements suivants résultent du mouvement relatif moyen. L’anomalie excentrique est calculée par dichotomie pour positionner la sonde au temps choisi. Le Δv résume deux impulsions héliocentriques. Les excentricités des planètes, changements de plan, manœuvres locales, perturbations et contraintes de lancement sont ignorés. Les dates ont une erreur non bornée. Voir [NASA, trajectoires](https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/).

### Approches et risque

L’archive locale combine les 18 premières entrées de chacun des fichiers `esa_recent_close_app` et `esa_upcoming_close_app` du [NEOCC de l’ESA](https://neo.ssa.esa.int/computer-access), mise à jour du 18 décembre 2026 à 11 h 52 UTC. Les éléments de `neo_kc.cat` servent à projeter l’ellipse osculatrice sur l’écliptique J2000, avec époque MJD par objet. Le cercle de 1 ua est un repère. Les diamètres marqués par l’ESA sont estimés. La fiche de C/2022 E3 combine la [date NASA APOD](https://science.nasa.gov/image-article/apod-2023-february-3-polaris-and-the-trail-of-comet-ztf/) et une [distance prévisionnelle arrondie](https://science.nasa.gov/resource/whats-up-january-2023-skywatching-tips-from-nasa/). Ces entrées ne constituent pas un suivi continu.

L’adaptateur [JPL CAD 1.5](https://ssd-api.jpl.nasa.gov/doc/cad.html) donne, quand disponibles, la solution orbitale, les bornes de distance et l’incertitude temporelle à trois sigma, le diamètre et son écart à un sigma. Les dates du flux sont en TDB. Le filtre historique compare les jours civils à la date UTC. L’application pointe vers [SBDB](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html), [Sentry](https://cneos.jpl.nasa.gov/sentry/) et [l’ESA](https://neo.ssa.esa.int/risk-list) pour les informations officielles. Elle ne déduit aucun risque à partir de la proximité.

### Participation et confidentialité

Le carnet utilise la base IndexedDB existante. Les favoris, instruments, programmes et classifications locales passent par le stockage du navigateur. Le profil reste local. Les liens vers [Galaxy Zoo](https://www.zooniverse.org/projects/zookeeper/galaxy-zoo) et [Planet Hunters TESS](https://science.nasa.gov/citizen-science/planet-hunters-tess/) ouvrent ces projets externes sans transmission d’avis.

Une classification conserve identifiant, pseudonyme, champ et échelle via l’URL de l’image, heure de chargement, heure de saisie, méthode, réponse et commentaire. Les dates ne décrivent pas la prise de vue des plaques. L’échange JSON local contrôle le format et les champs connus, écarte les identifiants en double et ignore toute prétention de validation. Les avis externes ne sont pas persistés. Aucune identité ni indépendance des évaluateurs ne peut être garantie par ce processus.

## Configuration, infrastructure et travail restant

| Fonction | Présent dans les sources | Besoin externe ou étape restante |
|---|---|---|
| Application locale | Éphémérides, graphe, extraits, analyses, frise, simulation, carnet | Aucune nouvelle clé. Accès réseau requis pour les images, les téléchargements et les flux distants. WebGL pour la 3D du concepteur. |
| Passerelle scientifique | Liste fermée de flux, cache en mémoire, regroupement des requêtes, délai maximal, taille limitée, journal de statut et de durée | Déployer le gestionnaire Fetch sous la même origine et définir `config.gateway` sur `/api/science`. Prévoir des quotas à l’entrée et un journal fourni par l’hôte. Par défaut le paramètre est nul. |
| JPL | Deux flux CAD, file séquentielle, cache six heures, pause de quinze minutes après échec, contrôle de version | Fournir `LUNARIS_JPL_CONTACT` côté serveur avec une adresse de contact valide. Aucune clé JPL. Mutualiser la file si plusieurs processus servent l’application. Respecter les [conditions du JPL](https://ssd-api.jpl.nasa.gov/doc/). |
| Assistant distant | Proxy et recherche documentaire existants, activation explicite par l’utilisateur pour les demandes sans réponse locale | Héberger `/api/assistant`, définir `config.assistant`, fournir `authenticate`, `consumeQuota`, le corpus et les variables serveur `LUNARIS_ORIGIN`, `LUNARIS_AI_URL`, `LUNARIS_AI_MODEL`, `LUNARIS_AI_TOKEN`. Le jeton du fournisseur reste sur le serveur. Aucun appel au modèle pendant cette livraison. |
| Graphe distant | Contrat GraphAdapter, jeton GRAPH et implémentation locale | Un adaptateur peut exposer un instantané réactif reçu d’un serveur. Neo4j n’est ni installé ni connecté. |
| Observatoire personnel | Contrats TelescopeAdapter et ProgramSync, jetons TELESCOPE et PROGRAM_SYNC | Intégrer pilotes, consentement, authentification, gestion de versions et synchronisation. Aucun pilotage matériel. |
| Validation scientifique | Contrat ReviewGateway et règle serveur createScientificReview pour l’autorisation, le refus de l’autoévaluation, la provenance et l’audit transactionnel | Aucun point HTTP de validation branché. Il manque comptes, rôles, référentiel transactionnel, dépôt, revue et restitution authentifiée des décisions. |

Un déploiement partagé pourrait utiliser PostgreSQL pour les comptes, autorisations, programmes, contributions et traces d’audit. PostGIS deviendrait pertinent pour les requêtes spatiales sur des sites réels. Neo4j serait à évaluer si les traversées multi-niveaux prennent de l’ampleur. Redis pourrait mutualiser quotas, files et cache entre instances. Des calculs lourds ou une photométrie étalonnée pourraient justifier un traitement Python avec Astropy, NumPy et SciPy. NestJS et WebSockets restent facultatifs. Aucun de ces services n’a été ajouté.

Le travail restant comprend la compilation Angular, les essais fonctionnels et visuels, la validation scientifique sur jeux de référence, l’évaluation des quotas et des erreurs réseau en déploiement et les intégrations serveur ci-dessus. Les sources de la version 4.0 n’ont fait l’objet que d’une lecture manuelle.

## Fichiers

### 25 fichiers existants modifiés

- [server/science-gateway.mjs](../server/science-gateway.mjs)
- [src/app/app.component.html](../src/app/app.component.html)
- [src/app/app.component.ts](../src/app/app.component.ts)
- [src/app/core/config.ts](../src/app/core/config.ts)
- [src/app/core/navigation-labels.ts](../src/app/core/navigation-labels.ts)
- [src/app/core/navigation.ts](../src/app/core/navigation.ts)
- [src/app/core/science-data.ts](../src/app/core/science-data.ts)
- [src/app/features/assistant/assistant.component.ts](../src/app/features/assistant/assistant.component.ts)
- [src/app/features/assistant/assistant.service.ts](../src/app/features/assistant/assistant.service.ts)
- [src/app/features/assistant/intelligence.ts](../src/app/features/assistant/intelligence.ts)
- [src/app/features/community/community.component.ts](../src/app/features/community/community.component.ts)
- [src/app/features/dashboard/dashboard.component.css](../src/app/features/dashboard/dashboard.component.css)
- [src/app/features/dashboard/dashboard.component.html](../src/app/features/dashboard/dashboard.component.html)
- [src/app/features/dashboard/dashboard.component.ts](../src/app/features/dashboard/dashboard.component.ts)
- [src/app/features/exoplanets/exoplanets.component.ts](../src/app/features/exoplanets/exoplanets.component.ts)
- [src/app/features/exoplanets/exoplanets.service.ts](../src/app/features/exoplanets/exoplanets.service.ts)
- [src/app/features/exoplanets/snapshot.ts](../src/app/features/exoplanets/snapshot.ts)
- [src/app/features/missions/missions.component.ts](../src/app/features/missions/missions.component.ts)
- [src/app/features/missions/missions.service.ts](../src/app/features/missions/missions.service.ts)
- [src/app/features/sky/sky.service.ts](../src/app/features/sky/sky.service.ts)
- [src/app/features/voice/voice.service.ts](../src/app/features/voice/voice.service.ts)
- [src/app/routes.ts](../src/app/routes.ts)
- [src/app/shell.css](../src/app/shell.css)
- [src/index.html](../src/index.html)
- [src/styles.css](../src/styles.css)

### 32 fichiers créés, rapport inclus

- [server/cneos.mjs](../server/cneos.mjs)
- [server/scientific-review.mjs](../server/scientific-review.mjs)
- [src/app/core/research-state.ts](../src/app/core/research-state.ts)
- [src/app/core/stellar-catalog.ts](../src/app/core/stellar-catalog.ts)
- [src/app/features/assistant/agents.ts](../src/app/features/assistant/agents.ts)
- [src/app/features/citizen/citizen.component.ts](../src/app/features/citizen/citizen.component.ts)
- [src/app/features/citizen/contributions.ts](../src/app/features/citizen/contributions.ts)
- [src/app/features/community/programs.component.ts](../src/app/features/community/programs.component.ts)
- [src/app/features/community/programs.ts](../src/app/features/community/programs.ts)
- [src/app/features/dashboard/research-overview.component.ts](../src/app/features/dashboard/research-overview.component.ts)
- [src/app/features/deep-space/catalog.ts](../src/app/features/deep-space/catalog.ts)
- [src/app/features/deep-space/deep-space.component.ts](../src/app/features/deep-space/deep-space.component.ts)
- [src/app/features/deep-space/objects.ts](../src/app/features/deep-space/objects.ts)
- [src/app/features/deep-space/survey.component.ts](../src/app/features/deep-space/survey.component.ts)
- [src/app/features/defense/defense.component.ts](../src/app/features/defense/defense.component.ts)
- [src/app/features/defense/esa.ts](../src/app/features/defense/esa.ts)
- [src/app/features/defense/near-earth.service.ts](../src/app/features/defense/near-earth.service.ts)
- [src/app/features/designer/designer.component.ts](../src/app/features/designer/designer.component.ts)
- [src/app/features/designer/renderer.ts](../src/app/features/designer/renderer.ts)
- [src/app/features/designer/trajectory.component.ts](../src/app/features/designer/trajectory.component.ts)
- [src/app/features/designer/transfer.ts](../src/app/features/designer/transfer.ts)
- [src/app/features/discovery/analysis.ts](../src/app/features/discovery/analysis.ts)
- [src/app/features/discovery/discovery.component.ts](../src/app/features/discovery/discovery.component.ts)
- [src/app/features/discovery/series.component.ts](../src/app/features/discovery/series.component.ts)
- [src/app/features/exoplanets/habitability.ts](../src/app/features/exoplanets/habitability.ts)
- [src/app/features/exoplanets/lab.component.ts](../src/app/features/exoplanets/lab.component.ts)
- [src/app/features/graph/cosmic-graph.ts](../src/app/features/graph/cosmic-graph.ts)
- [src/app/features/graph/graph.component.ts](../src/app/features/graph/graph.component.ts)
- [src/app/features/graph/relationships.component.ts](../src/app/features/graph/relationships.component.ts)
- [src/app/features/timeline/history.ts](../src/app/features/timeline/history.ts)
- [src/app/features/timeline/timeline.component.ts](../src/app/features/timeline/timeline.component.ts)
- [docs/LUNARIS-4.md](../docs/LUNARIS-4.md)
