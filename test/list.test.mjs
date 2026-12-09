import assert            from 'node:assert/strict'
import { createRequire } from 'node:module'
import { after }         from 'node:test'
import { test }          from 'node:test'

const require     = createRequire(import.meta.url)
const { compose } = require('@itrocks/compose')

compose(import.meta.dirname, { '@itrocks/list:List': '@itrocks/tree-list:TreeList' })

const { List }                    = require('@itrocks/list')
const { listDependsOn }           = require('@itrocks/list')
const { replaceListState }        = require('@itrocks/list/session-state')
const { Route }                   = require('@itrocks/route')
const { Reverse }                 = require('@itrocks/sort')
const { AND, conditionPaths, OR } = require('@itrocks/sql-functions')
const storage                     = require('@itrocks/storage')
const { materializedPath }        = require('@itrocks/tree-property')
const { nestedSet }               = require('@itrocks/tree-property')
const { Item }                    = require('./item.cjs')
const { OutlineRole }             = require('./outline-role.js')

Route('/item')(Item)

const authorisedBySession                = new WeakMap()
const dataSource                         = storage.dataSource
const [familyParent, organizationParent] = materializedPath.distribute('', 2)
const [familyPath]                       = materializedPath.distribute(familyParent, 1)
const [organizationPath]                 = materializedPath.distribute(organizationParent, 1)

const cellHtml = (result, row = 0) => result.content.objects[row].properties.map(cell => cell.outputOptionalContainer)

listDependsOn({ access: async ({ request }) => ({
	authorise: async path => authorisedBySession.get(request.session)?.push(path)
}) })

after(() => {
	storage.dataSource = dataSource
})

function marker(column, path, parent, level)
{
	return `data-tree-list-key="${encodeURIComponent(path)}" data-tree-list-column="${column}"`
		+ ` data-tree-list-level="${level}" data-tree-list-parent="${encodeURIComponent(parent)}"`
}

async function render({
	columns, data = {}, family = familyPath, featured, matches, others = [], outlineRole, sort, title = 'An item'
} = {})
{
	const authorised = []
	const counts     = []
	const searches   = []
	const selections = []
	const session    = {}
	const list       = new List()
	const item       = Object.assign(new Item, {
		boldPath:     familyPath,
		callbackPath: familyPath,
		classPath:    familyPath,
		code:         'Ref42',
		family:       Buffer.from(family, 'latin1'),
		featured,
		id:           2,
		organization: organizationPath,
		outlineRole,
		stylePath:    familyPath,
		title
	})
	const items = [item, ...others.map(other => Object.assign(new Item, item, other))]
	authorisedBySession.set(session, authorised)
	storage.dataSource = () => ({
		count: async (_type, criteria) => {
			counts.push(criteria)
			return items.length
		},
		search: async (type, criteria, options) => {
			searches.push({ criteria, options, type })
			return items
		},
		select: async (rootType, paths, criteria, options) => {
			selections.push({ criteria, options, paths })
			if (matches && !options) {
				const matching = (typeof matches === 'function') ? matches(criteria) : matches
				return {
					columns: paths.map(path => ({ kind: 'scalar', path })),
					rootType,
					rows: matching.map(({ rootId, ...parents }) => ({
						cells: paths.map(path => parents[path] === undefined
							? { at: path, kind: 'absent' }
							: { kind: 'value', value: parents[path] }),
						rootId
					}))
				}
			}
			const ids   = options?.find(option => option instanceof storage.Identifiers)?.ids.map(String)
			const found = ids ? items.filter(item => ids.includes(String(item.id))).reverse() : items
			const names = paths.map(path => (typeof path === 'string') ? path : path.path)
			return {
				columns: names.map(path => ({ kind: 'scalar', path })),
				rootType,
				rows: found.map(item => {
					const object = Object.assign(Object.create(Item.prototype), { id: item.id })
					const cells  = names.map((name, index) => {
						const selection = paths[index]
						let   value     = item[name]
						if ((name === 'outlineRole') && value && (typeof selection === 'object')) {
							const fields = selection.objectFields.map(field => [field, value[field]])
							value = Object.assign(
								Object.create(OutlineRole.prototype), { id: value.id }, Object.fromEntries(fields)
							)
						}
						object[name] = value
						return { kind: 'value', value }
					})
					return { cells, object, rootId: item.id }
				})
			}
		}
	})
	if (columns || sort) {
		replaceListState({ session }, Item, { columns, sort })
	}
	list.htmlTemplateResponse = (content, _request, template) => ({ content, template })
	list.jsonResponse         = content => ({ content })

	const request = { action: 'list', ids: [], request: { data, headers: {}, session }, route: '/item', type: Item }
	const result  = await list.html(request, { title: 'An item' })

	return { authorised, counts, ...result, searches, selections }
}

