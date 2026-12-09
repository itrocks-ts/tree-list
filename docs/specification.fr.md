# Spécification de tree-list
Ce document couvre la représentation dans List et la recette commune. La spécification de tree-property
décrit la déclaration du parent, le stockage des chemins et leur maintenance.

Les sections numérotées reprennent le cahier initial. L’intégration actuelle prend aussi en charge Nested Set,
ajouté au périmètre de tree-property après la rédaction du cahier.

## 7. Package @itrocks/tree-list

### 7.1. Extension optionnelle de List

Le package `@itrocks/tree-list` vient étendre `@itrocks/list`.

La fonctionnalité arborescente ne doit pas être intégrée directement dans le cœur de `@itrocks/list`.

Privilégier les mécanismes d'extension existants.

Si des modifications de `@itrocks/list` sont indispensables, elles doivent être :

- Minimales.
- Génériques.
- Indépendantes de la notion d'arborescence.
- Utilisables par d'autres extensions si nécessaire.
- Sans incidence sur le comportement habituel des listes.

Une liste ne contenant aucune colonne arborescente doit continuer à fonctionner exactement comme auparavant.

### 7.2. Sélection des colonnes

Une propriété décorée par `Tree` doit pouvoir être sélectionnée comme colonne d'une liste, au même titre que les autres propriétés de l'objet métier.

Aucun ajout automatique de cette colonne n'est demandé.

La propriété parent reste une propriété ordinaire, pouvant être affichée dans sa propre colonne avec son comportement habituel.

Il doit donc être possible d'afficher simultanément :

- La colonne parent, présentant l'objet parent.
- La colonne arborescente, présentant graphiquement la hiérarchie.
- Les autres propriétés de l'objet.

La colonne arborescente ne doit pas afficher la valeur technique brute du chemin matérialisé.

### 7.3. Représentation graphique

La colonne arborescente représente la hiérarchie au moyen :

- D'une indentation correspondant aux niveaux représentés.
- De lignes verticales.
- De coudes et d'embranchements reliant graphiquement les objets.

La représentation doit être sobre, lisible et cohérente avec l'interface existante d'IT.rocks.

Le trait horizontal rejoint un petit losange centré sur le départ du trait vertical des enfants. Le texte
`@Representative` de l’objet suit le losange dans la même cellule.

```text
Tree
◆ Projet A
├──◆ Fonctionnalité A
│  ├──◆ Ticket A.1
│  └──◆ Ticket A.2
└──◆ Fonctionnalité B
   └──◆ Ticket B.1
◆ Projet B
└──◆ Fonctionnalité C
```

Chaque cellule active contient un SVG. La bordure inférieure est conservée sur la dernière ligne affichée.

### 7.4. Activation du rendu arborescent

Le rendu arborescent suit l'ordre de tri courant de la liste.

Le clic sur l'en-tête de cette colonne utilise le mécanisme de tri habituel de List.

Lorsque l'utilisateur trie la liste selon une autre propriété, un enfant est relié à son parent direct si
celui-ci occupe la ligne immédiatement au-dessus ou au-dessous. Un parent peut être relié à ses deux voisins.

### 7.5. Direction du tri

Utiliser le fonctionnement standard du tri ascendant et descendant de List.

En tri ascendant, les parents précèdent leurs descendants.

En tri descendant, l'intégralité de l'ordre arborescent est inversée. Les descendants précèdent donc leurs parents.

Le rendu graphique doit s'adapter à cette inversion.

Ne pas introduire de traitement spécifique visant à inverser uniquement l'ordre des frères tout en conservant les parents avant leurs descendants.

Cette simplification est volontaire pour la première version.

### 7.6. Plusieurs colonnes arborescentes

Une liste peut contenir plusieurs colonnes correspondant à différentes arborescences.

Chaque colonne arborescente affiche ses propres embranchements à partir des lignes chargées.

## 8. Recherche et filtrage

Les filtres habituels de List renvoient les objets satisfaisant l'ensemble des critères. Les préfixes facultatifs
`↑`, `↓` et `↔` ajoutent respectivement les parents directs, les enfants directs et les frères ayant le même
parent. `⇈` ajoute tous les ancêtres et `⇊` tous les descendants. `↑↑` et `↓↓` ont le même effet lorsque les deux
flèches sont consécutives dans une même saisie. Les préfixes se cumulent dans tous les champs de recherche, y
compris une colonne sans critère propre.

