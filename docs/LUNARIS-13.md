# Lunaris 13.0 · Hilal Intelligence

Le [centre](../src/app/features/hilal/intelligence/hilal-intelligence-center.component.ts) est accessible par la rubrique Hilal de la navigation ou par la route `/hilal/intelligence`. Les six vues concernent la prévision personnelle, les modèles, les villes, la carte, l’historique et le rapport.

## Préparer une soirée

Choisir la date civile et le lieu. Les calculs concernent le coucher local du Soleil à cette date. Une même date civile dans deux villes peut donc correspondre à des instants UTC différents. Les heures de coucher qui débordent sur une autre date sont accompagnées de la date locale correspondante. Le rapport fournit les instants locaux et UTC. Le site, le modèle, le niveau d’explication et le curseur de simulation passent par les services déjà utilisés par le simulateur et le Studio.

Le [moteur astronomique](../src/app/features/hilal/crescent.ts) utilise Astronomy Engine et les limites du jour civil calculées avec Temporal dans le fuseau IANA du site. L’altitude géographique absente est remplacée par 0 m pour le calcul. Les couchers sont calculés sur un horizon idéal. L’âge affiché est le temps depuis la dernière conjonction au coucher du Soleil. Si la prochaine conjonction est imminente, le message signalant que le Soleil se couche avant celle-ci doit primer sur cet âge de fin de lunaison. Le décalage est l’heure du coucher lunaire moins celle du coucher solaire, en minutes.

La fenêtre de 72 heures après la conjonction est une convention de planification héritée de Lunaris. Elle ne définit pas une limite physique de détection. La recherche d’un coucher lunaire adjacent est bornée. Sans fenêtre complète, les méthodes qui requièrent l’instant conseillé ne sont pas évaluées. Les méthodes de coucher restent consultables quand leurs données sont présentes et que la géométrie le permet. Une valeur absente apparaît avec un tiret.

## Lire les quatre méthodes

Les calculs restent centralisés dans [visibility-models.ts](../src/app/features/hilal/visibility-models.ts). ARCL désigne l’écart angulaire entre les centres solaire et lunaire. ARCV est leur différence de hauteur. La valeur absolue de DAZ est leur séparation en azimut. Les angles sont en degrés, les largeurs en minutes d’arc. Les exposants g et t identifient le centre de la Terre et le site de l’observateur. Les mesures apparentes de la fiche incorporent la réfraction standard. L’application de chaque critère utilise son propre repère.

| Méthode | Instant, paramètres et interprétation |
| --- | --- |
| [Yallop, NAO Technical Note 69](https://astronomycenter.net/pdf/yallop_1997.pdf) | Au coucher solaire augmenté de 4/9 du décalage. ARCV géocentrique, largeur W′ issue du demi-diamètre topocentrique et de l’élongation géocentrique. La classe A à F est déduite de q. |
| [Odeh, New Criterion for Lunar Crescent Visibility](https://falakmu.id/hilal/odeh_2006.pdf#page=23) | Même instant. ARCV et largeur topocentriques sans réfraction. Le score V conduit aux classes A à D. La lettre B n’a pas le même sens que chez Yallop. |
| [SAAO, Caldwell et Laney](https://astronomycenter.net/pdf/saao_2001.pdf) | Au coucher solaire. Hauteur apparente du bord lunaire inférieur, avec parallaxe et réfraction, et séparation en azimut. Interpolation entre les valeurs tabulées. Pas d’extrapolation au-delà de 21°. |
| [Istanbul 1978, présentation de la Diyanet](https://vakithesaplama.diyanet.gov.tr/haritalar.php) | Application locale des seuils après conjonction. Lunaris emploie une élongation géocentrique d’au moins 8° et une hauteur apparente topocentrique du centre lunaire d’au moins 5° au coucher solaire. Résultat binaire, sans classe instrumentale ni décision de calendrier mondial. |

## Portée de l’indice de confiance

L’[analyse de cohérence](../src/app/features/hilal/intelligence/visibility-comparison.service.ts) compare les modes de détection suggérés par Yallop, Odeh et SAAO. Elle distingue l’œil nu, l’aide éventuelle, l’aide nécessaire et un résultat sous le seuil. Istanbul est pris en compte uniquement pour la compatibilité entre son seuil local et la possibilité de détection. La fraction sur trois compte les méthodes instrumentales disponibles.

* Moins de deux méthodes comparables donnent une information insuffisante.
* Une divergence, un désaccord avec le seuil local ou une classification très proche de sa frontière donne un indice faible.
* Les trois méthodes concordantes avec un résultat d’Istanbul compatible, loin des seuils, donnent la mention concordante. Elle peut aussi concerner une soirée défavorable.
* Une concordance sur un jeu incomplet donne la mention couverture partielle.

La zone de sensibilité de 0,1° est un choix d’interface. Le calcul conserve la largeur et l’écart d’azimut et mesure le déplacement angulaire jusqu’à la frontière la plus proche. Pour Yallop, il multiplie la différence de score par dix. Pour Odeh et SAAO, il utilise l’écart au seuil correspondant. Pour Istanbul, il retient la plus petite des deux marges signées. Les classements utilisent les données avant arrondi. Cette convention ne donne ni une incertitude instrumentale ni une probabilité de réussite. Les modèles partagent des données géométriques et ne sont pas des observations indépendantes.

La météo est présentée séparément quand elle est disponible. La transparence du ciel, la réfraction réelle près de l’horizon, le relief et l’observateur peuvent influer sur le résultat. Le mode photographie ne fournit aucune probabilité de détection par un capteur.

## Comparaisons, carte et stockage

La comparaison accepte 24 sites. Elle classe les villes sélectionnées, en conservant les ex æquo, sans généraliser leur résultat à tout un pays. Les choix sont conservés dans le navigateur. La recherche locale exploite l’atlas existant. La recherche en ligne sur demande utilise le géocodeur Open-Meteo. La grille mondiale réutilise les calculs du worker Hilal au centre des mailles, à hauteur nulle, de 84° S à 84° N. La couleur appartient au premier modèle. Le filtre de divergence conserve uniquement les cellules comparables qui diffèrent, avec une comparaison binaire pour Istanbul. Les points des villes restent indépendants du filtre de la grille. Un clic demande un calcul précis au site choisi. Les signalements de terrain constituent une couche distincte.

L’historique de session retient les 32 dernières configurations. Les étoiles conservent jusqu’à 48 fiches dans le stockage local. La colonne A représente le choix courant. La colonne B peut reprendre une fiche sauvegardée ou une autre date du même lieu. Appliquer une fiche recharge ses paramètres et relance le calcul avec le moteur installé. L’historique n’envoie aucun résultat au journal des observations.

Le rapport se prépare dans le navigateur. Le bouton d’impression permet d’utiliser « Enregistrer au format PDF » lorsque ce choix est proposé par le système. Le document contient la position et les coordonnées du site.

Une prévision calculée ne confirme aucune observation. L’annonce officielle du début d’un mois relève des autorités compétentes.

## Périmètre de livraison

Modifications réalisées dans le projet existant sans installation, compilation, test, audit, contrôle automatisé ni lancement de serveur. Le fonctionnement en exécution, les traductions et le rendu imprimé restent à valider.
