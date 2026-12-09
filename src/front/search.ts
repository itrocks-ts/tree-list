import { build }             from '@itrocks/build/build.js'
import { splitSearchPrefix } from '@itrocks/list/search-expression.js'

type PrefixEdit       = { end: number; start: number; text: string }
type SelectionOffsets = { anchor: number; focus: number }

const arrows = '↑↓↔⇈⇊'
const list   = 'article[data-action="list"]:has(> [data-tree-list])'

function fieldSelection(field: HTMLInputElement): SelectionOffsets
{
	const start = field.selectionStart ?? field.value.length
	const end   = field.selectionEnd   ?? field.value.length
	return (field.selectionDirection === 'backward')
		? { anchor: end,   focus: start }
		: { anchor: start, focus: end }
}

function moveOffset(offset: number, start: number, end: number, length: number): number
{
	if (offset >= end)   return offset + length - (end - start)
	if (offset <= start) return offset
	return start + Math.min(offset - start, length)
}

function prefixEdits(prefix: string, arrow: string, recursive: string | undefined, caret: number): PrefixEdit[]
{
	const tokens = [...prefix.matchAll(/↑+|↓+|[↔⇈⇊]/g)]
	const mode   = selectedArrow(prefix, arrow, recursive)
	if (mode) {
		const text = (mode === arrow) ? (recursive ?? '') : ''
		return tokens.filter(([token]) => (token[0] === arrow) || (token === recursive)).map(({ 0: token, index }) => ({
			end: index + token.length,
			start: index, text
		}))
	}

	const containing = tokens.find(({ 0: token, index }) => (caret > index) && (caret < index + token.length))
	if (containing) {
		const { 0: token, index } = containing
		caret = (caret - index < token.length / 2) ? index : (index + token.length)
	}
	return [{ end: caret, start: caret, text: arrow }]
}

function selectedArrow(prefix: string, arrow: string, recursive?: string): string
{
	if (recursive) {
		if (prefix.includes(recursive)) return recursive
		const double = arrow.repeat(2)
		if (prefix.includes(double)) return double
	}
	return prefix.includes(arrow) ? arrow : ''
}

function updatePrefix(prefix: string, arrow: string, recursive: string | undefined, selection: SelectionOffsets)
	: { prefix: string } & SelectionOffsets
{
	let   { anchor, focus } = selection
	const edits             = prefixEdits(prefix, arrow, recursive, Math.max(0, Math.min(focus, prefix.length)))
	for (const { end, start, text } of edits.reverse()) {
		const after  = prefix.slice(end)
		const before = prefix.slice(0, start)
		const last   = before.at(-1)
		// Deleting a separator arrow must not merge two direct arrows into a recursive alias.
		const replacement = (!text && ((last === '↑') || (last === '↓')) && (last === after[0])) ? ' ' : text
		anchor            = moveOffset(anchor, start, end, replacement.length)
		focus             = moveOffset(focus, start, end, replacement.length)
		prefix            = before + replacement + after
	}
	const leading = prefix.length - prefix.trimStart().length
	const result  = prefix.trim()
	return {
		anchor: Math.max(0, Math.min(anchor - leading, result.length)),
		focus:  Math.max(0, Math.min(focus  - leading, result.length)),
		prefix: result
	}
}

function writePrefix(field: HTMLInputElement, caret: SelectionOffsets, arrow: string, recursive?: string): void
{
	const value            = field.value
	const { prefix, text } = splitSearchPrefix(value, arrows)
	const end              = value.length - text.length
	const next             = updatePrefix(prefix, arrow, recursive, caret)
	const separator        = next.prefix ? value.slice(prefix.length, end) : ''
	const content          = next.prefix + separator
	const offset           = (position: number, moved: number) => {
		if (position >= end)           return content.length + position - end
		if (position >= prefix.length) return next.prefix.length + Math.min(position - prefix.length, separator.length)
		return moved
	}
	const anchor = offset(caret.anchor, next.anchor)
	const focus  = offset(caret.focus,  next.focus)
	field.focus({ preventScroll: true })
	field.value = content + text
	field.setSelectionRange(Math.min(anchor, focus), Math.max(anchor, focus), (anchor > focus) ? 'backward' : 'forward')
	field.dispatchEvent(new InputEvent('input', { bubbles: true }))
}

build<HTMLInputElement>(
	`${list} > form input[data-property-filter]`,
	field => {
		if (field.nextElementSibling?.classList.contains('tree-list-search-tools')) return
		const anchor   = field.closest(list)?.querySelector<HTMLElement>(':scope > [data-tree-list]')
		const property = encodeURIComponent(field.dataset.propertyFilter ?? '')
		if (!anchor?.dataset.treeListProperties?.split(' ').includes(property)) return
		const template = anchor.querySelector<HTMLTemplateElement>(':scope > template')
		const tools    = template?.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined
		if (!tools) return

		const buttons = [...tools.querySelectorAll<HTMLButtonElement>('button[data-arrow]')].map(button => ({
			arrow:          button.dataset.arrow!,
			button,
			clearTitle:     button.dataset.clearTitle!,
			initialTitle:   button.title,
			recursiveArrow: button.dataset.recursiveArrow,
			recursiveTitle: button.dataset.recursiveTitle
		}))
		let selection: SelectionOffsets | undefined

		const refresh = () => {
			const { prefix } = splitSearchPrefix(field.value, arrows)
			for (const { arrow, button, clearTitle, initialTitle, recursiveArrow, recursiveTitle } of buttons) {
				const mode  = selectedArrow(prefix, arrow, recursiveArrow)
				const glyph = (mode && (mode !== arrow)) ? recursiveArrow! : arrow
				const title = mode ? (((mode === arrow) && recursiveTitle) || clearTitle) : initialTitle
				if (button.textContent !== glyph) button.textContent = glyph
				button.title = title
				button.setAttribute('aria-label', title)
				button.setAttribute('aria-pressed', String(!!mode))
			}
		}
		field.after(tools)
		field.addEventListener('focus', () => {
			tools.setAttribute('data-active', '')
			refresh()
		})
		field.addEventListener('input', refresh)
		field.addEventListener('blur', event => {
			if (tools.contains(event.relatedTarget as Node | null)) {
				selection = fieldSelection(field)
			}
			else {
				tools.removeAttribute('data-active')
			}
		})
		tools.addEventListener('focusout', event => {
			if ((event.relatedTarget === field) || tools.contains(event.relatedTarget as Node | null)) return
			tools.removeAttribute('data-active')
		})
		tools.addEventListener('pointerdown', event => {
			if ((event.button !== 0) || !event.isPrimary) return
			event.preventDefault()
			event.stopPropagation()
		})
		for (const { arrow, button, recursiveArrow } of buttons) {
			button.addEventListener('click', () => {
				const caret = (document.activeElement === field) ? fieldSelection(field) : (selection ?? fieldSelection(field))
				writePrefix(field, caret, arrow, recursiveArrow)
			})
		}
		tools.toggleAttribute('data-active', document.activeElement === field)
		refresh()
	}
)
