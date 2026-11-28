
type AscendingParent = {
	lastChild?: number
	row:        number
}

type DrawLine    = (row: number, lane: number, line: Line) => void
export type Line = 'branch' | 'down' | 'start-down' | 'start-up' | 'up' | 'vertical'

export type TreeNode = {
	key:    string
	level:  number
	parent: string
}

export class TreeLines
{

	private readonly ascending  = new Map<string, AscendingParent>()
	private readonly descending = new Map<string, number[]>()

	private previous?: TreeNode & {
		childAbove: boolean
		row:        number
	}

	constructor(private readonly reverse: boolean | undefined, private readonly draw: DrawLine) {}

	append(node: TreeNode, row: number): void
	{
		if (this.reverse === undefined) {
			this.appendAdjacent(node, row)
		}
		else if (this.reverse) {
			this.appendDescending(node, row)
		}
		else {
			this.appendAscending(node, row)
		}
	}

	private appendAdjacent(node: TreeNode, row: number): void
	{
		const previous = this.previous
		if (previous?.row !== row - 1) {
			this.previous = { ...node, childAbove: false, row }
			return
		}

		const childAbove = previous.parent === node.key
		if (childAbove) {
			this.draw(previous.row, node.level, 'down')
			this.draw(row, node.level, 'start-up')
		}
		else if (node.parent === previous.key) {
			this.draw(previous.row, previous.level, previous.childAbove ? 'vertical' : 'start-down')
			this.draw(row, previous.level, 'up')
		}
		this.previous = { ...node, childAbove, row }
	}

	private appendAscending(node: TreeNode, row: number): void
	{
		const parent = this.ascending.get(node.parent)
		if (parent) {
			const lane = node.level - 1
			if (parent.lastChild !== undefined) {
				this.draw(parent.lastChild, lane, 'branch')
			}
			else {
				this.draw(parent.row, lane, 'start-down')
			}
			for (let index = (parent.lastChild ?? parent.row) + 1; index < row; index ++) {
				this.draw(index, lane, 'vertical')
			}
			this.draw(row, lane, 'up')

			parent.lastChild = row
		}
		this.ascending.set(node.key, { row })
	}

	private appendDescending(node: TreeNode, row: number): void
	{
		const children = this.descending.get(node.key)
		if (children) {
			this.descending.delete(node.key)
			this.draw(row, node.level, 'start-up')
			// A parent found later can complete lines in any previously received lot.
			let child = 0
			for (let index = children[0]; index < row; index ++) {
				if (index !== children[child]) {
					this.draw(index, node.level, 'vertical')
					continue
				}
				this.draw(index, node.level, child ? 'branch' : 'down')
				child ++
			}
		}
		if (!node.parent) return
		let siblings = this.descending.get(node.parent)
		if (!siblings) {
			siblings = []
			this.descending.set(node.parent, siblings)
		}
		siblings.push(row)
	}

}
