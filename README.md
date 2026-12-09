[![npm version](https://img.shields.io/npm/v/@itrocks/tree-list?logo=npm)](https://www.npmjs.org/package/@itrocks/tree-list)
[![npm downloads](https://img.shields.io/npm/dm/@itrocks/tree-list)](https://www.npmjs.org/package/@itrocks/tree-list)
[![GitHub](https://img.shields.io/github/last-commit/itrocks-ts/tree-list?color=2dba4e&label=commit&logo=github)](https://github.com/itrocks-ts/tree-list)
[![issues](https://img.shields.io/github/issues/itrocks-ts/tree-list)](https://github.com/itrocks-ts/tree-list/issues)
[![discord](https://img.shields.io/discord/1314141024020467782?color=7289da&label=discord&logo=discord&logoColor=white)](https://25.re/ditr)

# tree-list

Displays recursive object hierarchies in list columns.

## Usage

Install `@itrocks/tree-list` and activate it in your application. [Dependency configuration](docs/dependencies.md)

Declare and persist a tree using [@itrocks/tree-property](https://github.com/itrocks-ts/tree-property). Add its
property to a list using the [column selector](https://github.com/itrocks-ts/list). The parent field remains an
ordinary column and can be displayed separately. Use the usual `@List` declaration to set the initial columns
for the class.

Each tree column draws its hierarchy beside each object's `@Representative` text in the current list order.
Click its heading to sort by the tree. Clicking again reverses the entire order, putting descendants before
their parents. When sorting by another column, a child connects to its direct parent if it is in the row
immediately above or below.

Filtering a tree column searches the owning object's `@Representative` fields. A branch links a child to its
immediate parent when both rows are loaded. Loading more rows can complete branches across the boundary between batches.

Use `@Tree('parent', 'outlineRole')` to show the label in bold when `outlineRole` is set. Supply a CSS class, inline
style or synchronous callback as the appearance. The callback receives the field's value and can read direct visible
scalar properties of a related record. A string containing `:` is applied as an inline style. When the tree column is
shown, the list loads the fields in a separate query for the returned records, including on adding the column.

Drag a row from its tree column to move it with its descendants. The upper and lower thirds of a target cell
place the row among the target's siblings. The middle third makes the row a child of the target. A blue line marks
the hovered edge, and its branch and diamond show the destination level. With `@Tree('parent', true)`, a sibling
drop sets the manual position and a child drop appends to the target's children. With automatic sorting, the list
places the moved row according to its current sort.

Prefix the value of a column or a named criterion in the general search with `↑` for direct parents, `↓` for
direct children or `↔` for siblings that share a parent. Use `⇈` for all ancestors and `⇊` for all descendants.
The adjacent pairs `↑↑` and `↓↓` are aliases for `⇈` and `⇊`. Each vertical button on a focused tree column filter
cycles from off to direct, then to all levels and back to off. The sibling button toggles `↔`. A new arrow goes
at the caret within the prefix or at the end of the prefix when the caret is in the criterion.

The column value `⇈⇊↔#104N` appears as `ticket:⇈⇊↔#104N` in the general search. Edit either field to change the value.
`⇊↔` adds descendants of the matches plus their siblings. `↔⇊` also includes the siblings' descendants. The same
order applies to `↓` for direct children. Enter arrows on their own in one column to expand the criteria in the
other fields.
Tree-list finds the rows that satisfy the full search, then adds the requested relatives under the same access
restrictions. When several trees are declared, the symbols apply to each parent relation.

[Specification and review](docs/specification.md)
