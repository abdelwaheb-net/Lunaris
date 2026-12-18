# Lunaris 3.0 · Beyond Observation

**Intelligent Space Observatory** — Évolution du [socle 2.0](LUNARIS-2.md). Cette note décrit le code et les intégrations à configurer. Aucune compilation, installation, exécution du serveur ou suite de tests n’a été lancée pour cette évolution.

## Architecture et parcours

Le routeur Angular charge les écrans à la demande. Le tableau des titres, icônes et chemins se trouve dans `core/navigation.ts`. Le fichier `routes.ts` associe les chemins aux imports. Les vingt entrées de navigation conservent les anciennes URL et la vue Cesium possède toujours sa route immersive séparée. `AppComponent` se limite à la navigation, la barre de contrôle, les notifications et la carte en direct. Les services fournis par un écran sont libérés avec la vue. Les préférences et le contexte commun restent partagés.

| Parcours | Évolution et composants |
| --- | --- |
| `/` | Command Center, raccourcis et accès direct à la planification. Les vues historiques du tableau de bord sont conservées. |
| `/assistant` | Orchestration des questions, calculs, historique en mémoire, références, rapport local exportable en texte et lecture vocale. |
| `/planetarium` | ThreeSceneComponent, BodyPanelComponent et SimulationTimeController complètent PlanetariumService. La projection SVG reste disponible. |
| `/conditions` | ConditionsComponent présente le score, les échantillons les mieux classés et les créneaux exportables au format iCalendar. |
| `/jumeau` | TwinComponent et TwinService rapprochent plusieurs sources et distinguent leurs temporalités. |
| `/missions` | MissionsComponent et MissionControlService affichent des fiches documentaires, les lancements prévisionnels et des actualités. |
| `/exoplanetes` | ExoplanetsComponent et ExoplanetsService proposent recherche, filtres, catalogue local ou distant, comparaison et schéma des systèmes. |
| `/evenements` | EventsComponent, EventDetectionService et EventVisibilityCalculator alimentent un calendrier glissant de 31 jours. |
| `/communaute` | CommunityComponent et JournalService gèrent un carnet privé, des photos, des favoris, des brouillons et des défis locaux. |
| `/photo` | FramingComponent et ImageAnalysisComponent ajoutent cadrage, sélection des créneaux et histogramme local. |
| `/eclipses`, `/satellites`, `/sites`, `/alertes` | Mutualisation de la simulation EclipseDiagramComponent, du calcul OrbitalTrack, des mesures photométriques et des rappels personnalisés. |
| `/ciel`, `/lune`, `/systeme`, `/meteo`, `/academie`, `/reglages`, `/observatoire` | Fonctions 2.0 conservées. VoiceComponent est accessible dans l’en-tête hors mode immersif. |

### Dépendances

