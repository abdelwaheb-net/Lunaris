# Lunaris 15.0 · Hilal Camera

## Préparer une prise de vue

Ouvrir **Hilal → Studio photo du Hilal** (`/hilal/camera`). Le bouton du lieu ouvre le planificateur. La date est celle du lieu choisi. Le curseur utilise son fuseau horaire. Les raccourcis du coucher solaire et de l’heure suggérée reprennent les éphémérides Hilal.

1. Sélectionner un capteur ou saisir ses dimensions physiques et le nombre de pixels actifs. Pour un smartphone, entrer la focale physique de l’objectif actif. Le mode de regroupement des photosites et le recadrage logiciel peuvent changer l’image utile.
2. Renseigner la focale avant convertisseur, le nombre d’ouverture minimal puis l’ouverture de travail. Le champ Ø max correspond au diamètre utile maximal de la pupille. Une mise au point de 0 m désigne l’infini.
3. Glisser dans le viseur pour orienter l’appareil. Le bouton Lune réactive le suivi du centre lunaire. Les trois curseurs règlent l’azimut, la hauteur et la rotation de l’image. Le réticule, les tiers et les indications hors champ restent extérieurs à l’image exportée.
4. Choisir un exemple d’exposition, puis adapter la pose, l’ouverture et la sensibilité. L’histogramme représente l’aperçu affiché. Le carré sombre indique les pixels dont la luminance est inférieure à 2 sur 255 et le carré clair ceux qui saturent au moins un canal. La mesure est une moyenne du cadre, une moyenne pondérée au centre ou une mesure dans la zone centrale. Elle n’impose aucun réglage.
5. Dans **Comparaison photo**, comparer plusieurs focales ou capteurs. Enregistrer une configuration, éventuellement avec la scène et le lieu. Il est ensuite possible de réutiliser séparément le boîtier, l’objectif ou l’exposition. Une étoile place un favori en tête. La comparaison personnelle accepte jusqu’à trois sélections en plus du réglage courant.

