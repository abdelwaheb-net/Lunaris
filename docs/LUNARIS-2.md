# Lunaris 2.0

Cette évolution conserve Angular standalone, les signaux, le calendrier lunaire, la carte solaire, la carte astronomique en direct et l’observatoire terrestre Cesium. Les éléments décrits ici correspondent aux sources. La compilation, le rendu sur appareils et l’accès aux services externes restent à valider.

## Organisation

`src/main.ts` installe le routeur. `src/app/routes.ts` décrit le menu et les imports dynamiques. `AppComponent` contient le cadre de navigation, l’accès à la localisation, l’état du chargement, le bandeau d’alerte et le dialogue de la carte en direct. Les vues métier ont leurs propres composants. Les services à durée de vie locale sont fournis par les vues qui les utilisent. L’heure, le lieu, les calculs partagés, les préférences, la conversation en mémoire et les alertes sont communs à la session.

| Route | Responsabilité |
| --- | --- |
| `/` | Tableau de bord, phase et échéances lunaires, hauteur du Soleil, Kp, événements calculés, courbe solaire, cartes, ciel immersif et prières |
| `/ciel` | Carte azimutale, recherche, orientation manuelle ou par capteur et heure de simulation |
| `/lune` | Fiche lunaire et calendrier mensuel ou annuel existant |
| `/systeme` | Planètes vues de la Terre, coordonnées équatoriales et horizontales, magnitudes et créneaux |
| `/planetarium` | Huit planètes, Soleil, Lune et quatre satellites galiléens, caméra orbitale ou libre, suivi et temps accéléré |
| `/assistant` | Questions locales en français, historique de 40 échanges en mémoire et passerelle facultative |
| `/meteo` | Kp, éruptions, éjections coronales et bulletins horodatés |
| `/satellites` | ISS, Tiangong et Hubble, carte, trace et passages calculés, consultation séparée du point ISS externe |
| `/eclipses` | Éclipses locales solaires et éclipses lunaires, phases, horizon local, simulation et grille géographique |
| `/photo` | Fenêtres sans Lune ou par cible, phase et hauteur lunaires, aide au réglage du matériel |
| `/sites` | Éclairage nocturne historique, favoris, comparaison des prévisions et connecteur photométrique |
| `/academie` | Six leçons, trois niveaux, trois expériences manipulables, quiz corrigés et glossaire |
| `/alertes` | Agenda filtré, délai de rappel, bandeau local et notifications facultatives du navigateur |
| `/reglages` | Coordonnées, fuseau, préférences, seuils et conventions de prière |
| `/observatoire` | Globe Cesium existant, chargé séparément avec ses ressources statiques |

L’hébergement doit servir le point d’entrée Angular pour les routes de navigation profondes. Les ressources statiques et les routes des API gardent leurs réponses propres. Les bibliothèques cartographiques et les ressources du catalogue se chargent au moment de leur utilisation. Le planétarium utilise une projection en perspective calculée sur des vecteurs 3D, avec tri en profondeur et dessin SVG. Cette solution évite une deuxième bibliothèque 3D. Les orbites sont échantillonnées sur une révolution autour de l’époque choisie. Les distances héliocentriques suivent une échelle logarithmique et les rayons et distances des lunes sont amplifiés. La caméra évolue dans cet espace de représentation. Les distances numériques proviennent des vecteurs physiques avant transformation.

## Calculs et interprétation

