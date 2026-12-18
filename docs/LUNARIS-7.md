# Lunaris 7.0 · The Autonomous Universe Network

*One Planet. One Network. Infinite Discoveries.*

## Portée et architecture

Cette livraison étend le projet [Lunaris 6](LUNARIS-6.md). Elle conserve Angular 22, les signaux, les routes différées, Astronomy Engine, les cartes, le globe, les outils de recherche et les interfaces Fetch du serveur. Aucune dépendance ajoutée. La file de calcul utilise les [workers du navigateur](https://angular.dev/ecosystem/web-workers). Les services de session sont partagés dans un onglet. Les calculs ne se distribuent pas entre plusieurs machines.

La livraison a fait l’objet d’une lecture des sources uniquement. Aucune compilation, vérification automatisée, exécution de tests, ouverture de serveur ou migration de base de données. Les mentions « configuré », « disponible » et « connecté » désignent respectivement un réglage, une ressource utilisable ou un relevé du pont. Un profil instrumental déclaré disponible ne prouve aucune connexion.

## Parcours et interfaces

| Espace | Utilisation et données |
| --- | --- |
| `/` | Centre réseau, widgets, erreurs des dernières lectures, activité locale, sites enregistrés et chronologie. Les favoris précédents restent disponibles. Ctrl+K ou ⌘K ouvre la recherche, y compris les dossiers de calcul. |
| `/agents` | Choisir les outils ou utiliser la suggestion lexicale, attribuer une priorité, lire les messages, consigner la décision et exporter. |
| `/reseau` et `/coordination` | Déclarer sites et instruments. Choisir manuellement le matériel adapté. Les créneaux retenus rejoignent le journal de `/pilotage` après accord. |
| `/decouverte` | Analyser une courbe ou Kp, comparer une référence, examiner les candidats, exporter les séries et les décisions. L’activation de la veille est volontaire et limitée à cet onglet. |
| `/connaissances` | Explorer objets, études, missions, observatoires déclarés, profils de discussion du projet actif, satellites, événements et hypothèses. Les traits orange en pointillés correspondent aux propositions. Les filtres limitent le voisinage à 80 liens dont 9 tracés. |
| `/evenements` | Veille, imports, chronologie, carte équatoriale, rapprochements et calendrier astronomique local. |
| `/simulations` | Créer, comparer, télécharger et recalculer des scénarios. |
| `/federation` | Espaces privés par organisation et bibliothèque publique distincte, après déploiement. Les projets locaux et les échanges de fichiers restent à `/projets`. |
| `/provenance` | Vérifier un dossier, reproduire une analyse compatible, calculer une empreinte de fichier, consulter ou exporter le journal. |
| `/missions` | Fiches de sondes, médias NASA, comparaison des planètes, cartes et trajectoires importées. |
| `/participer` | Suivi de la classification DSS2 et revue institutionnelle facultative. |
| `/jumeau`, `/recherche`, `/academie`, `/reglages` | Outils existants intégrés à la navigation. Les rapports du centre de recherche rejoignent aussi les dossiers de session. |

## Agents et décisions

Le [registre](../src/app/features/assistant/agents.ts) définit les fonctions exécutables. [L’orchestrateur](../src/app/features/agents/orchestrator.ts) limite les tâches à ces identifiants et à leurs capacités déclarées. Il accepte douze tâches en attente, trois priorités, sans préemption. Il conserve vingt revues en mémoire. Les durées mesurent l’exécution locale. Les erreurs restent distinctes des résultats absents.

Les quatorze outils déterministes couvrent références du graphe, Soleil, Lune, planètes, observation, exoplanètes, ciel profond, cosmologie, satellites, observatoires, astrophotographie, météo spatiale, séries scientifiques et missions. L’outil bibliographique reçoit les objets identifiés par ses prédécesseurs. La synthèse déduplique les premières lignes et conserve les réponses entières. Les agents satellites, Kp et séries dépendent des données chargées. Les éléments saisis manuellement restent déclaratifs.

Les indications de confiance portent sur la présence de références HTTPS et la disponibilité des entrées. Le contenu des publications n’est pas authentifié par le routage. Les conflits détectés comprennent les changements de contexte et les valeurs différentes à date et unité identiques. Ces dernières peuvent concerner deux cibles distinctes. Un conflit bloque la décision positive locale. L’assistant génératif et la recherche documentaire côté serveur restent facultatifs et séparés. Les outils n’ont aucun accès aux espaces privés fédérés ni aux commandes physiques.

## Détection, veille et sources

- Courbe CSV en UTF-8 de 2 Mio au plus, en-tête `time,flux` ou `time,flux,sigma`. Dates ISO UTC terminées par Z. Flux relatif positif. Entre cinq et vingt mille points distincts. La première mesure à chaque date est retenue. Le texte CSV décodé est inclus dans le dossier.
- Le [score Z modifié](https://www.itl.nist.gov/div898/handbook/eda/section3/eda35h.htm) utilise la médiane, la MAD et un seuil absolu de 3,5. Une MAD nulle empêche le classement. Le moteur propose jusqu’à douze écarts par analyse. Aucun seuil ne valide une découverte. Les erreurs fournies ne sont pas pondérées. La recherche d’événements proches à ±90 minutes reste descriptive.
- En veille, interrogation de [NOAA Kp](https://www.swpc.noaa.gov/products/planetary-k-index), [GOES](https://www.swpc.noaa.gov/products/goes-x-ray-flux) et [NASA DONKI](https://ccmc.gsfc.nasa.gov/DONKI/) toutes les quinze minutes lorsque la page est visible. Seul Kp est classé automatiquement. Les mesures normalisées sont conservées. Les requêtes restent soumises aux caches, limitations et politiques CORS. L’indice Kp est discret.
- Sept statuts de candidature. Une confirmation déclarée exige le passage par la validation humaine, une justification et une URL HTTPS. Son origine scientifique doit être contrôlée indépendamment. Les avis locaux ne sont jamais transmis automatiquement.
- Le flux conserve les notices par identifiant, avec quatre versions antérieures au plus. Un contenu différent pour le même identifiant déclenche une révision. L’identité entre fournisseurs reste une hypothèse. Le rapprochement utilise une cible identique ou deux instants précis de sources différentes à ±30 minutes. Les passages [CAD](https://ssd-api.jpl.nasa.gov/doc/cad.html) conservent leur échelle TDB. Les entrées ESA datées au jour et les dates de publication sont exclues du rapprochement par heure. Les directions solaires sont géocentriques.
- Import JSON de 2 Mo et 300 entrées maximum, objet unique ou tableau. Les [circulaires NASA GCN](https://gcn.nasa.gov/docs/schema/v4.2.0/gcn/circulars.schema.json) sont reconnues par `circularId`, `createdOn`, `subject` et éventuellement `eventId`. La catégorie provient du titre. L’heure est celle de publication. Le second format accepte `id`, `title`, `target`, `type` parmi les familles affichées, `time` en millisecondes UTC, `url` HTTPS, `ra` de 0 inclus à 360 exclu, `dec` de −90 à 90 en degrés J2000 et `detail` facultatif. Les adresses importées sont des références déclarées. Aucune récupération automatique de leurs contenus.

## Coordination et calcul

Le planificateur accepte jusqu’à douze instruments et une disponibilité UTC de 48 heures par instrument. Il affiche les heures dans les fuseaux des sites. Les cibles sont les planètes du planificateur et la Lune. Par pas de quinze minutes, il évalue la hauteur en début, milieu et fin de session, avec un Soleil à −12° ou plus bas. La demande facultative [Open-Meteo](https://open-meteo.com/en/docs) transmet les coordonnées arrondies à quatre décimales des sites sélectionnés. Le maximum des couvertures nuageuses horaires correspondantes est utilisé. L’absence de prévision est affichée et peut exclure un créneau.

Un même instrument ne peut être planifié sur des intervalles locaux qui se chevauchent. Les anciennes réservations sans durée sont assimilées à une minute. Chaque proposition maximise d’abord le nombre de sites simultanés, puis la somme par site de la priorité multipliée par 1 + hauteur minimale / 90 + fraction de ciel dégagé. Le dernier terme vaut zéro en l’absence de prévision. Seul le premier instrument admissible par site est retenu. Les dix premières alternatives sont proposées, avec nouvelle vérification locale avant inscription. Le relief, les performances optiques, les autorisations externes, les autres onglets et les réservations distantes restent hors calcul.

La [grille](../src/app/features/simulation/models.ts) traite quatre variantes du modèle à deux corps. Les distances sont géocentriques en km ou relatives en ua. Le modèle binaire utilise la masse totale exprimée en masses solaires. Le transfert est une demi-ellipse sortante. La variante planétaire rapporte le flux au péricentre. Les [paramètres gravitationnels JPL](https://ssd.jpl.nasa.gov/astro_par.html) et les valeurs saisies sont enregistrés. L’équation de Kepler est résolue par Newton, avec contrôle du résidu. La vitesse utilise la relation de vis-viva. Deux workers traitent jusqu’à dix tâches en attente ou en cours. Le délai est de trente secondes par tâche. L’export `lunaris-grid-1` contient les paramètres et jusqu’à 501 points. La réimportation recalcule uniquement depuis les paramètres bornés. Absence de perturbations, interactions multiples, contrôle de trajectoire ou évolution galactique.

Les [images NASA](https://images.nasa.gov/docs/images.nasa.gov_api_docs.pdf) sont recherchées par nom de mission. Les portails [PDS](https://pds.nasa.gov/), [ESA PSA](https://archives.esac.esa.int/psa/), [NASA Treks](https://trek.nasa.gov/) et [Horizons](https://ssd.jpl.nasa.gov/horizons/) s’ouvrent séparément. Les CSV normalisés comportent de 2 à 5 000 lignes et au plus 1 Mo. Utiliser `longitude,latitude` en degrés, est positif, pour une projection équirectangulaire, ou `jd,x,y,z` en jours juliens croissants et km pour le tracé XY. Le repère, l’échelle de temps et l’association à la sonde sont déclaratifs.

## Traçabilité, conservation et confidentialité

Le [service de provenance](../src/app/core/provenance.ts) fige une chaîne JSON UTF-8 `lunaris-run-1` par dossier. Elle identifie la version de Lunaris, la révision de méthode, les entrées disponibles, les étapes, les paramètres, le résultat, les limites et les sources. Le calcul SHA-256 et la [signature ECDSA P-256](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign) reposent sur Web Crypto en contexte sécurisé. La clé privée reste non exportable en mémoire. L’empreinte de clé porte sur le texte base64 du SPKI. Le contrôle compare l’empreinte, la clé et la signature du texte exact. Une clé fournie dans le fichier exige une comparaison indépendante pour établir l’identité. Un export non signé est identifié ainsi.

Un dossier signé `mad-1` peut être recalculé localement après vérification. La comparaison exacte du JSON des points, statistiques et écarts peut signaler une différence numérique ou de sérialisation. Les autres dossiers sont consultables. La grille a son format de recalcul distinct. Les formulaires d’import n’exécutent aucune instruction contenue dans le fichier.

La session conserve au plus 40 dossiers sous une limite indicative de 16 millions de caractères, 150 actions, 100 candidats et 800 événements. Les anciennes entrées sortent de la fenêtre. Les dossiers privés peuvent contenir des coordonnées, notes ou fichiers. Les exports sont explicites. Les projets IndexedDB, avis, profils et campagnes enregistrés par les modules précédents persistent sur le navigateur. Isoler les profils du navigateur sur les appareils partagés. Les fichiers téléchargés restent sous le contrôle de leur destinataire.

## Déploiement facultatif et permissions

Le [point d’entrée](../server/lunaris.mjs) retourne un gestionnaire Fetch. Il n’ouvre aucun port. L’administrateur provisionne le [schéma](../server/federation.sql), les appartenances et les droits du compte applicatif. Le schéma n’a pas été appliqué. Fournir `researchPool`, `authenticate(request)`, `consumeQuota(actor)` et `LUNARIS_ORIGIN` en HTTPS. L’identité vient de la session validée par l’hôte. L’opérateur gère cookies sécurisés, expiration, révocation, rotation des secrets, quotas, sauvegardes, durée de conservation et purge conforme aux obligations de son organisation. Activer ensuite `config.federation` pour l’interface. L’ancien échange `/api/research` reste indépendant.

L’[API fédérée](../server/federation.mjs) utilise `GET /api/federation/{org}/{space}` pour les 80 dernières contributions et `POST` au même chemin pour ajouter un enregistrement JSON. Le corps est limité à 32 000 octets et comporte `kind`, `title`, `content`, `parent` (identifiant texte ou null) et `consent: true`. Les commentaires et annotations exigent un parent de la même organisation et du même espace. Le serveur filtre par organisation et espace, contrôle l’appartenance active dans la transaction, applique le quota et journalise les lectures et écritures autorisées. L’interface ferme les résultats précédents lors d’un changement de périmètre. Voir les recommandations [OWASP sur l’isolation](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html).

| Rôle | Droits cumulés |
| --- | --- |
| reader | Lecture de son espace |
| contributor | Références, observations, annotations, commentaires |
| editor | Création de projets |
| owner | Publications internes |

La bibliothèque `GET /api/publications` lit exclusivement le tableau public `publications` fourni par l’opérateur, limité à 200 lignes. Chaque élément approuvé manuellement contient `approved: true`, `org`, `space`, `title`, `abstract`, `url` HTTPS et `published`. Aucune lecture des tables privées. Aucun passage automatique d’une publication interne vers la bibliothèque.

Le jeton Angular `REVIEWS` accepte un adaptateur de revue scientifique chargé de l’authentification, de la séparation auteur/relecteur et de la déduplication. Le partage est soumis à confirmation. Seules les décisions reçues du service comptent pour le suivi des avis acceptés dans la session. Aucun score de réputation institutionnel n’est délivré. Le pont instrumental de la version 6 demeure en lecture seule. Aucun observatoire n’a été connecté pendant cette livraison.

## Suite

Restent à qualifier sur une installation réelle le rendu, les workers, les signatures, les connecteurs, les autorisations et les limites des fournisseurs. La gestion autonome des identités, la coédition continue, le calcul intermachines, la surveillance serveur permanente, la modélisation à N corps et les validations scientifiques institutionnelles restent à développer ou à déployer.
