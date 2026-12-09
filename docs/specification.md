# tree-list specification

[Version française](specification.fr.md)

This document covers rendering in List and shared acceptance testing. The tree-property specification
covers the parent declaration and how paths are stored and maintained.

The numbered sections reflect the original brief. The current integration also supports Nested Set,
which was added to the scope of tree-property after the brief was written.

## 7. The `@itrocks/tree-list` package

### 7.1. Optional List extension

`@itrocks/tree-list` extends `@itrocks/list` through its existing extension points. Keep the tree
feature outside List's core. Any required changes to List must be minimal, generic and independent of
trees, available to other extensions and transparent to ordinary lists. Lists without tree columns
must retain their usual behaviour.

### 7.2. Column selection

A property decorated with `Tree` must be available in the column selector like any other business
property. Users select it explicitly. The parent relation remains an ordinary property with its usual
display behaviour.

A list can show the parent object column, the graphical tree column and other properties together.
The tree column displays the hierarchy in place of the raw materialised path.

### 7.3. Graphical representation

The tree column uses indentation, vertical lines, elbows and junctions to connect objects at the
appropriate levels. Keep the display simple, readable and consistent with the existing it.rocks
interface.

A horizontal line meets a small diamond centred where the vertical line for children begins. The
object's `@Representative` label follows the diamond in the same cell.

```text
Tree
◆ Project A
├──◆ Feature A
│  ├──◆ Ticket A.1
│  └──◆ Ticket A.2
└──◆ Feature B
   └──◆ Ticket B.1
◆ Project B
└──◆ Feature C
```

Each active cell contains an SVG. The last displayed row retains its bottom border.

### 7.4. Activating tree rendering

Rendering follows the current list order. Clicking the tree column header uses List's usual sort
mechanism.

With another property as the sort key, connect a child to its direct parent when the parent is in
the row immediately above or below it. A parent can connect to both neighbours.

### 7.5. Sort direction

Use List's standard ascending and descending sort behaviour. In ascending order, parents appear
before descendants. Descending order reverses the whole tree, so descendants appear before parents.
The graphic must follow that reversal.

Sorting siblings in reverse while keeping parents first is outside the first release.

### 7.6. Multiple tree columns

A list may contain columns for several independent trees. Each tree column draws its own branches
from the loaded rows.

## 8. Search and filtering

The usual List filters return rows that satisfy the full set of criteria. The optional search prefixes
`↑`, `↓` and `↔` add direct parents, direct children and siblings with a shared parent, respectively.
`⇈` adds all ancestors and `⇊` adds all descendants. Adjacent `↑↑` or `↓↓` in one input have the same effect.
The prefixes can be combined in any search field, including a column with no criterion of its own.

The general search displays each column's prefixes in its value, for example `ticket:⇈⇊↔#104N`. Editing the value
in either field synchronises it with the other. `↓↔` adds direct children of the matches and their siblings.
`↔↓` also adds direct children of those siblings. `⇊↔` and `↔⇊` follow the same rule for all descendants.
A button inserts a new arrow at the caret in the prefix or at the end of the prefix when the caret is in the criterion.

Apply the prefixes to the full search. Tree-list projects match identities and the requested parent identities.
For all-level searches, it follows the parent relation in batches under the mandatory scope. List also applies
that scope to the expanded count and feed. For a class with several trees, include relatives across its declared
parent relations.

Draw links between objects present in the results. Keep milestones, checkpoints, special grouping and
selective ancestor retrieval outside the scope. The implementation may choose how to represent
missing levels, provided the display stays legible and avoids suggesting a relationship to an absent
parent.

## 9. Continuous scrolling

Keep it.rocks' existing incremental loading as the user scrolls. A tree may span several batches,
and its branches must stay visually continuous across batch boundaries.

Where necessary, pass the additional information needed to resume rendering. If compatible with the
existing loader, the last object's path and optionally its identifier can serve as a continuation
point. The browser may retain useful information from previous rows. It may also need to know which
branches continue beyond the last loaded result.

Use the existing feed and load the rows needed for display. Compute and transmit additional
information only when tree rendering needs it.

## 10. Scope of the first release

The first release covers graphical tree rendering in lists. The following are outside the original
scope.

