# Dependency configuration

Installing the package enables tree columns and the editable search bar. Its `config.yaml` adds `TreeList` to the
list composition supplied by `@itrocks/list-filter`.

```yaml
compose:
  '@itrocks/list:List':
    - '.:TreeList'
```

Configure [@itrocks/tree-property](https://github.com/itrocks-ts/tree-property) to maintain the stored path values.
With a primary tree sort, List puts the unique paths first and uses the record identifier in the same direction
to break ties between empty values. It uses its standard query, filters and feed, with representative fields
projected in the same query when available. Table events update tree lines as rows or columns are loaded.

For dynamic sibling ordering, enable the optional composition described in the
[@itrocks/tree-property README](https://github.com/itrocks-ts/tree-property#sort-siblings-at-read-time).