La recherche globale affiche les préfixes des colonnes dans leurs valeurs, par exemple `ticket:⇈⇊↔#104N`.
Modifier une valeur depuis l'une des saisies la reporte dans l'autre. `↓↔` ajoute les enfants directs des résultats
et leurs frères. `↔↓` ajoute aussi les enfants directs de ces frères. `⇊↔` et `↔⇊` suivent la même règle pour
les descendants à tous les niveaux. Une flèche ajoutée par bouton s'insère à la position du curseur dans le préfixe,
ou à sa fin si le curseur est dans le critère.

Les préfixes s'appliquent à l'ensemble des critères. Tree-list projette les identifiants des résultats directs et
les identifiants de parent nécessaires. Pour une recherche à tous les niveaux, le parcours suit la relation parent
par lots successifs, sous les restrictions de la liste. List compte et charge les résultats élargis sous ces
mêmes restrictions. Pour une classe déclarant plusieurs arbres, la recherche inclut les proches dans chacun de
ces arbres.

Représenter les relations hiérarchiques entre les objets effectivement présents dans les résultats.

Ne pas dessiner de liaison fictive vers un parent absent.

Ne pas introduire de mécanisme de jalons, de checkpoints, de regroupement spécial ou de remontée sélective des ancêtres.

Le traitement graphique exact des niveaux manquants est laissé à l'implémentation. Il doit rester simple, lisible et ne pas suggérer de relations parent-enfant inexistantes.

## 9. Défilement continu

Les listes d'IT.rocks utilisent un mécanisme de chargement progressif des résultats lors du défilement, et non une pagination classique avec des pages numérotées.

Conserver ce fonctionnement.

Une arborescence peut commencer dans un lot de résultats et se poursuivre dans un lot chargé ultérieurement.

Le rendu doit assurer la continuité graphique des embranchements entre ces différents lots.

Lorsque cela est nécessaire, transmettre les informations complémentaires permettant de reprendre correctement la représentation de l'arborescence.

Le chemin du dernier objet chargé, éventuellement accompagné de son identifiant, peut servir de référence pour reprendre le chargement si cette approche est compatible avec les mécanismes existants.

Le navigateur peut conserver les informations utiles provenant des lignes précédemment chargées.

Il peut également être nécessaire de fournir une information indiquant quelles branches se poursuivent au-delà du dernier résultat actuellement chargé.

Ne pas charger l'intégralité de l'arborescence uniquement pour calculer son rendu graphique.

Ne pas remplacer le mécanisme existant de chargement progressif par un mécanisme spécifique aux arborescences.

Les éventuelles informations complémentaires ne doivent être calculées et transmises que lorsque la représentation arborescente est effectivement nécessaire.

## 10. Périmètre de la première version

La première version est limitée à la représentation graphique des arborescences dans les listes.

Les fonctionnalités suivantes sont explicitement hors périmètre :

- Dépliage et repliage des branches.
- Chargement des enfants à la demande par dépliage.
- Déplacement des objets par glisser-déposer.
- Réorganisation manuelle des frères indépendamment de l'ordre de tri métier.
- Ajout automatique des ancêtres aux résultats de recherche.
- Jalons et checkpoints hiérarchiques.
- Inversion du seul ordre des frères lors d'un tri descendant.
- Création de propriétés implicites ou virtuelles dans les classes métier.
- Implémentation de plusieurs algorithmes arborescents.
- Infrastructure générique de sélection dynamique d'algorithmes.

Ne pas anticiper leur implémentation par l'ajout d'abstractions ou de mécanismes inutilisés.

## 11.2. Tests de tree-list

Couvrir notamment :

- Une liste sans colonne arborescente.
- Une liste contenant une colonne arborescente non utilisée pour le tri.
- Une liste triée selon une arborescence.
- Le tri ascendant.
- Le tri descendant.
- Le changement de colonne de tri.
- Une recherche excluant certains parents.
- Une recherche ne retournant que des objets profonds.
- Des préfixes cumulés sur plusieurs champs, dont un sans critère propre, avec des restrictions de liste.
- Plusieurs colonnes arborescentes dans une même liste.
- La continuité graphique entre plusieurs lots de résultats.
- L'absence de régression du fonctionnement habituel des listes.

## 13. Critères d'acceptation

La fonctionnalité est considérée comme opérationnelle lorsqu'un développeur peut :

1. Déclarer une relation parent dans une classe métier.
2. Déclarer une propriété arborescente associée au moyen du décorateur `Tree`.
3. Obtenir son stockage et sa maintenance automatique dans MySQL.
4. Ajouter cette propriété comme colonne d'une liste.
5. Cliquer sur son en-tête pour obtenir une représentation arborescente respectant l'ordre de tri métier.
6. Inverser le tri en utilisant le comportement habituel de List.
7. Trier selon une autre colonne et conserver les liens directs entre lignes voisines.
8. Filtrer les résultats et ajouter à la demande les parents directs, les enfants directs ou les frères.
9. Parcourir une liste importante par défilement continu sans rupture graphique des embranchements.
10. Modifier la hiérarchie des objets sans compromettre la cohérence des données arborescentes.