- Expanding and collapsing branches or loading children on expansion.
- Drag-and-drop moves.
- Manual sibling ordering independent of the business sort.
- Automatic ancestor inclusion in search results.
- Hierarchical milestones and checkpoints.
- Reversing only sibling order for descending sorts.
- Implicit or virtual properties on business classes.
- Multiple tree algorithms.
- Generic infrastructure for dynamic algorithm selection.

Keep unused abstractions and infrastructure out of the implementation.

## 11.2. tree-list tests

Cover the following cases.

- A list with ordinary columns only, a tree column under another sort and a list sorted by tree.
- Ascending and descending sorts and changes of sort column.
- Search results that exclude some parents or include only deep rows.
- Combined prefixes in several search fields, including a prefix-only field and a mandatory scope.
- Several tree columns in one list.
- Continuous branch rendering across several result batches.
- Regression checks for ordinary list behaviour.

## 13. Acceptance criteria

The feature is operational when a developer can do the following.

1. Declare a parent relation on a business class.
2. Declare the associated tree property with `Tree`.
3. Store and maintain the property automatically in MySQL.
4. Add the property as a list column.
5. Click its header to display a tree in business sort order.
6. Reverse the sort using List's usual behaviour.
7. Sort on another column and keep direct links between neighbouring rows.
8. Filter the results and optionally include direct parents, children or siblings.
9. Scroll through a large list with continuous branch lines across batches.
10. Change the hierarchy while preserving tree data consistency.

Deliver this through two optional packages, with minimal framework changes, readable code and few
abstractions.

## Integration design

- `@itrocks/list` provides a generic extension point for the initial list, feed and cells added through
  the selector. `@itrocks/tree-list` activates it separately. List handles searches, scope restrictions,
  sorting controls and batches. When tree is the primary sort, the query orders by the tree value and
  identifier in the same direction. Non-empty tree values are unique, and transient null values follow
  identifier order. This order lets the database consider the tree index without adding a second
  business sort property. [Activation](dependencies.md) · [Server rendering](../src/tree-list.ts)
- The geometry data comes from `@itrocks/tree-property`. Each active cell's SVG carries the opaque
  object key, parent key and depth. The browser decodes the URI-encoded keys and connects each child to
  its direct parent. List also provides a `ReflectPropertyPath` bound to the row object for rendering the
  `@Representative` label. [Server rendering](../src/tree-list.ts) · [Browser rendering](../src/front/build.ts)
- Materialized Path and Nested Set share the same geometry. The drawing uses row order, depth and
  parent keys. A Nested Set key can be independent of its ancestors' keys, so branch continuity
  requires no shared prefix. List settings remain valid after reconstruction in the other format.
  [Branch drawing](../src/front/tree-lines.ts)
- In ascending order, a later child can extend a branch that started in an earlier batch. In
  descending order, lines appear when the corresponding parent loads. The browser uses List's feed
  batches for these updates. With another sort, it compares each row with its predecessor, including
  across batch boundaries. [Branch drawing](../src/front/tree-lines.ts)

## Critical review

- **Continuity during edits.** List's feed uses result offsets. Inserts, deletes or moves between
  batches can change the results being traversed. Verify continuity on a stable result set.
  Snapshot-based navigation would require a separate decision for List.
- **Cost of late batches.** On the 60,000-row test dataset, the database used the tree index for the
  first batch of 50 rows. At offset 59,950, it scanned and sorted all 60,000 rows. Reproduce the SQL
  plans for both storage formats and with the usual filters.
- **Capacity of long lists.** The browser keeps the table as it does for ordinary lists and draws
  lines as batches arrive. Ascending order uses an in-memory index of loaded keys, and descending
  order tracks children awaiting their parent. With another sort, only the last row of each tree
  column needs to be retained for linking. Compare rendering, time to first display, batch loading
  and browser memory with the same batch in each format. Include a search that keeps only deep
  rows and a branch whose parent arrives in a later batch.
- **Nested columns.** Geometry represents the hierarchy of the class being listed. The generic
  selector may offer a tree property reached through a relation, with repeated paths across rows.
  Check that these columns avoid drawing misleading links.
- **Depth on screen.** Indentation grows with stored depth, including when filters remove parents.
  Check the width used and access to a deep object's subject on both narrow and wide screens.