Le manifeste déclare `three` et `@types/three` en version 0.187.0. Le projet utilise TypeScript 6 et ses déclarations DOM WebGPU. Les [types Three.js récents](https://github.com/DefinitelyTyped/DefinitelyTyped/discussions/74856) évitent la double déclaration des types WebGPU des anciennes versions. Le verrou npm local est mis à jour à partir du registre et reste exclu de Git. Les paquets doivent être installés avant compilation. La solution de repli SVG gère les problèmes de rendu à l’exécution. Elle ne dispense pas de résoudre les imports lors de la compilation. Le verrou pnpm historique n’a pas été régénéré.

## Calculs, limites et sources

### Intelligence

`AstronomyAiOrchestrator` reçoit la demande en français et interroge `AstronomicalToolRegistry`. Les outils s’appuient sur `ScientificContextEngine`, `LocationContextService` et les services de Lunaris 2.0. `AstronomyKnowledgeBase` recherche des thèmes dans de courtes fiches locales. `ConversationManager` conserve les 40 derniers échanges dans la session et le dernier nom de planète reconnu. `SourceAttributionService` et `ResponseFormatter` associent références et résultats. Le moteur local utilise des règles linguistiques et des calculs déterministes. Sa couverture est limitée.

Le rapport assemble Soleil, Lune, éclipses, visibilité et indice de la cible active dans le planificateur. Une question sans réponse locale peut être transmise à un fournisseur seulement après configuration et accord explicite. Les réponses générées doivent être vérifiées. L’historique complet, les photos et les coordonnées précises ne sont pas transmis au modèle par l’application.

### Simulation et photographie

Le moteur calcule les vecteurs J2000 avec [Astronomy Engine](https://github.com/cosinekitty/astronomy/tree/master/source/js) puis les transforme dans le repère écliptique. Le rendu [Three.js](https://threejs.org/docs/pages/OrbitControls.html) et les contrôleurs de caméra et de temps restent distincts des calculs. La scène utilise les étoiles du catalogue [D3-Celestial](../src/app/features/sky/catalog/LICENSE.txt). Les étiquettes évitent les superpositions proches. En cas d’indisponibilité de WebGL, le rendu SVG utilise le mode pédagogique.

- Le mode pédagogique comprime les distances au Soleil et agrandit les rayons et les séparations des lunes. Le mode scientifique emploie une même conversion pour toutes les dimensions et positions, 11 unités de scène par unité astronomique. Utiliser le suivi pour approcher les corps très petits. Les marqueurs, les matériaux et les anneaux sont schématiques.
- Le comparateur utilise les rayons moyens des [planètes](https://ssd.jpl.nasa.gov/planets/phys_par.html), des [satellites](https://ssd.jpl.nasa.gov/sats/phys_par/) et le rayon solaire nominal de [l’UAI](https://www.iau.org/static/resolutions/IAU2015_English.pdf). Les trajectoires planétaires sont des polylignes échantillonnées et les positions affichées sont recalculées pour l’instant demandé.
- Le curseur des éclipses partage le diagramme géométrique de la vue spécialisée. Il synchronise les positions du simulateur. La projection locale et les ombres lunaires restent des approximations selon les limites du moteur 2.0.
- Le cadrage donne le champ d’une optique rectilinéaire, 2 × arctan(dimension du capteur / 2f), avec un capteur 36 × 24 mm divisé par le facteur de recadrage. Le diamètre angulaire est déduit de la distance topocentrique et du rayon moyen. Le dessin est centré, sans rotation de champ ni bordure d’anneaux.
- `LocalImageAnalyzer` se conforme au contrat `ImageAnalyzer`. Les formats acceptés sont JPEG, PNG et WebP, jusqu’à 25 Mio. L’aperçu de 900 pixels au plus sert à calculer 64 classes de luminosité et des pourcentages de saturation. Il ne s’agit ni d’une photométrie calibrée ni d’une identification par IA. Les fichiers restent dans le navigateur.

### Qualité du ciel et jumeau numérique

`VisibilityCalculator` calcule les échantillons des prochaines 24 heures toutes les dix minutes. Il filtre le Soleil selon sa hauteur géométrique et la cible selon sa hauteur apparente. `SkyForecastService` ne sollicite les [prévisions Open-Meteo](https://open-meteo.com/en/docs) qu’à la demande et transmet les coordonnées arrondies à quatre décimales. Le point météo le plus proche doit être à moins de 30 minutes ou exactement à cette limite. L’humidité et la visibilité renseignent la décision sans prétendre mesurer la turbulence.

`ObservationQualityEngine` calcule une moyenne simple des critères disponibles sur 100. La hauteur de la cible utilise son sinus borné entre 0 et 1. Pour les cibles autres que la Lune, la pénalité lunaire multiplie la fraction éclairée par le sinus positif de la hauteur de la Lune. La part dégagée vaut 1 moins la fraction de nuages. Si une mesure de luminance existe à ±1 h, l’indice de noirceur est interpolé entre 18 et 22 mag/arcsec² puis borné. Ces deux bornes sont des réglages heuristiques du score. Le score ne représente aucune probabilité mesurée. Les données manquantes sont omises. Comparer en priorité des échantillons ayant les mêmes critères. `ObservationPlanner` regroupe les échantillons consécutifs, indique le meilleur et explicite le critère le moins favorable.

Le jumeau calcule la frontière du jour, les points sous-solaires et sous-lunaires et les événements de la journée. Les positions SGP4 reposent sur les éléments [CelesTrak](https://celestrak.org/NORAD/documentation/gp-data-formats.php) et sont limitées à ±7 jours autour de l’époque de ces éléments. Le Kp dépend de l’intervalle publié par la [NOAA](https://services.swpc.noaa.gov/products/). La couche [OVATION](https://www.swpc.noaa.gov/products/aurora-30-minute-forecast) est une prévision échantillonnée, horodatée séparément du reste de la carte. Elle est masquée hors échéance à ±15 min en position manuelle. Le mode actuel admet la prochaine prévision dans les deux heures. Aucun historique de relevés absent du fournisseur n’est reconstitué.

### Missions et exoplanètes

Les fiches NASA sont une sélection éditoriale datée du 18 décembre 2026. Les liens directs accompagnent [Voyager 1](https://science.nasa.gov/mission/voyager/voyager-1/), [LRO](https://science.nasa.gov/mission/lro/), [Juno](https://science.nasa.gov/mission/juno/), [Perseverance](https://science.nasa.gov/mission/mars-2020-perseverance/) et [Europa Clipper](https://science.nasa.gov/mission/europa-clipper/). [Launch Library 2](https://ll.thespacedevs.com/docs/) fournit les prochains lancements et [Spaceflight News API](https://api.spaceflightnewsapi.net/v4/docs/) les actualités. Les fenêtres de lancement peuvent changer.

La sélection locale de 35 exoplanètes dans neuf systèmes a été extraite le 18 décembre 2026 de [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html). La requête de référence suit les [définitions PSCompPars](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html).

```sql
SELECT pl_name, hostname, pl_bmasse, pl_bmasselim, pl_bmassprov,
       pl_rade, pl_radelim, sy_dist, pl_orbper, pl_orbsmax, discoverymethod, disc_year
FROM pscomppars
WHERE hostname IN ('TRAPPIST-1','Kepler-90','Proxima Cen','51 Peg','Kepler-11',
                   'HD 209458','TOI-700','Kepler-186','Kepler-62','HR 8799')
```

Le téléchargement à la demande omet le filtre des étoiles. Le catalogue composite mélange des publications et des estimations. Les bornes, champs inconnus, unités terrestres et masses minimales sont distingués. L’année est celle de la découverte. Le schéma utilise les demi-grands axes connus et des angles illustratifs sans prétendre situer les planètes à la date courante.

### Calendrier et alertes

Le calendrier parcourt 31 jours civils dans le fuseau actif. Les phases et les levers ou couchers utilisent les recherches d’Astronomy Engine. Les conjonctions et oppositions sont détectées par changements de signe des différences de longitude écliptique géocentrique sur une grille de douze heures, puis affinées par dichotomie. L’algorithme peut manquer des tangences ou deux croisements dans le même pas. Les candidates à une occultation lunaire utilisent une recherche locale de séparation minimale à ±5 h autour des rapprochements avec les planètes. Elles ne constituent pas une prédiction de contact certifiée. La visibilité est géométrique et ne tient pas compte des obstacles ou des nuages.

Neuf pics d’essaims de 2027 proviennent du [calendrier de l’International Meteor Organization](https://www.imo.net/files/data/calendar/cal2027.pdf). Les prévisions mondiales ne sont pas répétées automatiquement d’une année sur l’autre. Un flux `config.meteors` peut les remplacer lorsque les alertes météoriques sont activées. Les rappels individuels restent liés aux coordonnées du lieu et au délai configuré. Ils supposent une page active.

## Vie privée et services à déployer

- **Voix** — `VoiceService` utilise les API de [reconnaissance](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) et de synthèse du navigateur. Le micro exige un geste volontaire et un contexte sécurisé. Le navigateur peut transmettre l’audio à son fournisseur. Les commandes locales pilotent la navigation et le simulateur. La saisie clavier reste disponible.
- **Carnet** — IndexedDB conserve les entrées et les copies JPEG redimensionnées. Le pseudonyme et les intérêts utilisent le stockage local. Les données restent accessibles aux utilisateurs du même profil de navigateur. Le partage explicite transmet seulement le sujet et le texte via la feuille de partage du système ou un téléchargement. Vérifier que le texte ne révèle pas de donnée sensible. Les groupes, les publications en ligne et les comptes ne sont pas activés.
- **API** — `createLunarisApi` dans `server/lunaris.mjs` retourne un gestionnaire Fetch sans ouvrir de port. Le monolithe modulaire conserve les frontières entre la passerelle de lecture scientifique, la récupération documentaire et le proxy IA. Héberger ce gestionnaire sous HTTPS sur la même origine. Le serveur hôte fournit les limites de débit et de taille, les délais réseau, la politique de journalisation et les contrôles d’accès. Aucun secret dans les ressources Angular.
- **Flux publics** — Par défaut le client contacte directement les quatre sources. Si CORS ou les quotas posent problème, déployer `server/science-gateway.mjs` puis renseigner `config.gateway` avec `/api/science`. Les chemins autorisés se terminent par `exoplanets`, `launches`, `news` ou `aurora`. Cache en mémoire de 24 h, 30 min, 15 min et 5 min respectivement. Le serveur regroupe les demandes simultanées. Il émet la date de réception amont dans `X-Upstream-Received`. Le client affiche sa propre réception et l’instant scientifique fourni lorsqu’il existe. Les journaux optionnels contiennent uniquement le flux, la durée et le statut.
- **IA distante** — Fournir `authenticate(request)`, `consumeQuota(identity)` et les variables serveur `LUNARIS_ORIGIN`, `LUNARIS_AI_URL`, `LUNARIS_AI_TOKEN`, `LUNARIS_AI_MODEL` décrites dans [la documentation du proxy](LUNARIS-2.md). Définir `config.assistant` à `/api/assistant` après déploiement. Le tableau serveur `documents` accepte des objets de confiance avec `title`, `url` HTTPS et `excerpt`. `createRetriever` classe les passages par mots communs et fournit au plus trois extraits au modèle. Le corpus serveur est vide par défaut. Aucune base vectorielle, aucun modèle distant ni aucune indexation automatique ne sont connectés.
- **Communauté** — Le contrat Angular `CommunityGateway` et les règles internes `server/community-policy.mjs` préparent l’accès aux groupes et la modération. Il reste à fournir une authentification, un dépôt transactionnel, des routes contrôlées et une interface de modération. Les publications démarrent en attente. Les décisions requièrent un modérateur ou propriétaire distinct de l’auteur. Prévoir PostgreSQL si ces données deviennent partagées. PostGIS, Redis et WebSockets restent optionnels selon les futurs besoins de requêtes spatiales, de cache distribué et de diffusion en continu.
- **Photométrie** — Le connecteur `config.darkness` décrit en 2.0 est partagé entre la vue Dark Sky et le planificateur. Aucune mesure n’est dérivée artificiellement de l’image des lumières nocturnes.

## Inventaire des fichiers

### Créations

- [docs/LUNARIS-3.md](../docs/LUNARIS-3.md)
- [server/community-policy.mjs](../server/community-policy.mjs)
- [server/lunaris.mjs](../server/lunaris.mjs)
- [server/retrieval.mjs](../server/retrieval.mjs)
- [server/science-gateway.mjs](../server/science-gateway.mjs)
- [src/app/core/body-facts.ts](../src/app/core/body-facts.ts)
- [src/app/core/meteor-calendar.ts](../src/app/core/meteor-calendar.ts)
- [src/app/core/navigation.ts](../src/app/core/navigation.ts)
- [src/app/core/observation-planner.service.ts](../src/app/core/observation-planner.service.ts)
- [src/app/core/science-data.ts](../src/app/core/science-data.ts)
- [src/app/features/assistant/intelligence.ts](../src/app/features/assistant/intelligence.ts)
- [src/app/features/community/community.component.ts](../src/app/features/community/community.component.ts)
- [src/app/features/community/journal.service.ts](../src/app/features/community/journal.service.ts)
- [src/app/features/conditions/conditions.component.ts](../src/app/features/conditions/conditions.component.ts)
- [src/app/features/eclipses/eclipse-diagram.component.ts](../src/app/features/eclipses/eclipse-diagram.component.ts)
- [src/app/features/events/event-detection.service.ts](../src/app/features/events/event-detection.service.ts)
- [src/app/features/events/events.component.ts](../src/app/features/events/events.component.ts)
- [src/app/features/exoplanets/exoplanets.component.ts](../src/app/features/exoplanets/exoplanets.component.ts)
- [src/app/features/exoplanets/exoplanets.service.ts](../src/app/features/exoplanets/exoplanets.service.ts)
- [src/app/features/exoplanets/snapshot.ts](../src/app/features/exoplanets/snapshot.ts)
- [src/app/features/missions/missions.component.ts](../src/app/features/missions/missions.component.ts)
- [src/app/features/missions/missions.service.ts](../src/app/features/missions/missions.service.ts)
- [src/app/features/photography/framing.component.ts](../src/app/features/photography/framing.component.ts)
- [src/app/features/photography/image-analysis.component.ts](../src/app/features/photography/image-analysis.component.ts)
- [src/app/features/planetarium/body-panel.component.ts](../src/app/features/planetarium/body-panel.component.ts)
- [src/app/features/planetarium/simulation-time.service.ts](../src/app/features/planetarium/simulation-time.service.ts)
- [src/app/features/planetarium/three-scene.component.ts](../src/app/features/planetarium/three-scene.component.ts)
- [src/app/features/twin/twin.component.ts](../src/app/features/twin/twin.component.ts)
- [src/app/features/twin/twin.service.ts](../src/app/features/twin/twin.service.ts)
- [src/app/features/voice/voice.component.ts](../src/app/features/voice/voice.component.ts)
- [src/app/features/voice/voice.service.ts](../src/app/features/voice/voice.service.ts)

### Modifications

- [package-lock.json](../package-lock.json)
- [package.json](../package.json)
- [server/assistant-proxy.mjs](../server/assistant-proxy.mjs)
- [src/app/app.component.html](../src/app/app.component.html)
- [src/app/app.component.ts](../src/app/app.component.ts)
- [src/app/core/config.ts](../src/app/core/config.ts)
- [src/app/core/eclipse-calculations.service.ts](../src/app/core/eclipse-calculations.service.ts)
- [src/app/core/luminaries.service.ts](../src/app/core/luminaries.service.ts)
- [src/app/core/navigation-labels.ts](../src/app/core/navigation-labels.ts)
- [src/app/core/remote.ts](../src/app/core/remote.ts)
- [src/app/features/assistant/assistant.component.ts](../src/app/features/assistant/assistant.component.ts)
- [src/app/features/assistant/assistant.service.ts](../src/app/features/assistant/assistant.service.ts)
- [src/app/features/dark-sky/dark-sky.component.ts](../src/app/features/dark-sky/dark-sky.component.ts)
- [src/app/features/dark-sky/dark-sky.service.ts](../src/app/features/dark-sky/dark-sky.service.ts)
- [src/app/features/dashboard/dashboard.component.css](../src/app/features/dashboard/dashboard.component.css)
- [src/app/features/dashboard/dashboard.component.html](../src/app/features/dashboard/dashboard.component.html)
- [src/app/features/dashboard/dashboard.component.ts](../src/app/features/dashboard/dashboard.component.ts)
- [src/app/features/eclipses/eclipses.component.ts](../src/app/features/eclipses/eclipses.component.ts)
- [src/app/features/notifications/notifications.component.ts](../src/app/features/notifications/notifications.component.ts)
- [src/app/features/notifications/notifications.service.ts](../src/app/features/notifications/notifications.service.ts)
- [src/app/features/photography/photography.component.ts](../src/app/features/photography/photography.component.ts)
- [src/app/features/planetarium/planetarium.component.ts](../src/app/features/planetarium/planetarium.component.ts)
- [src/app/features/planetarium/planetarium.service.ts](../src/app/features/planetarium/planetarium.service.ts)
- [src/app/features/satellites/satellites.service.ts](../src/app/features/satellites/satellites.service.ts)
- [src/app/routes.ts](../src/app/routes.ts)
- [src/app/shared/earth-map.component.ts](../src/app/shared/earth-map.component.ts)
- [src/app/shell.css](../src/app/shell.css)
- [src/index.html](../src/index.html)
- [src/styles.css](../src/styles.css)