Le moteur scientifique repose sur [Astronomy Engine](https://github.com/cosinekitty/astronomy/tree/master/source/js). Les vecteurs équatoriaux, les positions apparentes, la rotation terrestre, les recherches de passage et les phases proviennent de cette bibliothèque. `core/ephemeris.ts` reprend les calculs auparavant propres à la carte en direct. `features/live-map/live-ephemeris.ts` conserve les imports existants. `AstronomyService` traduit les résultats dans les unités attendues par les anciennes vues.

- `AstronomicalTimeService` distingue l’horloge à la seconde des éphémérides à la minute. Les instants sont des millisecondes Unix. Les dates civiles et les limites de journée utilisent Temporal et le fuseau IANA du site. Une saisie ambiguë ou inexistante au changement d’heure est refusée dans la carte du ciel.
- `EphemerisService` partage le jour, l’observateur et l’état du ciel. Le cache en mémoire conserve au plus douze journées, indexées par date, fuseau, coordonnées et altitude. Un seul instant est mémorisé par journée. Un événement absent reste nul, notamment en période polaire.
- `SolarCalculationsService` gère également le point sous-solaire et les prières. Le Fajr et l’Isha utilisent les angles sous l’horizon des [conventions de calcul](https://praytimes.org/docs/calculation). Les choix Fajr/Isha sont Karachi 18°/18° par défaut, Ligue islamique mondiale 18°/17°, ISNA 15°/15°, Autorité égyptienne 19,5°/17,5° ou angles libres. Dhuhr correspond au transit, Maghrib au coucher. Asr utilise une ou deux longueurs en plus de l’ombre au transit. Les limites optionnelles de moitié, de septième ou d’angle divisé par 60 s’appliquent à la nuit entre coucher et lever adjacents. Sans bornes astronomiques, aucune durée de nuit n’est inventée. Les horaires ne remplacent pas les calendriers locaux.
- `LunarCalculationsService` fournit la phase et la trajectoire. Les vignettes du calendrier correspondent à midi local. La phase et la fraction éclairée sont des grandeurs différentes. Le dessin du disque est schématique.
- `PlanetaryCalculationsService` calcule les positions topocentriques, la distance et la constellation. Le catalogue de la voûte adapte les étoiles de magnitude ≤ 4,5, leurs noms et les segments des constellations de [D3-Celestial](https://github.com/ofrohn/d3-celestial/tree/master/data). Le fichier de licence d’Olaf Frohn accompagne les données. Les coordonnées sont ramenées de J2000 à l’équateur de la date, sans correction individuelle des mouvements propres.
- `ObservationConditionsService` échantillonne la nuit toutes les dix minutes. Les seuils solaires utilisent la hauteur géométrique, les objets la hauteur apparente. Le créneau maximal est celui des échantillons calculés, sans garantie de détection. Pour un champ fixe, la règle des 500 donne une durée indicative en secondes en divisant 500 par la focale équivalente en millimètres. Le bougé admissible dépend aussi du capteur et du cadrage.
- `EclipseCalculationsService` recherche trois éclipses solaires locales et six lunaires à partir de la veille puis filtre les phénomènes terminés. Le premier instant géométriquement visible est déterminé avec l’horizon local. Les phases peuvent inclure des intervalles sous l’horizon. Le schéma de `EclipseViewService` projette les disques ou les ombres selon les vecteurs de la date. La grille de 5° indique l’intersection possible ou la présence de la Lune au-dessus de l’horizon à l’instant du maximum sélectionné. La Terre est sphérique dans ce schéma, sans réfraction, relief ou bande de totalité. Voir les [consignes d’observation solaire de la NASA](https://science.nasa.gov/eclipses/safety/).
- `AstronomicalEventsService` produit un agenda de phases, éclipses, passages à l’horizon de la journée et début de nuit astronomique. Les rappels du navigateur demandent une action et une permission. Ils fonctionnent pendant la session, sous réserve de la suspension des onglets par le système. Les alertes de passages utilisent le dernier calcul du site. Les bulletins récents sont traités à réception.

## Flux et droits d’accès

Les URL de service sont regroupées dans `src/app/core/config.ts`. `Remote<T>` distingue attente, chargement, réponse, absence de résultat et erreur. Le remplacement d’une requête annule la précédente. Une erreur de fournisseur laisse les autres flux utilisables. Un réseau disponible, l’autorisation CORS du fournisseur, les quotas et les conditions adaptées à l’usage du site restent nécessaires.

| Données | Sources et fonctionnement |
| --- | --- |
| Localisation et nuages | [Géocodage Open-Meteo et GeoNames](https://open-meteo.com/en/docs/geocoding-api) après saisie, [prévisions horaires](https://open-meteo.com/en/docs) à la demande. La comparaison transmet les coordonnées du lieu actif et de cinq favoris au plus. Elle trie les meilleurs créneaux sur 24 h par nébulosité. Tous les horaires de comparaison utilisent le fuseau actif. |
| Fonds terrestres | Les nouvelles cartes Leaflet utilisent les [tuiles standard OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) ou [NASA EOSDIS GIBS](https://nasa-gibs.github.io/gibs-api-docs/access-basics/) via WMS EPSG:3857, couche `VIIRS_CityLights_2012`. L’image historique indique les sources lumineuses vues de l’espace. Elle ne fournit aucune mesure actuelle de noirceur du ciel. La carte en direct conserve sa configuration MapLibre et son fournisseur Google facultatif. |
| Météo spatiale | [NOAA SWPC](https://services.swpc.noaa.gov/products/) pour `noaa-planetary-k-index.json` et `alerts.json`, [GOES primaire](https://services.swpc.noaa.gov/json/goes/primary/) pour `xray-flares-7-day.json`, [NASA DONKI](https://ccmc.gsfc.nasa.gov/DONKI/) pour les CME de la semaine. Actualisation toutes les quinze minutes dans la vue. Kp ancien signalé au-delà de six heures. Kp seul ne décrit pas une probabilité locale d’aurore. |
| Orbites | [CelesTrak GP](https://celestrak.org/NORAD/documentation/gp-data-formats.php) avec CATNR et FORMAT=TLE ou deux lignes saisies. Contrôle du numéro, de la somme et d’une ancienneté maximale de sept jours pour l’époque des éléments. Cache CelesTrak de deux heures. [satellite.js 6.0.1](https://github.com/shashwatak/satellite-js/tree/6.0.1) propage par SGP4. La trace couvre 100 minutes, les passages 48 h par pas de 30 s. Seuils de présélection de 10° de hauteur, Soleil à −6° ou plus bas et ombre terrestre cylindrique. La précision décroît avec l’âge des éléments et peut changer après une manœuvre. [Where the ISS at?](https://wheretheiss.at/w/developer) fournit un point horodaté sur demande, potentiellement calculé lui aussi. |
| Capteurs | Le [cap absolu](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent/requestPermission_static) nécessite un appareil compatible et un contexte sécurisé. En cas de refus ou d’absence de mesure, utiliser le curseur. La détection WebXR interroge la capacité `immersive-ar`. Aucune caméra ni session AR n’est ouverte. |

## Services facultatifs

Les valeurs `assistant`, `meteors` et `darkness` sont nulles par défaut. Pour les activer, fournir des chemins de même origine après déploiement de services adaptés. Ne jamais déposer de jeton privé dans un fichier Angular ou dans les ressources publiques.

- **Assistant** — Le moteur local de `AssistantService` reconnaît des thèmes en français et utilise `AstronomyContextService`. Il ne dispose ni d’un modèle génératif local ni de recherche générale. Après accord explicite, une question sans résultat local peut être envoyée par POST JSON. Le contexte contient uniquement `city`, `timezone`, `instant` UTC, `sunAltitude`, `moonAltitude` et `moonPhase`. Le corps contient `question` et `context`. La réponse attendue contient `answer` sous forme de texte. Les résultats distants sont identifiés comme devant être vérifiés.
- **Météores** — GET doit renvoyer une liste d’objets avec `name`, `peakUtc` au format ISO terminé par Z et `source`. Les maxima sont mondiaux. Fournir un calendrier publié et maintenu.
- **Photométrie** — GET avec `latitude` et `longitude` doit renvoyer une mesure `magPerArcsec2`, l’instant ISO `observedAt` avec fuseau et une `source`. Aucun classement Bortle n’est déduit des pixels de la carte ou du taux de nuages.

### Adaptateur IA côté serveur

`server/assistant-proxy.mjs` est un gestionnaire Fetch qui n’ouvre aucun port. Le déploiement, le fournisseur, les secrets, les sessions et les quotas restent à fournir par l’exploitant.

1. Monter `createAssistantProxy({ authenticate, consumeQuota })` sur une route privée, par exemple `/api/assistant`. Le serveur hôte doit borner les délais et la taille des requêtes. `authenticate(request)` renvoie l’identité issue d’une session vérifiée ou une valeur vide. `consumeQuota(identity)` doit réserver une requête et renvoyer exactement `true` si elle est autorisée.
2. Définir exclusivement dans l’environnement serveur `LUNARIS_ORIGIN` (origine HTTPS publique sans chemin), `LUNARIS_AI_URL` (URL HTTPS complète d’un fournisseur compatible Chat Completions), `LUNARIS_AI_MODEL` et `LUNARIS_AI_TOKEN`. La cible est fixe côté serveur. La passerelle exige l’origine attendue, limite les données, refuse les redirections et n’expose pas les erreurs brutes du fournisseur. Voir les [recommandations OWASP sur l’origine](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
3. Configurer ensuite `config.assistant` avec ce chemin. Sans fournisseur ou contrôles d’accès nécessaires, l’adaptateur refuse les requêtes. Le modèle distant ne pilote aucun outil de Lunaris.

## Préférences et dépendances

`localStorage` héberge sous le préfixe `lunaris.2.` le site, jusqu’à 24 favoris, les préférences, la progression, les rappels masqués et le cache des éléments orbitaux. Le stockage local est propre au navigateur. `UserProfile` et `ProfileSync` définissent le contrat d’une future synchronisation, sans compte ni stockage serveur. La langue choisie modifie la navigation et les formats régionaux du noyau. Les textes éditoriaux et certaines vues historiques restent en français.

Le manifeste et le verrou npm local déclarent une seule bibliothèque supplémentaire, `satellite.js` 6.0.1. Elle doit être présente dans les dépendances avant compilation. Aucun paquet n’a été installé par cette intervention. Le projet ignore `package-lock.json` dans Git. L’ancien verrou pnpm, encore fondé sur Angular 18, n’a pas été régénéré.
