import assert            from 'node:assert/strict'
import { createRequire } from 'node:module'
import { after }         from 'node:test'
import { test }          from 'node:test'

const require     = createRequire(import.meta.url)
const { compose } = require('@itrocks/compose')

compose(import.meta.dirname, { '@itrocks/list:List': '@itrocks/tree-list:TreeList' })

const { List }                    = require('@itrocks/list')
const { replaceListState }        = require('@itrocks/list/session-state')
const { Reverse }                 = require('@itrocks/sort')
const { AND, conditionPaths, OR } = require('@itrocks/sql-functions')
const storage                     = require('@itrocks/storage')
const { materializedPath }        = require('@itrocks/tree-property')
const { nestedSet }               = require('@itrocks/tree-property')
const { Item }                    = require('./item.cjs')

const dataSource                         = storage.dataSource
const [familyParent, organizationParent] = materializedPath.distribute('', 2)
const [familyPath]                       = materializedPath.distribute(familyParent, 1)
const [organizationPath]                 = materializedPath.distribute(organizationParent, 1)

const cellHtml = result => result.content.objects[0].properties.map(cell => cell.outputOptionalContainer)

after(() => {
	storage.dataSource = dataSource
})

function marker(column, path, parent, level)
{
	return `data-tree-list-key="${encodeURIComponent(path)}" data-tree-list-column="${column}"`
		+ ` data-tree-list-level="${level}" data-tree-list-parent="${encodeURIComponent(parent)}"`
}

async function render({ columns, data = {}, family = familyPath, sort, title = 'An item' } = {})
{
	const counts     = []
	const searches   = []
	const selections = []
	const session    = {}
	const list       = new List()
	const item       = Object.assign(new Item, {
		code:         'Ref42',
		family:       Buffer.from(family, 'latin1'),
		id:           2,
		organization: organizationPath,
		title
	})
	storage.dataSource = () => ({
		count: async (_type, criteria) => {
			counts.push(criteria)
			return 1
		},
		search: async (type, criteria, options) => {
			searches.push({ criteria, options, type })
			return [item]
		},
		select: async (rootType, paths, criteria, options) => {
			selections.push({ criteria, options, paths })
			const object = Object.assign(
				Object.create(Item.prototype),
				{ id: 2 },
				Object.fromEntries(paths.map(path => [path, item[path]]))
			)
			return {
				columns: paths.map(path => ({ kind: 'scalar', path })),
				rootType,
				rows: [
					{
						cells: paths.map(path => ({ kind: 'value', value: item[path] })),
						object,
						rootId: 2
					}
				]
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

	return { counts, ...result, searches, selections }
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
