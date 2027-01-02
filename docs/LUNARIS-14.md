# Lunaris 14.0 · Hilal Horizon

## Lire un horizon

Ouvrir **Hilal → Centre Hilal Horizon** (`/hilal/horizon`). Choisir un site par coordonnées, recherche, géolocalisation ou sur la carte de comparaison. Indiquer la hauteur des yeux au-dessus du sol. Choisir un rayon de 4, 12 ou 32 km puis utiliser **Charger le relief**. Un rayon plus grand peut rendre le pas spatial plus grossier.

La ligne pointillée du panorama représente le plan horizontal à 0°. Le tracé vert donne l’enveloppe angulaire du relief connu. Les secteurs orange représentent les obstacles saisis ou importés. Utiliser le curseur d’azimut ou pointer le panorama pour ouvrir une coupe dans cette direction. Le bouton Lune rétablit le suivi du centre lunaire. Les directions basses proposées sont séparées d’au moins 30° et tiennent compte des obstacles actifs. Seule la direction de la Lune permet d’évaluer son dégagement.

Le lieu, le fuseau, le modèle et l’heure de simulation sont partagés avec les écrans Hilal. Le changement de site reprend l’éphéméride de la soirée pour ce site. La vue au sol du Studio partage l’azimut manuel. Les instruments du Studio restent centrés sur la Lune. Masquer le tracé du relief agit sur le rendu. Désactiver les obstacles les retire également du calcul local, sans les effacer.

## Méthode géométrique

- Les angles sont exprimés en degrés. L’azimut part du nord et augmente vers l’est. Les distances du profil sont mesurées le long d’une Terre sphérique de rayon R = 6 371 008,8 m.
- L’altitude du sol est celle du site si elle est renseignée. À défaut, le profil prend la valeur du modèle numérique d’élévation (MNE, ou DEM) au site, lorsqu’elle existe. L’altitude de l’œil est celle du sol augmentée de la hauteur de l’œil, initialement 1,6 m. Le calcul astronomique conserve son altitude de site, avec le repli existant à 0 m en l’absence de valeur. **Appliquer · DEM** adopte explicitement l’altitude du DEM pour le site. Un écart de référence verticale entre le site et le DEM peut modifier fortement les angles proches.
- Pour un point de hauteur H à la distance d, on pose α = d / R. Sa composante horizontale est x = (R + H) sin α et sa composante verticale est z = H − Hœil − 2 (R + H) sin²(α / 2). Son angle est atan2(z, x). La coupe montre cette composante verticale avec une échelle propre. La courbure terrestre est incluse. La réfraction terrestre et les variations locales de l’atmosphère ne sont pas modélisées.
- Le terrain est échantillonné sur 360 rayons espacés d’un degré, avec un premier point à 1,5 pas de grille puis un point par pas jusqu’au rayon choisi. Le maximum des angles connus donne le sommet apparent sur chaque rayon. Le rayon le plus proche de l’azimut de l’astre est utilisé. Un horizon topographique peut être négatif.
- Un obstacle est retenu lorsque sa largeur angulaire couvre l’azimut, y compris au passage par le nord. La hauteur de masque est le maximum des angles disponibles du relief et des obstacles actifs. Si aucun angle n’est connu, le dégagement reste indisponible.

**Δh = altitude apparente du centre de l’astre − hauteur de masque à son azimut.**

Une valeur nulle ou négative signale un masquage possible du centre. Une valeur positive sur un rayon incomplet reste insuffisante pour conclure. Le dégagement établi à partir de données partielles peut surestimer le dégagement réel. Un rayon complet signifie que les échantillons prévus du terrain ont tous une valeur. Cette indication ne garantit ni une résolution suffisante ni un inventaire complet des obstacles.

Les instants du coucher du Soleil, du coucher de la Lune et de l’heure suggérée sont les repères astronomiques existants. Il ne s’agit pas de nouveaux instants de disparition derrière une crête. Les classifications Yallop, Odeh, SAAO et Istanbul restent distinctes de Δh. Le diamètre du disque, la position du fin croissant sur le disque, la météo, l’extinction, la transparence et la luminosité du ciel limitent l’interprétation d’un dégagement du centre. Une prévision ne confirme aucune observation.

## Comparaison des lieux

