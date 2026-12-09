import type { Type }             from '@itrocks/class-type'
import { representativeOf }      from '@itrocks/class-view'
import { representativeValueOf } from '@itrocks/class-view'
import type { List }             from '@itrocks/list'
import type { ListColumnsView }  from '@itrocks/list'
import { escapeFilterText }      from '@itrocks/list/filter-summary'
import { representationFields }  from '@itrocks/list/projection'
import { Binary }                from '@itrocks/property-type'
import { visibilityOf }          from '@itrocks/property-view'
import { readOnlyOf }            from '@itrocks/read-only'
import { ReflectClass }          from '@itrocks/reflect'
import { resolvePropertyPath }   from '@itrocks/reflect-path'
import { routeOf }               from '@itrocks/route'
import { dataSource }            from '@itrocks/storage'
import { Identifiers }           from '@itrocks/storage'
import { isIdentifier }          from '@itrocks/storage'
import type { ProjectionCell }   from '@itrocks/storage'
import { SelectionError }        from '@itrocks/storage'
import { Sort }                  from '@itrocks/storage'
import { HTML, LIST }            from '@itrocks/transformer'
import { tr }                    from '@itrocks/translate'
import { parentTreePath }        from '@itrocks/tree-property'
import type { TreeHighlight }    from '@itrocks/tree-property'
import { treeHighlightOf }       from '@itrocks/tree-property'
import { treeOf }                from '@itrocks/tree-property'
import { treePathDepth }         from '@itrocks/tree-property'
import { treePathKey }           from '@itrocks/tree-property'
import { treePathValue }         from '@itrocks/tree-property'
import { treeProperties }        from '@itrocks/tree-property'
import { Super }                 from '@itrocks/uses'
import { treeSearch }            from './search'

export { TreeListSort } from './sort'
export { TreeMove }     from './tree-move'

const scalarTypes = new Set<unknown>([BigInt, Binary, Boolean, Date, Number, String])
let   sortClass: typeof import('./sort').TreeListSort | undefined

function applyTreeSort(sort: List['sort'], path: string, reverse?: boolean)
{
	// Access the public export after the application has installed its composition.
	const SortClass = sortClass ??= (require('./tree-list') as typeof import('./tree-list')).TreeListSort
	return new SortClass().apply(() => {
		const requested = sort.sortOption()
		return requested instanceof Sort ? requested : undefined
	}, path, reverse)
}

function highlightSelection(type: Type, path: string, callback: boolean)
{
	const { target, targetMultiplicity } = resolvePropertyPath(type, path)
	if (!target || (targetMultiplicity !== 'one')) return path
	const objectFields: string[] = []
	if (!callback) return { objectFields, path }

	const targetType = target as Type<Record<string, unknown>>
	const properties = new ReflectClass(targetType).propertyTypes
	for (const [name, property] of Object.entries(properties)) {
		if (!scalarTypes.has(property.type))                           continue
		if (visibilityOf(targetType, name, HTML, LIST) === 'invisible') continue
		objectFields.push(name)
	}
	return { objectFields, path }
}

function highlightedLabel(label: string, cell: ProjectionCell | undefined, highlight: TreeHighlight)
{
	if (cell?.kind !== 'value') return label
	const value = cell.value
	if ((value == null) || (value === '') || (value === false)) return label
	const appearance = (typeof highlight.appearance === 'function')
		? highlight.appearance(value)
		: (highlight.appearance ?? 'strong')
	if (!appearance) return label
	const attribute = appearance.includes(':') ? 'style' : 'class'
	return `<span ${attribute}="${escapeFilterText(appearance)}">${label}</span>`
}

function moveAttributes(route: string, object: Record<string, unknown> | undefined, relation: string)
{
	if (!object || !isIdentifier(object.id) || !/^\d+$/.test(String(object.id))) return ''
	const id = ` data-tree-list-id="${object.id}"`
	if (!route.startsWith('/') || readOnlyOf(object, relation)) return id
	return id + ` data-tree-list-move="${escapeFilterText(`${route.slice(1)}/${object.id}/tree-move/json`)}"`
}

function treeColumnsView(type: Type, sort: List['sort'], primarySort?: Readonly<[string, boolean]>)
	: ListColumnsView | undefined
{
	const trees = treeProperties(type)
	if (!trees.length) return undefined

	const [path, reverse] = primarySort ?? []
	const active          = path && !path.includes('.') && (treeOf(type, path) !== undefined)
	const highlightCells  = new Map<string, Map<string, ProjectionCell>>()
	const route           = routeOf(type)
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
			const relation = treeOf(property.class.type, property.name)
			if (relation === undefined) return undefined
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
			const object    = property.rootClass.object
			const highlight = treeHighlightOf(property.class.type, property.name)
			const label     = object
				? escapeFilterText(await representativeValueOf(object))
				: ''
			return `<svg aria-hidden="true" data-tree-list-key="${encodeURIComponent(key)}"`
				+ ` data-tree-list-column="${encodeURIComponent(String(property.name))}"`
				+ ` data-tree-list-level="${level}"`
				+ ` data-tree-list-parent="${encodeURIComponent(parent)}"`
				+ moveAttributes(route, object, relation)
				+ ` height="0" width="0"></svg>`
				+ ((object && highlight)
					? highlightedLabel(label, highlightCells.get(String(object.id))?.get(highlight.property), highlight)
					: label)
		},
		async prepareOutput(columns, ids, access)
		{
			if (!ids.length) return
			const markers = new Map<string, boolean>()
			for (const { name } of columns) {
				const highlight = treeHighlightOf(type, name)
				if (!highlight) continue
				const callback = (typeof highlight.appearance === 'function') || (markers.get(highlight.property) ?? false)
				markers.set(highlight.property, callback)
			}
			if (!markers.size) return

			const paths      = [...markers.keys()]
			const selections = [...markers].map(([path, callback]) => highlightSelection(type, path, callback))
			for (const selection of selections) {
				const path = (typeof selection === 'string') ? selection : selection.path
				await access.authorise(path)
				if (typeof selection === 'string') continue
				for (const field of selection.objectFields) {
					await access.authorise(`${path}.${field}`)
				}
			}
			const { rows } = await dataSource().select(type, selections, undefined, [new Identifiers(ids)])
			for (const { cells, rootId } of rows) {
				highlightCells.set(String(rootId), new Map(paths.map((path, index) => [path, cells[index]])))
			}
		},
		searchModifiers: treeSearch(type, [...new Set(trees.map(tree => tree.parent))]),
		searchOnOwner:   ({ property }) => treeOf(property.class.type, property.name) !== undefined,
		sort: active ? applyTreeSort(sort, path, reverse) : undefined,
		view: {
			direction:    reverse ? 'descending' : 'ascending',
			moveError:    tr('Unable to move this item'),
			path:         active  ? encodeURIComponent(path) : '',
			properties:   trees.map(tree => encodeURIComponent(tree.property)).join(' '),
			refreshError: tr('The item moved, but the list could not be refreshed'),
			template:     '/@itrocks/tree-list/cjs/tree-list.html'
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
