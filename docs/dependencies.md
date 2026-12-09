# Dependency configuration

Installing the package enables tree columns and the editable search bar. Its `config.yaml` adds `TreeList` to the
list composition supplied by `@itrocks/list-filter`.

```yaml
compose:
  '@itrocks/list:List':
    - '.:TreeList'
routes:
  /tree-move: ':TreeMove'
```

Configure [@itrocks/tree-property](https://github.com/itrocks-ts/tree-property) to maintain the stored path values.
With a primary tree sort, List puts the unique paths first and uses the record identifier in the same direction
to break ties between empty values. It uses its standard query, filters and feed, with representative fields
projected in the same query when available. Table events update tree lines as rows or columns are loaded.

The move route accepts `POST /<class>/<id>/tree-move/json` with a tree `property`, a `target` identifier and a
`position` of `before`, `child` or `after`. It uses the framework's action authentication and List property access
for both the tree and its parent relation.

For dynamic sibling ordering, enable the optional composition described in the
[@itrocks/tree-property README](https://github.com/itrocks-ts/tree-property#sort-siblings-at-read-time).