test('a binary path preserves high bytes through the projected cell and its HTML attributes', async () => {
	const parent = materializedPath.distribute('', 256).find(path => /[\u0080-\u00ff]/.test(path))
	assert.ok(parent, 'The fixture must include a high byte')
	const [family] = materializedPath.distribute(parent, 1)
	const result   = await render({ columns: ['family'], data: { sort: 'family' }, family })
	const [html]   = cellHtml(result)
	assert.ok(html.includes(marker('family', family, parent, 1)))
	assert.doesNotMatch(html, /[\u0080-\u00ff]/)
	assert.equal(decodeURIComponent(html.match(/data-tree-list-key="([^"]+)"/)[1]), family)
	assert.equal(decodeURIComponent(html.match(/data-tree-list-parent="([^"]+)"/)[1]), parent)
})

test('a list with its usual columns and a non-tree sort keeps its ordinary cell output', async () => {
	const result = await render()
	assert.deepEqual(cellHtml(result), ['An item'])
	assert.equal(result.content.columnsView.path, '')
	assert.deepEqual(result.content.columnsView.properties.split(' ').sort(), [
		'boldPath', 'callbackPath', 'classPath', 'family', 'organization', 'stylePath'
	])
	assert.deepEqual(result.selections[0].paths, ['title'])
	assert.equal(result.searches.length, 0)
})

test('a nested set interval renders the same level from opaque identities', async () => {
	const records = nestedSet.rebuild([{ id: 5, parent: null }, { id: 12, parent: 5 }])
	const result  = await render({ columns: ['family'], data: { sort: 'family' }, family: records.get(12) })
	const [html]  = cellHtml(result)
	assert.ok(html.includes(marker('family', 'nested:12', 'nested:5', 1)))
})

test('a tree cell displays its escaped representative even when its tree value is absent', async () => {
	const result = await render({
		columns: ['family'],
		data:    { sort: 'family' },
		family:  '',
		title:   '<Urgent> & important'
	})
	assert.deepEqual(result.selections[0].paths, ['family', 'code', 'title'])
	assert.match(
		cellHtml(result)[0],
		/^<svg [^>]*data-tree-list-key=""[^>]*><\/svg>Ref42 &lt;Urgent&gt; &amp; important$/
	)
})

test('a tree cell exposes a relative move route for its record in the initial list and subsequent batches', async () => {
	for (const data of [{}, { offset: '50' }]) {
		const result = await render({ columns: ['family'], data })
		assert.match(cellHtml(result)[0], /data-tree-list-id="2" data-tree-list-move="item\/2\/tree-move\/json"/)
	}
})

test('a configured tree marker adds a default class, custom class, or escaped inline style', async () => {
	const columns = ['boldPath', 'classPath', 'stylePath']
	const marked  = await render({ columns, featured: true })
	const plain   = await render({ columns, featured: false })
	const labels  = cellHtml(marked).map(cell => cell.split('</svg>')[1])
	assert.deepEqual(labels, [
		'<span class="strong">Ref42 An item</span>',
		'<span class="featured-item">Ref42 An item</span>',
		'<span style="font-family: &quot;A Font&quot;">Ref42 An item</span>'
	])
	assert.deepEqual(cellHtml(plain).map(cell => cell.split('</svg>')[1]), Array(3).fill('Ref42 An item'))
	assert.deepEqual(marked.selections.map(selection => selection.paths), [[...columns, 'code', 'title'], ['featured']])
})

test('a tree callback reads markers in one separate query for the requested list rows', async () => {
	const columns     = ['callbackPath', 'title']
	const outlineRole = { color: '#990000', id: 3, internalName: 'Restricted' }
	const others      = [{ id: 5, outlineRole: { color: '#000099', id: 6 } }]
	const hidden      = await render({ outlineRole })
	const list        = await render({ columns, others, outlineRole })
	const added       = await render({ columns, data: { loadColumns: 'callbackPath', rowIds: '2' }, others, outlineRole })
	const plain       = await render({ columns })
	assert.deepEqual(hidden.selections.map(selection => selection.paths), [['title']])
	assert.deepEqual(list.selections.map(selection => selection.paths), [
		['callbackPath', 'title', 'code'], [{ objectFields: ['color'], path: 'outlineRole' }]
	])
	assert.equal(list.selections[1].criteria, undefined)
	assert.deepEqual(list.selections[1].options, [new storage.Identifiers([2, 5])])
	assert.deepEqual(added.selections[1].options, [new storage.Identifiers([2])])
	assert.ok(list.authorised.includes('outlineRole.color'))
	assert.ok(!list.authorised.includes('outlineRole.internalName'))
	assert.equal(list.searches.length, 0)
	assert.equal(added.searches.length, 0)
	assert.match(cellHtml(list)[0], /<\/svg><span style="color: #990000">Ref42 An item<\/span>$/)
	assert.match(cellHtml(list, 1)[0], /<\/svg><span style="color: #000099">Ref42 An item<\/span>$/)
	assert.equal(added.content.columns[0].rows[0].html, cellHtml(list)[0])
	assert.match(cellHtml(plain)[0], /<\/svg>Ref42 An item$/)
})

test('a tree column renders under another primary sort and keeps the requested order', async () => {
	const result          = await render({ columns: ['family', 'title'], data: { sort: 'title' } })
	const [family, title] = cellHtml(result)
	assert.ok(family.includes(marker('family', familyPath, familyParent, 1)))
	assert.match(family, /<\/svg>Ref42 An item$/)
	assert.equal(title, 'An item')
	assert.equal(result.content.columnsView.path, '')
	assert.equal(String(result.selections[0].options[0].properties[0]), 'title')
})

test('a tree column searches the current object representatives independently of the sort', async () => {
	const columns = ['family', 'title']
	const normal  = await render({ columns, data: { search: { family: 'Ref' }, sort: 'title' } })
	const feed    = await render({ columns, data: { offset: '50', 'search.family': 'Ref', sort: 'family' } })
	for (const response of [normal, feed]) {
		const criteria = response.selections[0].criteria
		assert.deepEqual(conditionPaths(criteria), ['title', 'code', 'title'])
		assert.deepEqual(criteria[AND][0][OR].map(branch => Object.values(branch)[0].build()), [
			{ sql: ' LIKE ?', values: ['Ref%'] },
			{ sql: ' LIKE ?', values: ['Ref%'] }
		])
		assert.equal(criteria.title, 'An item')
	}
	assert.equal(normal.content.search.family, 'Ref')
	assert.equal(normal.counts[0], normal.selections[0].criteria)
	assert.equal(feed.searches.length, 0)
})

test('arrows in different columns expand the same scoped matches before counting and paging', async () => {
	const options = {
		columns: ['code', 'family', 'title'],
		data:    { search: { code: '↓Ref', family: '↑↔' } },
		matches: [
			{ rootId: 2, 'parent.id': 1, 'otherParent.id': 9 },
			{ rootId: 3, 'parent.id': 1, 'otherParent.id': 9 },
			{ rootId: 4 }
		]
	}
	const normal = await render(options)
	const feed   = await render({ ...options, data: { ...options.data, offset: '50' } })
	for (const { selections } of [normal, feed]) {
		const [seed, page] = selections
		assert.deepEqual(new Set(seed.paths), new Set(['parent.id', 'otherParent.id']))
		assert.equal(seed.criteria.title, 'An item')
		assert.deepEqual(seed.criteria.code.build(), { sql: ' LIKE ?', values: ['Ref%'] })

		const [expanded, scope] = page.criteria[AND]
		assert.deepEqual({ ...scope }, { title: 'An item' })
		const [direct, ...relations] = expanded[OR]
		assert.deepEqual(direct.code.build(), { sql: ' LIKE ?', values: ['Ref%'] })
		const byPath = Object.assign({}, ...relations)
		assert.deepEqual(Object.fromEntries(Object.entries(byPath).map(([path, ids]) => [path, new Set(ids)])), {
			id:          new Set([1, 9]),
			otherParent: new Set([2, 9, 3, 4]),
			parent:      new Set([2, 1, 3, 4])
		})
	}
	assert.equal(normal.counts[0], normal.selections[1].criteria)
	assert.equal(normal.content.search.family, '↑↔')
	assert.equal(feed.selections[1].options.at(-1).offset, 50)
})

test('children use the match identities without requesting parent cells', async () => {
	const result = await render({
		columns: ['family'],
		data:    { search: { family: '↓Ref' } },
		matches: [{ rootId: 2 }]
	})
	const [seed, page] = result.selections
	assert.deepEqual(seed.paths, [])
	const expanded = page.criteria[AND].find(clause => clause[OR])
	assert.deepEqual(Object.assign({}, ...expanded[OR].slice(1)), { otherParent: [2], parent: [2] })
})

test('arrows without a criterion keep the scope as the entire result set', async () => {
	const result = await render({ columns: ['family'], data: { search: { family: '↑↔↓   ' } }, matches: [] })
	assert.equal(result.selections.length, 1)
	assert.deepEqual({ ...result.selections[0].criteria }, { title: 'An item' })
})

test('single arrows in separate filters add only direct parents', async () => {
	const result = await render({
		columns: ['family', 'code'],
		data:    { search: { code: '↑Ref', family: '↑' } },
		matches: [{ rootId: 2, 'parent.id': 1 }]
	})
	assert.equal(result.selections.length, 2)
	assert.deepEqual(result.selections[1].criteria[AND][0][OR].at(-1), { id: [1] })
})

test('double arrows traverse each tree with scope, stop at cycles and leave siblings direct', async () => {
	const rows = [
		{ rootId: 1 },
		{ rootId: 2, 'parent.id': 1 },
		{ rootId: 3, 'parent.id': 2 },
		{ rootId: 4, 'parent.id': 3, 'otherParent.id': 11 },
		{ rootId: 5, 'parent.id': 4 },
		{ rootId: 6, 'parent.id': 5 },
		{ rootId: 7, 'parent.id': 3 },
		{ rootId: 8, 'parent.id': 7 },
		{ rootId: 9, 'parent.id': 6, title: 'Outside scope' },
		{ rootId: 10, 'parent.id': 9 },
		{ rootId: 11, 'otherParent.id': 4 }
	]
	for (const prefix of ['⇈⇊↔', '↑↑↓↓↔']) {
		let calls = 0
		const result = await render({
			columns: ['code'],
			data:    { search: { code: prefix + 'Ref' } },
			matches: criteria => {
				assert.ok(++ calls < 20, 'Traversal must stop after both trees are covered')
				if (criteria.code) {
					assert.equal(criteria.title, 'An item')
					return rows.filter(row => row.rootId === 4)
				}
				const [relation, scope] = criteria[AND]
				assert.deepEqual({ ...scope }, { title: 'An item' })
				const [[path, ids]] = Object.entries(relation)
				const field = path === 'id' ? 'rootId' : `${path}.id`
				return rows.filter(row => (row.title ?? 'An item') === scope.title && ids.includes(row[field]))
			}
		})
		const page = result.selections.at(-1)
		const [expanded, scope] = page.criteria[AND]
		assert.deepEqual({ ...scope }, { title: 'An item' })
		const relatives = Object.assign({}, ...expanded[OR].slice(1))
		assert.deepEqual(relatives.parent, [3])
		assert.deepEqual(relatives.otherParent, [11])
		assert.deepEqual(new Set(relatives.id), new Set([1, 2, 3, 5, 6, 11]))
		assert.equal(result.counts[0], page.criteria)
	}
})

test('only downward arrows after the sibling arrow extend to the siblings’ branches', async () => {
	const rows = [
		{ rootId: 1 },
		{ rootId: 2, 'parent.id': 1 },
		{ rootId: 3, 'parent.id': 2 },
		{ rootId: 4, 'parent.id': 3 },
		{ rootId: 5, 'parent.id': 1 },
		{ rootId: 6, 'parent.id': 5 },
		{ rootId: 7, 'parent.id': 6 },
		{ rootId: 8, 'otherParent.id': 5 },
		{ rootId: 9, 'parent.id': 1, title: 'Outside scope' },
		{ rootId: 10, 'parent.id': 9 },
		{ rootId: 11 },
		{ rootId: 12, 'parent.id': 11 }
	]
	const conditionsMatch = (row, condition, seed) => {
		if (condition.code) return row.rootId === seed
		const [[path, ids]] = Object.entries(condition)
		return ids.includes(row[path === 'id' ? 'rootId' : `${path}.id`])
	}
	for (const [prefix, expected, seed = 2] of [
		['↓↔', [2, 3, 5]],
		['↔↓', [2, 3, 5, 6]],
		['⇊↔', [2, 3, 4, 5]],
		['↔⇊', [2, 3, 4, 5, 6, 7]],
		['↔ ↓↓', [2, 3, 4, 5, 6, 7]],
		['↓ ↓', [2, 3]],
		['⇊↔↓', [2, 3, 4, 5, 6]],
		['↓↔⇊', [2, 3, 4, 5, 6, 7]],
		['↔⇊', [1, 2, 3, 4, 5, 6, 7], 1]
	]) {
		const result = await render({
			columns: ['code'],
			data:    { search: { code: prefix + ' Ref' } },
			matches: criteria => {
				if (criteria.code) return rows.filter(row => row.rootId === seed)
				const [relation, scope] = criteria[AND]
				assert.deepEqual({ ...scope }, { title: 'An item' })
				return rows.filter(row => !row.title && conditionsMatch(row, relation, seed))
			}
		})
		const [expanded] = result.selections.at(-1).criteria[AND]
		const actual     = rows.filter(row => !row.title
			&& expanded[OR].some(condition => conditionsMatch(row, condition, seed))).map(row => row.rootId)
		assert.deepEqual(actual, expected, prefix)
	}
})

test('feed and column selector responses use the same tree markers and row restrictions', async () => {
	const columns = ['family', 'title']
	const feed    = await render({ columns, data: { offset: '50', sort: 'title' } })
	const single  = await render({ columns, data: { column: 'family', rowIds: '2', sort: 'title' } })
	const batch   = await render({ columns, data: { loadColumns: 'family', rowIds: '2', sort: 'title' } })
	assert.match(feed.template, /feed\.html$/)
	assert.equal(feed.counts.length, 0)
	assert.equal(single.content.rows[0].html, cellHtml(feed)[0])
	assert.equal(batch.content.columns[0].rows[0].html, cellHtml(feed)[0])
	for (const response of [single, batch]) {
		assert.deepEqual(response.selections[0].options[0].ids, ['2'])
		assert.deepEqual({ ...response.selections[0].criteria }, { title: 'An item' })
	}
})

test('the native descending sort reaches the active tree view and the storage query', async () => {
	const result = await render({ columns: ['family', 'organization'], data: { reverse: '', sort: 'organization' } })
	assert.ok(cellHtml(result)[0].includes(marker('family', familyPath, familyParent, 1)))
	assert.ok(cellHtml(result)[1].includes(marker('organization', organizationPath, organizationParent, 1)))
	assert.equal(result.content.columnsView.direction, 'descending')
	assert.equal(result.content.columnsView.path, 'organization')
	const order = result.selections[0].options[0].properties
	assert.deepEqual(order.map(String), ['organization', 'id'])
	assert.ok(order.every(property => property instanceof Reverse))
})

test('the default tree sort uses the stored path even when another sort has been selected', async () => {
	const result = await render({
		columns: ['family', 'title'],
		data:    { sort: 'family' },
		sort:    [['title', true]]
	})
	const order = result.selections[0].options[0].properties
	assert.deepEqual(order, ['family', 'id'])
})

test('tree columns supply independent geometry while the primary column controls the order', async () => {
	const result = await render({
		columns: ['family', 'organization', 'title'],
		data:    { sort: 'family' }
	})
	const [family, organization, title] = cellHtml(result)
	assert.ok(family.includes(marker('family', familyPath, familyParent, 1)))
	assert.match(family, /^<svg [^>]*><\/svg>Ref42 An item$/)
	assert.deepEqual(result.selections[0].paths, ['family', 'organization', 'title', 'code'])
	assert.ok(organization.includes(marker('organization', organizationPath, organizationParent, 1)))
	assert.equal(title, 'An item')
	assert.equal(result.content.columnsView.direction, 'ascending')
	assert.equal(result.content.columnsView.path, 'family')
	assert.deepEqual(result.selections[0].options[0].properties, ['family', 'id'])
	assert.equal(result.selections.length, 1)
	assert.equal(result.searches.length, 0)
	assert.equal(result.counts[0], result.selections[0].criteria)
	assert.deepEqual({ ...result.selections[0].criteria }, { title: 'An item' })
})
