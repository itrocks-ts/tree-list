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

[Specification and review](docs/specification.md)
