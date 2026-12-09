import { defaultOptions } from '@itrocks/xtarget/xtarget.js'
import { xTargetCall }    from '@itrocks/xtarget/xtarget.js'

type Position = 'after' | 'before' | 'child'

type TreeCell = {
	cell:   HTMLTableCellElement
	column: string
	id:     string
	move?:  string
}

const movable = 'svg[data-tree-list-id]'

function cellAt(table: HTMLTableElement, target: EventTarget | null): TreeCell | undefined
{
	if (!(target instanceof Element)) return
	const cell = target.closest<HTMLTableCellElement>('td')
	const data = cell?.querySelector<SVGSVGElement>(':scope > ' + movable)?.dataset
	if (cell && data?.treeListColumn && data.treeListId && (cell.closest('table') === table)) {
		return { cell, column: data.treeListColumn, id: data.treeListId, move: data.treeListMove }
	}
}

function dragPreview(cell: HTMLTableCellElement, transfer: DataTransfer): void
{
	const preview = document.createElement('span')
	preview.className   = 'tree-list-drag-preview'
	preview.textContent = cell.textContent
	preview.style.setProperty('--tree-list-drag-font-size', getComputedStyle(cell).fontSize)
	document.body.append(preview)
	transfer.setDragImage(preview, Math.max(0, preview.offsetWidth - 14), preview.offsetHeight / 2)
	requestAnimationFrame(() => preview.remove())
}

function dropPosition(cell: HTMLTableCellElement, y: number): Position
{
	const { height, top } = cell.getBoundingClientRect()
	const fraction        = (y - top) / height

	if (fraction < 1 / 3) return 'before'
	return (fraction >= 2 / 3) ? 'after' : 'child'
}

function moveError(table: HTMLTableElement, text: string): void
{
	if (!table.isConnected) return

	const notifications = document.getElementById('notifications')
	const message       = document.createElement(notifications ? 'li' : 'p')
	message.textContent = text
	message.setAttribute('role', 'alert')
	if (notifications) {
		notifications.prepend(message)
	}
	else {
		table.before(message)
	}
}

export function treeMove(table: HTMLTableElement, anchor: HTMLElement): void
{
	const branch = document.createElement('span')
	branch.className = 'tree-list-drop-branch'
	branch.setAttribute('aria-hidden', 'true')

	let pending = false
	let source: TreeCell | undefined
	let target: HTMLTableCellElement | undefined

	function clearTarget(): void
	{
		target?.removeAttribute('data-tree-list-drop')
		branch.remove()
		target = undefined
	}

	function endDrag(): void
	{
		clearTarget()
		source?.cell.removeAttribute('data-tree-list-drag-source')
		source = undefined
		table.removeAttribute('data-tree-list-dragging')
	}

	function destination(event: DragEvent): TreeCell | undefined
	{
		const cell = cellAt(table, event.target)
		if (source && cell && (cell.column === source.column) && (cell.id !== source.id)) {
			return cell
		}
	}

	table.addEventListener('dragstart', event => {
		const cell     = cellAt(table, event.target)
		const transfer = event.dataTransfer
		if (event.target !== cell?.cell) return
		if (pending || !cell?.move || !transfer) {
			event.preventDefault()
			return
		}

		source = cell
		cell.cell.setAttribute('data-tree-list-drag-source', '')
		table.setAttribute('data-tree-list-dragging', '')
		transfer.effectAllowed = 'move'
		transfer.setData('application/x-itrocks-tree-item', cell.id)
		dragPreview(cell.cell, transfer)
	})

	table.addEventListener('dragover', event => {
		const item = destination(event)
		if (!item) {
			clearTarget()
			return
		}
		event.preventDefault()
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = 'move'
		}

		const position = dropPosition(item.cell, event.clientY)
		if (target !== item.cell) {
			clearTarget()
			target = item.cell
			target.append(branch)
		}
		target.dataset.treeListDrop = position
	})

	table.addEventListener('dragleave', event => {
		const next = event.relatedTarget
		if (!(next instanceof Node) || !table.contains(next)) {
			clearTarget()
		}
	})

	table.addEventListener('dragend', endDrag)

	table.addEventListener('drop', async event => {
		const item = destination(event)
		const url  = source?.move
		endDrag()
		if (!item || !url) return

		event.preventDefault()
		pending = true
		let failure = anchor.dataset.treeListMoveError || 'Unable to move this item.'
		try {
			const position = dropPosition(item.cell, event.clientY)
			const reversed = (anchor.dataset.treeList === item.column)
				&& (anchor.dataset.treeListDirection === 'descending')
			const response = await fetch(url, {
				body: JSON.stringify({
					position: !reversed || (position === 'child')
						? position
						: (position === 'before') ? 'after' : 'before',
					property: decodeURIComponent(item.column),
					target:   decodeURIComponent(item.id)
				}),
				headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
				method:  'POST'
			})
			if (response.status !== 204) {
				const result = await response.json().catch(() => undefined)
				moveError(table, (typeof result?.message === 'string') ? result.message : failure)
				return
			}
			const form = table.closest('form')
			if (form && table.isConnected) {
				failure = anchor.dataset.treeListRefreshError || 'Move saved. Refresh the list to see the updated tree.'
				await xTargetCall(form.action, form.target, { ...defaultOptions, targetHistoryDisable: true })
			}
		}
		catch {
			moveError(table, failure)
		}
		finally {
			pending = false
		}
	})
}
