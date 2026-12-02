# Futoshiki - API

Cette page décrit la classe `Futoshiki`, la **façade** du jeu : tout ce qu'il faut pour construire sa propre interface (grille, saisie, vérification) sans connaître le solveur ni le générateur.

```ts
import {Futoshiki} from "pigames"
```

## Principe

- `Futoshiki` contient **l'état d'une partie** : une grille de cellules, avec les valeurs affichées (`given`), les signes d'inégalité entre cellules voisines, et les valeurs saisies par le joueur (`userValue`).
- Les lignes et les colonnes commencent à **0**. La taille va de 1 à 9 (de 3 à 9 pour une grille générée).
- La plupart des méthodes d'édition renvoient la partie elle-même (`this`) et s'enchaînent.
- La façade ne s'occupe pas de l'affichage. Elle ne notifie rien : c'est à l'interface de relire la grille (voir [Brancher une interface](#brancher-une-interface)).

## Démarrage rapide

```ts
// Une grille 6x6 générée, avec une solution unique
const game = new Futoshiki(6)

game.size                 // 6
game.grid[0][0].given     // la valeur affichée (0 = cachée)
game.grid[0][0].right     // '<', '>' ou null : le signe entre (0,0) et (0,1)

// Le joueur saisit une valeur
game.grid[1][2].userValue = 4
game.validateUserValues() // met à jour les contradictions
game.hasContradiction(game.grid[1][2]) // true si la valeur est en conflit
```

Une grille construite à la main, ou lue depuis un texte :

```ts
const game = new Futoshiki()
    .emptyGrid(4)
    .setGiven(0, 0, 3)
    .setSign(1, 1, '>', 'bottom')   // la cellule (1,1) est plus grande que (2,1)

const fromText = new Futoshiki().parse([
    '3 _<_ _',
    '       ',
    '_ _ _ _',
    '  v    ',
    '_ _ _ _',
    '       ',
    '_ _ _ _',
].join('\n'))
```

## Modèle de données

### `FutoshikiCell`

| Champ | Type | Rôle |
|---|---|---|
| `row`, `col` | `number` | position de la cellule |
| `given` | `number` | valeur affichée (donnée de l'énoncé), `0` si cachée |
| `userValue` | `number` | valeur saisie par le joueur, `0` si vide |
| `right` | `'<' \| '>' \| null` | signe entre cette cellule et celle de droite |
| `bottom` | `'<' \| '>' \| null` | signe entre cette cellule et celle du dessous |
| `contradiction` | objet | conflits trouvés par `validateUserValues()` (voir plus bas) |
| `value` | `number` | valeur réelle de la solution ; **non remplie pour l'instant** (toujours `0`) |

- Un signe est toujours porté par la cellule de **gauche** (`right`) ou du **haut** (`bottom`). La dernière colonne n'a pas de `right`, la dernière ligne pas de `bottom`.
- `<` veut dire « cette cellule est plus petite que sa voisine », `>` « plus grande ».
- La valeur affichée d'une cellule est `getCellValue(cell)` : la donnée si elle existe, sinon la saisie du joueur.

### `contradiction`

Rempli par `validateUserValues()` :

| Champ | Vrai quand |
|---|---|
| `value` | la même valeur est dans la ligne ou dans la colonne |
| `right`, `bottom` | le signe porté par la cellule n'est pas respecté |
| `left`, `top` | le signe porté par la voisine (de gauche, du dessus) n'est pas respecté |

`hasContradiction(cell)` renvoie vrai si l'un de ces champs l'est.

### `FutoshikiPuzzle`

L'énoncé seul, sans la saisie du joueur, tel que le solveur le lit :

```ts
interface FutoshikiPuzzle {
    size: number
    givens: number[][]                    // 0 = valeur cachée
    inequalities: {
        right: ('<' | '>' | null)[][]
        bottom: ('<' | '>' | null)[][]
    }
}
```

## Référence

### Création

| Méthode | Rôle |
|---|---|
| `new Futoshiki()` | partie vide (taille 0) : appeler ensuite `emptyGrid`, `generate` ou `parse` |
| `new Futoshiki(size, config?)` | génère directement une grille de `size` (3 à 9) |
| `emptyGrid(size)` | grille vide, de 1 à 9 : aucune valeur, aucun signe |
| `generate(size, config?)` | génère une grille de 3 à 9, à solution unique |
| `parse(text)` | lit une grille depuis un texte (voir ci-dessous) |

`config` est un `Partial<FutoshikiConfig>` (voir [Options de la génération](#options-de-la-génération)).

**Format du texte de `parse`** : `2n-1` lignes de `2n-1` caractères (les lignes plus courtes sont complétées par des espaces). Les lignes et colonnes du texte commencent à 0 :

| Ligne | Colonne | Contenu |
|---|---|---|
| paire | paire | une valeur de 1 à n, ou `_` pour une cellule vide (`0` et l'espace sont aussi lus comme vides) |
| paire | impaire | `<`, `>` ou espace : le signe entre deux cellules d'une ligne |
| impaire | paire | `^` (la cellule du haut est plus petite), `v` (la cellule du haut est plus grande) ou espace |
| impaire | impaire | espace |

### Lecture

| Méthode | Rôle |
|---|---|
| `size` | nombre de lignes (et de colonnes) |
| `grid` | les cellules, `grid[row][col]` ; c'est le tableau interne, pas une copie |
| `getRow(row)` / `getColumn(col)` | les cellules d'une ligne ou d'une colonne |
| `getAdjacentCell(row, col, direction)` | la voisine (`'top'`, `'bottom'`, `'left'`, `'right'`), ou `null` au bord |
| `getCellValue(cell)` | la valeur affichée : la donnée, sinon la saisie du joueur (`0` si vide) |
| `isGiven(row, col)` | vrai si la valeur de la cellule fait partie de l'énoncé |
| `hasContradiction(cell)` | vrai si la dernière validation a trouvé un conflit sur cette cellule |
| `toPuzzle()` | l'énoncé (`FutoshikiPuzzle`), copié : le modifier ne change pas la partie |

### Édition de l'énoncé

| Méthode | Rôle |
|---|---|
| `setGiven(row, col, value)` | fixe la valeur affichée (1 à `size`) ; `0` la retire |
| `clearGiven(row, col)` | cache la valeur affichée |
| `setSign(row, col, sign, direction)` | pose `'<'`, `'>'` ou `null` entre la cellule et sa voisine de droite (`'right'`) ou du dessous (`'bottom'`) |

### Validation de la saisie

| Méthode | Rôle |
|---|---|
| `validateCoordinates(row, col)` | lève une erreur si la cellule est hors de la grille |
| `validateUserValues()` | remet à zéro les contradictions, puis relève : valeur en double dans une ligne ou une colonne, signe non respecté |

`validateUserValues()` ne contrôle que les cellules qui ont une valeur, et ne compare **pas** avec la solution : une grille peut être sans conflit et fausse.

### Erreurs

| Cas | Erreur |
|---|---|
| taille hors des limites | `RangeError` |
| ligne, colonne ou valeur hors des limites | `RangeError` |
| signe autre que `<`, `>`, `null` ; direction autre que `right`, `bottom` ; signe sur la dernière ligne ou colonne | `Error` |
| texte de `parse` invalide | `Error`, avec la ligne et la colonne du texte dans le message |

Une exception : `isGiven(row, col)` ne vérifie pas les coordonnées (hors grille, elle lève une `TypeError`).

## Brancher une interface

La grille `grid[row][col]` suffit pour afficher. Pour un affichage avec les signes entre les cellules, il faut une grille de `2 * size - 1` lignes et colonnes (c'est le même plan que le format de `parse`) :

- ligne paire, colonne paire : la cellule `grid[row / 2][col / 2]`
- ligne paire, colonne impaire : le signe `right` de la cellule `grid[row / 2][(col - 1) / 2]`
- ligne impaire, colonne paire : le signe `bottom` de la cellule `grid[(row - 1) / 2][col / 2]`

Exemple de boucle de jeu (la page [Futoshiki](./index.md) fait exactement cela avec Vue) :

```ts
const game = new Futoshiki(6)

// 1. afficher : lire game.grid, avec game.getCellValue(cell)

// 2. saisir : ignorer les cellules de l'énoncé
function onCellClick(row: number, col: number, value: number) {
    if (game.isGiven(row, col)) return

    game.grid[row][col].userValue = value
    game.validateUserValues()
    // 3. relire la grille : colorer les cellules pour lesquelles
    //    game.hasContradiction(cell) est vrai, et les signes de cell.contradiction
}
```

**Réactivité** : `grid` est le tableau interne. Avec Vue, il se rend réactif avec `reactive(game.grid)` ; la méthode `validateUserValues()` modifie alors les cellules, et l'affichage suit. Il n'y a pas d'événements : pour une autre bibliothèque, relire la grille après chaque appel.

## Options de la génération

`new Futoshiki(size, config)` et `generate(size, config)` donnent `config` au solveur, qui est appelé pour chaque indice que le générateur essaie de cacher :

| Option | Défaut | Rôle |
|---|---|---|
| `subsets` | `true` | cherche les sous-ensembles nus (plus de logique, moins d'hypothèses) |
| `guesses` | `true` | autorise les hypothèses quand la logique ne suffit pas |
| `maxGuesses` | `Infinity` | nombre maximal d'hypothèses pour chaque vérification |

`maxGuesses` est le réglage utile : quand il est atteint, l'unicité n'est pas prouvée, donc le générateur garde l'indice. La grille reste à solution unique et il y a à peu près autant d'indices, mais la génération est bien plus rapide et plus régulière. Un `maxGuesses` bas borne aussi la difficulté : toute grille générée se résout avec au plus ce nombre d'hypothèses.

Temps de génération moyens, en millisecondes (ordre de grandeur sur la machine de développement) :

| Taille | Défaut | `maxGuesses: 2` |
|---|---|---|
| 3 à 5 | 1 à 12 | 1 à 7 |
| 6 | 25 | 20 |
| 7 | 130 | 40 |
| 8 | 1 100 (jusqu'à 13 000) | 95 |
| 9 | 2 000 (jusqu'à 5 500) | 180 |

La génération est **synchrone** : sur 8 et 9, sans `maxGuesses`, elle bloque l'interface pendant plusieurs secondes.

## Résoudre une grille

Le solveur est indépendant de la partie. Il lit un `FutoshikiPuzzle` (donc `game.toPuzzle()`) et ne le modifie pas :

```ts
import {solveFutoshiki} from "./futoshiki/futoshiki.solver"

const result = solveFutoshiki(game.toPuzzle())
```

| Champ | Sens |
|---|---|
| `unique` | vrai si la grille a exactement une solution (prouvé par une recherche complète) |
| `solution` | une solution (la première trouvée), ou `null` s'il n'y en a pas |
| `unresolved` | vrai si aucune solution n'a été trouvée : grille impossible, ou recherche interrompue |
| `ambiguousCells` | grille à plusieurs solutions : les cellules que la logique n'a pas pu déterminer ; grille impossible : une cellule avec un masque `0` ; sinon vide |

Le solveur n'est pas exporté par `src/index.ts` pour l'instant.

## Ce qui manque encore à la façade

- **La solution.** `cell.value` est censé contenir la valeur réelle, mais il n'est jamais rempli. Sans lui, pas de « vérifier », pas d'indice, pas de « révéler ».
- **Une saisie encapsulée.** La saisie passe par `grid[row][col].userValue = ...` sans contrôle : il n'y a pas de `setUserValue(row, col, value)` qui refuse une case de l'énoncé ou une valeur hors de `1..size`, ni de `clearUserValue`.
- **Savoir si la partie est terminée et juste.** Rien ne dit si la grille est complète (`isComplete`) ni si elle est correcte (`isSolved`). La page [Futoshiki](./index.md) teste seulement que toutes les cases ont une valeur, même fausse.
- **Les contradictions en bloc.** `validateUserValues()` ne renvoie rien ; il faut parcourir la grille avec `hasContradiction`. Il manque un résultat direct (`hasAnyContradiction`, liste des cellules fautives).
- **Les notes (candidats).** Le joueur ne peut pas noter les valeurs possibles d'une cellule.
- **Annuler / refaire, recommencer.** Pas d'historique, et pas de `resetUserValues()` pour effacer la saisie.
- **Sauvegarder et recharger une partie.** `parse` lit l'énoncé en texte, mais il n'y a pas de `toString()` (texte), ni de `fromPuzzle(puzzle)`, ni de sérialisation de la saisie du joueur.
- **Générer sans bloquer.** `generate` est synchrone et ne peut pas être annulé ; il faut un worker ou une version asynchrone pour 8 et 9.
- **Choisir la difficulté.** Le seul levier est `maxGuesses` ; il n'y a pas de niveaux (facile, moyen, difficile) ni de mesure de la difficulté d'une grille.
- **Un accès au solveur.** Résoudre ou compter les solutions d'une grille saisie à la main passe par un import interne ; la façade n'a pas de `solve()` ni de `isUnique()`.
- **Les exports.** `src/index.ts` n'exporte que la classe `Futoshiki` : les types (`FutoshikiCell`, `FutoshikiPuzzle`, `FutoshikiConfig`, `FutoshikiInequalityType`, `CellDirection`, `RowCol`) et `solveFutoshiki` ne sont pas accessibles depuis `pigames`.
- **Un accès uniforme aux signes.** Lire le signe entre deux cellules oblige à savoir lequel est à gauche ou en haut ; il manque un `getSign(row, col, direction)`.
- **Des notifications.** Pas d'événement de changement : l'interface doit relire la grille elle-même.
- **Une petite incohérence.** `isGiven(row, col)` ne contrôle pas ses coordonnées, contrairement aux autres méthodes.
