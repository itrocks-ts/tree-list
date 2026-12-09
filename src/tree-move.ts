import { Action }       from '@itrocks/action'
import type { Request } from '@itrocks/action-request'
import { listAccess }   from '@itrocks/list'
import { readOnlyOf }   from '@itrocks/read-only'
import { tr }           from '@itrocks/translate'
import { moveTree }     from '@itrocks/tree-property'
import { treeOf }       from '@itrocks/tree-property'

export class TreeMove extends Action
{

	async json(request: Request)
	{
		if (request.request.method !== 'POST') {
			return this.jsonResponse({ error: 'method-not-allowed' }, 405, { Allow: 'POST' })
		}
		const { position, property, target } = request.data
		if (
			(request.ids.length !== 1) || !/^\d+$/.test(request.ids[0])
			|| typeof property !== 'string' || typeof target !== 'string'
			|| !/^\d+$/.test(target) || (position !== 'before' && position !== 'child' && position !== 'after')
		) {
			return this.failure('invalid-tree-move', 400)
		}
		const type   = request.type
		const parent = treeOf(type, property)
		if (parent === undefined) {
			return this.failure('invalid-tree-property', 400)
		}
		try {
			const access = await listAccess(request)
			await access.authorise(property)
			await access.authorise(parent)
		}
		catch {
			return this.failure('tree-move-forbidden', 403, 'You cannot move this item')
		}
		const object = await request.getObject()
		if (!object) {
			return this.failure('tree-record-not-found', 404, 'The item to move no longer exists')
		}
		if (readOnlyOf(object as Record<string, unknown>, parent)) {
			return this.failure('tree-move-forbidden', 403, 'You cannot move this item')
		}
		try {
			await moveTree(type, property, request.ids[0], target, position)
		}
		catch (error) {
			if (error instanceof RangeError) {
				return (error.message === 'Circular tree parent relation')
					? this.failure('circular-tree-relation', 409, 'This move would create a cycle in the tree')
					: this.failure('tree-move-conflict', 409)
			}
			throw error
		}
		return this.htmlResponse('', 204)
	}

	private failure(error: string, status: number, message = 'Unable to move this item')
	{
		return this.jsonResponse({ error, message: tr(message) }, status)
	}

}
