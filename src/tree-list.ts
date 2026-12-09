import type { Type }             from '@itrocks/class-type'
import { representativeOf }      from '@itrocks/class-view'
import { representativeValueOf } from '@itrocks/class-view'
import type { List }             from '@itrocks/list'
import type { ListColumnsView }  from '@itrocks/list'
import { escapeFilterText }      from '@itrocks/list/filter-summary'
import { representationFields }  from '@itrocks/list/projection'
import { SelectionError }        from '@itrocks/storage'
import { Sort }                  from '@itrocks/storage'
import { parentTreePath }        from '@itrocks/tree-property'
import { treeOf }                from '@itrocks/tree-property'
import { treePathDepth }         from '@itrocks/tree-property'
import { treePathKey }           from '@itrocks/tree-property'
import { treePathValue }         from '@itrocks/tree-property'
import { treeProperties }        from '@itrocks/tree-property'
import { Super }                 from '@itrocks/uses'
import { treeSearch }            from './search'

export { TreeListSort } from './sort'

let sortClass: typeof import('./sort').TreeListSort | undefined

function applyTreeSort(sort: List['sort'], path: string, reverse?: boolean)
{
	// Access the public export after the application has installed its composition.
	const SortClass = sortClass ??= (require('./tree-list') as typeof import('./tree-list')).TreeListSort
	return new SortClass().apply(() => {
		const requested = sort.sortOption()
		return requested instanceof Sort ? requested : undefined
	}, path, reverse)
}

function treeColumnsView(type: Type, sort: List['sort'], primarySort?: Readonly<[string, boolean]>)
	: ListColumnsView | undefined
{
	const trees = treeProperties(type)
	if (!trees.length) return undefined

	const [path, reverse] = primarySort ?? []
	const active          = path && !path.includes('.') && (treeOf(type, path) !== undefined)
	let   fields:         string[] | { projected: string[] } | undefined

	return {
		objectFields: ({ name }) => {
			if (name.includes('.') || (treeOf(type, name) === undefined)) return undefined
			if (!fields) {
				try {
					fields = { projected: representationFields(type) }
				}
				catch (error) {
					if (!(error instanceof SelectionError)) {
						throw error
					}
					fields = representativeOf(type).map(String)
				}
			}
			return fields
		},
		async output(_column, cell, property)
		{
			if (treeOf(property.class.type, property.name) === undefined) return undefined
			if (property.path.length !== 1) return ''

			const treePath = (cell.kind === 'value')
				? treePathValue(cell.value)
				: undefined
			const key = treePath
				? treePathKey(treePath)
				: ''
			const level = treePath
				? (treePathDepth(treePath) - 1)
				: 0
			const parent = treePath
				? parentTreePath(treePath)
				: ''
			const object = property.rootClass.object
			const label  = object
				? escapeFilterText(await representativeValueOf(object))
				: ''

			return `<svg aria-hidden="true" data-tree-list-key="${encodeURIComponent(key)}"`
				+ ` data-tree-list-column="${encodeURIComponent(String(property.name))}"`
				+ ` data-tree-list-level="${level}"`
				+ ` data-tree-list-parent="${encodeURIComponent(parent)}"`
				+ ` height="0" width="0"></svg>`
				+ label
		},
		searchModifiers: treeSearch(type, [...new Set(trees.map(tree => tree.parent))]),
		searchOnOwner:   ({ property }) => treeOf(property.class.type, property.name) !== undefined,
		sort: active ? applyTreeSort(sort, path, reverse) : undefined,
		view: {
			direction: reverse ? 'descending' : 'ascending',
			path:      active  ? encodeURIComponent(path) : '',
			template:  '/@itrocks/tree-list/cjs/tree-list.html'
		}
	}
}

export class TreeList
{

	protected columnsView(this: List & TreeList, type: Type, primarySort?: Readonly<[string, boolean]>)
		: ListColumnsView | undefined
	{
		return treeColumnsView(type, this.sort, primarySort)
			?? Super<TreeList>(this, TreeList).columnsView.call(this, type, primarySort)
	}

}
