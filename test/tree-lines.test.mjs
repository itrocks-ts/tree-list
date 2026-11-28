import assert        from 'node:assert/strict'
import test          from 'node:test'
import { TreeLines } from '../tree-lines.js'

function drawing(reverse)
{
	const lines = new Map()
	const tree  = new TreeLines(reverse, (row, lane, line) => { lines.set(`${row}:${lane}`, line) })
	let   row   = 0
	return {
		append(...paths)
		{
			for (const path of paths) {
				tree.append({ key: path, level: path.length - 1, parent: path.slice(0, -1) }, row ++)
			}
		},
		appendNode(node)
		{
			tree.append(node, row ++)
		},
		lines: () => Object.fromEntries(lines)
	}
}

test('a filtered out intermediate parent has no line, even when a grandparent is visible', () => {
	const ascending  = drawing(false)
	const descending = drawing(true)
	ascending.append('A', 'AAA', 'AB')
	descending.append('AB', 'AAA', 'A')
	assert.deepEqual(ascending.lines(), { '0:0': 'start-down', '1:0': 'vertical', '2:0': 'up' })
	assert.deepEqual(descending.lines(), { '0:0': 'down', '1:0': 'vertical', '2:0': 'start-up' })
})

test('a non-tree sort connects direct neighbours above and below across lots', () => {
	const tree = drawing(undefined)
	tree.append('AA', 'A')
	assert.deepEqual(tree.lines(), { '0:0': 'down', '1:0': 'start-up' })
	tree.append('AB', 'B', 'ABA')
	assert.deepEqual(tree.lines(), { '0:0': 'down', '1:0': 'vertical', '2:0': 'up' })
})

test('a non-tree sort leaves a gap even when the matching parent arrives later', () => {
	const tree = drawing(undefined)
	tree.append('AA', 'B')
	tree.append('A', 'BA')
	assert.deepEqual(tree.lines(), {})
})

test('ascending links extend across lots and the previous elbow becomes a branch', () => {
	const tree = drawing(false)
	tree.append('A', 'AA', 'AAA')
	assert.deepEqual(tree.lines(), { '0:0': 'start-down', '1:0': 'up', '1:1': 'start-down', '2:1': 'up' })
	tree.append('AB', 'B', 'BA')
	assert.deepEqual(tree.lines(), {
		'0:0': 'start-down',
		'1:0': 'branch',
		'1:1': 'start-down',
		'2:0': 'vertical',
		'2:1': 'up',
		'3:0': 'up',
		'4:0': 'start-down',
		'5:0': 'up'
	})
})

test('deep matches with no direct parent in the results have no fabricated links', () => {
	const ascending  = drawing(false)
	const descending = drawing(true)
	const paths      = ['AAA', 'AAB', 'ABC', 'BAA']
	ascending.append(...paths)
	descending.append(...paths.toReversed())
	assert.deepEqual(ascending.lines(), {})
	assert.deepEqual(descending.lines(), {})
})

test('descending parent rows can complete lines in earlier lots', () => {
	const tree = drawing(true)
	tree.append('BA', 'B', 'AB', 'AAA')
	assert.deepEqual(tree.lines(), { '0:0': 'down', '1:0': 'start-up' })
	tree.append('AA', 'A')
	assert.deepEqual(tree.lines(), {
		'0:0': 'down',
		'1:0': 'start-up',
		'2:0': 'down',
		'3:0': 'vertical',
		'3:1': 'down',
		'4:0': 'branch',
		'4:1': 'start-up',
		'5:0': 'start-up'
	})
})

test('opaque interval keys do not need a common prefix to connect direct parents', () => {
	const ascending  = drawing(false)
	const descending = drawing(true)
	const nodes      = [
		{ key: '50', level: 0, parent: '' },
		{ key: '250', level: 1, parent: '50' },
		{ key: '350', level: 2, parent: '250' },
		{ key: '600', level: 1, parent: '50' }
	]
	for (const node of nodes) {
		ascending.appendNode(node)
	}
	for (const node of nodes.toReversed()) {
		descending.appendNode(node)
	}
	assert.deepEqual(ascending.lines(), {
		'0:0': 'start-down',
		'1:0': 'branch',
		'1:1': 'start-down',
		'2:0': 'vertical',
		'2:1': 'up',
		'3:0': 'up'
	})
	assert.deepEqual(descending.lines(), {
		'0:0': 'down',
		'1:0': 'vertical',
		'1:1': 'down',
		'2:0': 'branch',
		'2:1': 'start-up',
		'3:0': 'start-up'
	})
})