L'ensemble doit être obtenu avec deux packages optionnels, un minimum de modifications du framework existant, un code lisible et un nombre minimal d'abstractions.

## Intégration retenue

- `@itrocks/list` fournit un point d’extension générique appelé pour la liste initiale, le flux de défilement et
  les cellules ajoutées par le sélecteur. `@itrocks/tree-list` l’active séparément. Les recherches, leurs restrictions,
  l’interface de tri et les lots restent gérés par List. Quand le tri arborescent mène, la requête ordonne selon
  la valeur arborescente puis l’identifiant, tous deux dans le même sens. Les valeurs arborescentes non vides sont
  uniques et les valeurs nulles transitoires suivent l’ordre des identifiants. Cet ordre vise à permettre au moteur
  d’exploiter l’index d’arborescence au lieu de trier tous les résultats par une seconde propriété métier.
  [Activation](dependencies.md) · [Rendu serveur](../src/tree-list.ts)
- Les données géométriques viennent de `@itrocks/tree-property`. Le SVG de chaque cellule active porte la clé
  opaque de l’objet, celle du parent et la profondeur. Le navigateur décode les clés URI et relie les enfants à
  leurs parents directs. List fournit aussi un `ReflectPropertyPath` lié à l’instance de la ligne pour afficher
  son texte `@Representative`.
  [Rendu serveur](../src/tree-list.ts) · [Rendu navigateur](../src/front/build.ts)
- La géométrie est commune à Materialized Path et Nested Set. Elle s’appuie sur l’ordre des lignes, la profondeur
  et les clés de parent. Une clé Nested Set peut être indépendante de celle de ses ancêtres. La continuité des
  traits ne suppose donc aucune correspondance entre préfixes. Aucun réglage List ne change après la
  reconstruction dans l’autre format. [Calcul des traits](../src/front/tree-lines.ts)
- En tri ascendant, le parent précède ses enfants. Un enfant chargé ultérieurement peut prolonger la branche dans
  un lot antérieur. En tri descendant, les traits apparaissent dès que le parent correspondant est chargé. Le
  navigateur utilise les lots de List, sans requête supplémentaire. Quand une autre colonne pilote le tri,
  le navigateur compare chaque ligne à la précédente, y compris à la jonction de deux lots. [Calcul des traits](../src/front/tree-lines.ts)

## Relecture critique

- **Continuité pendant des modifications.** Le chargement de List repose sur un décalage dans les résultats.
  Des créations, suppressions ou déplacements entre deux lots peuvent modifier l’ensemble parcouru. La continuité
  est à vérifier sur un parcours stable. Une éventuelle garantie de navigation sur un instantané demanderait une
  décision distincte concernant List.
- **Coût des derniers lots.** Sur le jeu d’essai de 60 000 lignes, le moteur a utilisé l’index arborescent pour le
  premier lot de 50 lignes. Au décalage 59 950, le plan a parcouru puis trié les 60 000 lignes. Cette observation
  concerne le plan de la requête SQL et mérite d’être reproduite pour les deux formats et avec les filtres usuels.
- **Capacité des listes longues.** Les traits sont traités au fil des lots, le navigateur conserve le tableau comme
  pour les autres listes. Les liens entre lignes utilisent un index en mémoire des clés déjà chargées en ascendant
  et des enfants en attente de leur parent en descendant. Avec un autre tri, il suffit de mémoriser la
  dernière ligne de chaque colonne arborescente. Sur un même lot chargé avec les deux formats, comparer les
  traits, le temps du premier affichage, du chargement des lots et la mémoire du navigateur. Ajouter une recherche
  qui ne retient que des lignes profondes, ainsi qu’une branche dont le parent arrive dans un lot ultérieur.
- **Colonnes imbriquées.** La géométrie représente l’arborescence de la classe listée. Le sélecteur générique peut
  également proposer une propriété arborescente traversant une relation, avec des chemins répétés entre plusieurs
  objets de la liste. Vérifier dans la recette que ces colonnes ne dessinent pas de rattachements trompeurs.
- **Profondeur à l’écran.** L’indentation augmente avec la profondeur de stockage, y compris après un filtrage qui
  écarte des parents. Tester la largeur occupée et l’accès au sujet d’un objet très profond, sur un écran étroit
  comme sur un écran large.
