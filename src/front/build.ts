import { build }     from '@itrocks/build/build.js'
import { treeMove }  from './move.js'
import                    './search.js'
import type { Line } from './tree-lines.js'
import { TreeLines } from './tree-lines.js'

type Column = {
	rows: Map<number, Row>
	tree: TreeLines
}

type Row = {
	lines:  Map<number, SVGGElement>
	marker: SVGSVGElement
}

const marker    = 'svg[data-tree-list-key]'
const mounted   = new WeakSet<HTMLElement>
const namespace = 'http://www.w3.org/2000/svg'

function lanePosition(lane: number): string
{
	return `${lane * .8}rem`
}

function segment(x1: string, y1: string, x2: string, y2: string): SVGLineElement
{
	const element = document.createElementNS(namespace, 'line')
	element.setAttribute('x1', x1)
	element.setAttribute('y1', y1)
	element.setAttribute('x2', x2)
	element.setAttribute('y2', y2)

	return element
}

build<HTMLElement>('[data-tree-list]', anchor => {
	const table = anchor.closest('article[data-action="list"]')
		?.querySelector<HTMLTableElement>(':scope > form > table.objects')
	const body = table?.tBodies[0]
	if (!table || !body || mounted.has(anchor)) return
	mounted.add(anchor)

	const columns = new Map<string, Column>()

	function append(row: HTMLTableRowElement, index: number): void
	{
		for (const element of row.querySelectorAll<SVGSVGElement>(':scope > td > ' + marker)) {
			const path   = element.dataset.treeListColumn ?? ''
			let   column = columns.get(path)
			if (!column) {
				const rows    = new Map<number, Row>()
				const reverse = (path === anchor.dataset.treeList)
					? (anchor.dataset.treeListDirection === 'descending')
					: undefined
				const tree = new TreeLines(reverse, (row, lane, line) => {
					const target = rows.get(row)
					if (target) {
						draw(target, lane, line)
					}
				})
				column = { rows, tree }
				columns.set(path, column)
			}
			const level   = Number(element.dataset.treeListLevel)
			const diamond = document.createElementNS(namespace, 'rect')
			diamond.setAttribute('x', lanePosition(level))
			diamond.setAttribute('y', '50%')
			diamond.setAttribute('width', '5')
			diamond.setAttribute('height', '5')
			element.replaceChildren(diamond)
			const cell = element.parentElement
			if (cell) {
				cell.draggable = !!element.dataset.treeListMove
				cell.style.setProperty('--tree-list-level', String(level))
			}
			column.rows.set(index, { lines: new Map(), marker: element })
			if (!element.dataset.treeListKey) continue
			const key    = decodeURIComponent(element.dataset.treeListKey)
			const parent = decodeURIComponent(element.dataset.treeListParent ?? '')
			column.tree.append({ key, level, parent }, index)
		}
	}

	function draw(target: Row, lane: number, line: Line): void
	{
		let group = target.lines.get(lane)
		if (!group) {
			group = document.createElementNS(namespace, 'g')
			target.marker.prepend(group)
			target.lines.set(lane, group)
		}
		const x   = lanePosition(lane)
		const top = ((line === 'down') || (line === 'start-down')) ? '50%' : '0'
		const end = ((line === 'up')   || (line === 'start-up'))   ? '50%' : '100%'
		group.replaceChildren(segment(x, top, x, end))
		if ((line === 'branch') || (line === 'down') || (line === 'up')) {
			group.append(segment(x, '50%', lanePosition(lane + 1), '50%'))
		}
	}

	const rebuild = () => {
		columns.clear()
		for (const row of body.rows) {
			append(row, row.sectionRowIndex)
		}
	}
	rebuild()
	treeMove(table, anchor)

	table.addEventListener('table-column-change', event => {
		const { cells } = (event as CustomEvent<{ cells: HTMLTableCellElement[] }>).detail
		if (cells.some(cell => cell.querySelector(':scope > ' + marker))) {
			rebuild()
		}
	})
	table.addEventListener('table-feed', event => {
		const { rows } = (event as CustomEvent<{ rows: HTMLTableRowElement[] }>).detail
		for (const row of rows) {
			if (row.parentElement === body) {
				append(row, row.sectionRowIndex)
			}
		}
	})
})