Épingler jusqu’à 24 sites. Charger séparément les données de chaque lieu au rayon choisi. Le tableau reprend la même date civile locale, au coucher solaire ou à l’heure suggérée propre à chaque site. Il classe les directions complètes par Δh décroissant. Les directions incomplètes ou les heures absentes restent hors classement, à la fin du tableau.

La mise en avant retient le premier dégagement strictement positif avec une marge de modèle disponible et une classe très favorable, favorable, possible ou difficile. Cette sélection géométrique n’est ni une probabilité ni un score de qualité du lieu. Comparer aussi le pas de grille, les distances analysées, l’altitude de référence et la couverture des obstacles. Le vert et l’orange sur la carte distinguent les dégagements positifs des autres valeurs classables. Le gris signale les données insuffisantes.

## Obstacles

La saisie manuelle accepte un azimut, une distance, une largeur angulaire, un angle au sommet ou une hauteur physique, et un nom facultatif. En mode hauteur, si l’altitude du pied est absente, le pied est supposé au niveau du sol de l’observateur. Un angle saisi directement reste fixe si la hauteur de l’œil change. Dans ce cas, saisir une nouvelle mesure si nécessaire.

L’import local accepte une `FeatureCollection` GeoJSON WGS84 de points `[longitude, latitude]`. Chaque entité doit fournir les propriétés suivantes.

| Propriété | Contenu |
| --- | --- |
| `height` | Hauteur en mètres au-dessus du pied, positive, jusqu’à 1 500 m |
| `ele` | Altitude du pied en mètres, de −500 à 9 000 m |
| `width` | Largeur transversale en mètres, positive, jusqu’à 5 000 m |
| `source` | Provenance non vide |
| `date` | Date du relevé au format AAAA-MM-JJ |
| `name` | Nom facultatif |

La distance et l’azimut sont dérivés de la position du point. La largeur angulaire vaut 2 atan2(largeur / 2, distance). L’import accepte jusqu’à 2 000 000 octets et 5 000 entités par fichier. Les points hors de la plage 1 m à 100 km, incomplets ou incompatibles sont ignorés. Le compteur indique les ajouts par rapport au nombre d’entités du fichier. La limite est de 200 obstacles par position. Les fiches restent locales au navigateur, en mémoire seulement si le stockage local est indisponible. Elles sont associées aux coordonnées exactes de l’observateur.

La provenance est déclarée par l’utilisateur ou par le jeu importé. Aucune couverture urbaine automatique n’est supposée. La représentation 3D des obstacles est schématique et les repères du Soleil et de la Lune sont agrandis pour leur lisibilité. Le maillage reprend les hauteurs réelles disponibles sans exagération verticale. Les cellules incomplètes restent ouvertes. Le panorama et la coupe restent disponibles si WebGL est indisponible.

## Relief, confidentialité et sources

Les tuiles [Terrain Tiles de Mapzen sur AWS Open Data](https://registry.opendata.aws/terrain-tiles/) sont demandées au chargement explicite du relief. Les indices de tuiles révèlent au fournisseur la zone approximative. La recherche géographique, la météo et les fonds de carte conservent leurs propres fournisseurs.

Les PNG [Terrarium](https://github.com/tilezen/joerd/blob/master/docs/formats.md) sont décodés en mètres avec la formule 256 × rouge + vert + bleu / 256 − 32 768. Les tuiles sont au format Web Mercator. Le zoom choisi dépend du rayon et de la latitude et ne dépasse pas 13. Les zones atteignant 85° de latitude absolue sont exclues. Le pas au sol affiché au centre décrit la grille, sans garantie de précision horizontale ou verticale. Des sources de résolution et d’ancienneté différentes peuvent coexister.

Les altitudes négatives sont exclues pour éviter d’assimiler la bathymétrie à la surface de l’eau. Ce choix laisse des lacunes possibles en mer et dans les dépressions terrestres. Une crête étroite, un arbre, un bâtiment proche, un obstacle au-delà du rayon ou entre deux rayons peuvent manquer. Un modèle de surface peut déjà inclure une partie du bâti ou de la végétation.

Le cache en mémoire contient au plus 64 tuiles réutilisables pendant 24 heures et les 24 derniers relevés calculés par position et rayon pendant la session. Actualiser demande de nouvelles tuiles. La date indiquée est la réception la plus ancienne des tuiles utilisées. La date HTTP de modification, si disponible, ne date pas le relevé du terrain. Les crédits détaillés figurent dans le volet des sources et dans la [liste d’attribution de Mapzen](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