**Sécurité.** Attendre la disparition complète du Soleil et ne jamais orienter un instrument optique ou une caméra vers le Soleil sans filtre solaire adapté à l’instrument, placé à l’avant. La simulation ne permet pas de décider si une visée est sûre. Voir les [précautions de la NASA](https://science.nasa.gov/eclipses/safety/).

## Bibliothèque et données personnelles

Les profils décrivent un capteur, avec résolution photo maximale et plafond ISO standard lorsqu’il est applicable. Le choix d’un profil ne valide aucune combinaison d’objectifs, de montures ou de formats. Un changement de type manuel conserve les nombres visibles comme base de saisie. Entrer les caractéristiques du matériel réel avant d’interpréter les résultats.

| Profil | Zone nominale ou active | Image de référence | Référence |
| --- | --- | --- | --- |
| Canon EOS R7 | 22,3 × 14,8 mm | 6 960 × 4 640 | [Manuel Canon](https://cam.start.canon/en/C005/manual/html/UG-10_Reference_0100.html) et [sensibilité en photo](https://www.usa.canon.com/shop/p/eos-r7) |
| Nikon D850 | 35,9 × 23,9 mm | 8 256 × 5 504 | [Nikon Imaging](https://imaging.nikon.com/imaging/lineup/dslr/d850/) et [Nikon USA](https://www.nikonusa.com/p/d850/1585/overview) |
| ZWO ASI178MC | 3 096 × 2,4 µm et 2 080 × 2,4 µm | 3 096 × 2 080 | [Guide des caméras ZWO](https://www.zwoastro.com/2019/08/02/asi-planetary-camera-selection-guide/) |

Les dimensions ZWO sont dérivées du pas des photosites. Cette caméra s’utilise avec un gain. Un plafond ISO à zéro désigne un plafond inconnu ou inapplicable. Le réglage ISO approximatif du rendu n’établit aucune conversion matérielle gain–ISO. Pour les capteurs dont les dimensions sont arrondies, le pas calculé en divisant chaque dimension par le nombre de pixels est une approximation.

Le dernier réglage et jusqu’à 40 fiches utilisent le stockage local de Lunaris. L’option d’enregistrement de scène inclut les coordonnées exactes, le fuseau, la date, l’instant, les réglages atmosphériques, l’orientation et le dégagement lunaire. Sans cette option, la fiche enregistre uniquement la configuration. La réouverture d’une scène recalcule les astres et utilise le profil géographique actuellement disponible. La comparaison historique conserve le Δh enregistré et utilise un horizon plat pour les miniatures, sans archiver le maillage.

## Optique

Toutes les longueurs optiques sont converties en millimètres. Le champ utile suit le format choisi puis le recadrage numérique centré. Les pixels sont conservés à leur taille d’origine. Modifier le pas indiqué en µm ajuste la dimension physique à résolution constante. La focale effective f et le nombre d’ouverture effectif N incluent les multiplicateurs optiques idéaux.

- Pour une dimension utile d, champ rectilinéaire = 2 atan(d / (2f)). Le même calcul est appliqué aux axes horizontal, vertical et diagonal.
- Facteur de recadrage total = diagonale de 36 × 24 mm divisée par la diagonale utile. L’équivalent 35 mm accompagne la focale physique.
- Pour un pas p, échantillonnage au centre = 2 atan(p / (2f)), converti en secondes d’arc par pixel.
- Pour un diamètre angulaire lunaire δ, diamètre sur l’axe = 2f tan(δ/2) / p. L’épaisseur centrale éclairée est estimée en multipliant ce diamètre par la fraction éclairée. Les coordonnées X et Y du centre dans le cadre tiennent compte de l’orientation et de la rotation. L’origine se trouve dans le coin supérieur gauche.
- À 550 nm, la séparation de Rayleigh vaut 1,22 λ / D radians et le diamètre du premier anneau sombre d’Airy vaut 2,44 λ N dans le plan focal. D est le diamètre de la pupille d’entrée. Pour une mise au point finie à la distance L, le diamètre du flou d’un objet à l’infini suit l’approximation de lentille mince D f / (L − f).
- Sur trépied fixe, la projection du centre lunaire à une seconde d’intervalle donne le déplacement en pixels par seconde. Le viseur conserve la même direction pendant ce calcul, y compris en suivi d’affichage. Le temps pour un pixel est l’inverse de cette vitesse. L’extrapolation linéaire perd de sa pertinence sur les poses longues. Le dessin de la traînée est limité à 220 pixels d’aperçu et 32 échantillons.
- L’avertissement de résolution tient compte d’un échantillonnage de deux pixels, du critère de Rayleigh et de la comparaison de l’épaisseur avec les flous estimés. Les flous de diffraction, de défocalisation et de turbulence sont combinés quadratiquement à titre indicatif. Cette aide ne prédit ni la détection ni le contraste réel.

## Rendu et conditions

Le moteur réutilise les vecteurs Soleil–Lune, l’orientation et la libration du Studio. L’éclairage de l’hémisphère visible est recalculé selon la date avec le fond de surface lunaire déjà intégré à Lunaris ([NASA / GSFC, LROC et ASU](https://science.nasa.gov/svs/cgi-moon-kit/)). En l’absence de texture, le même calcul s’applique à une surface neutre. Le relief et les obstacles connus sont projetés depuis [Hilal Horizon](LUNARIS-14.md). Une référence horizontale est utilisée lorsque les hauteurs sont inconnues. Consulter la couverture et le statut local avant d’interpréter le profil.

Les modes œil nu et jumelles reprennent les champs pédagogiques du Studio. Les métriques du capteur et les comparaisons restent photographiques. Les modes téléobjectif et télescope proposent des optiques de départ modifiables. Le transfert depuis le simulateur reprend le mode, la rotation, la luminosité relative et une approximation du scénario atmosphérique. Le Studio apporte ses réglages de ciel, sa focale ou un champ équivalent indicatif. Le zoom d’affichage du disque ne détermine aucune focale physique.

EV₁₀₀ = log₂(N² / t) − log₂(ISO / 100), avec t en secondes. Le rendu utilise une référence graphique de 10 EV, une compensation d’affichage et un exposant de 1/2,2. La balance en kelvins modifie la teinte de façon approximative. Le grain, les nuages, la diffusion, l’effet de l’humidité et la luminosité du ciel sont illustratifs. Le bruit de lecture, la saturation brute du capteur, le rendement quantique, les aberrations, le traitement logiciel et les pertes de transmission propres au matériel ne sont pas mesurés.

La météo affiche séparément les prévisions Open-Meteo et CAMS disponibles et leur horaire. Le bouton d’horaire change l’instant demandé, sans requête à chaque image de l’animation. Seules les valeurs disponibles de nébulosité et d’humidité sont copiées sur action explicite. Elles restent modifiables. Les curseurs d’aérosols, de transparence et de turbulence ne sont pas des mesures locales.

Les formats RAW, JPEG, TIFF et FITS décrivent l’intention photographique. Le téléchargement fournit une simulation PNG de 1 440 pixels maximum sur le grand côté, ou 1 024 hors mode haute résolution. Il ne génère pas de fichier brut de boîtier. Les données du rapport scientifique décrivent le réglage actif. Les classes astronomiques, les couchers et la fenêtre d’observation conservent les règles de Lunaris. Aucune exposition ne garantit une photographie réussie.
