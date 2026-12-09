import type { Type }            from '@itrocks/class-type'
import type { ListColumnsView } from '@itrocks/list'
import { AND }                  from '@itrocks/sql-functions'
import { OR }                   from '@itrocks/sql-functions'
import { dataSource }           from '@itrocks/storage'
import type { Identifier }      from '@itrocks/storage'
import { isIdentifier }         from '@itrocks/storage'
import type { ProjectionRow }   from '@itrocks/storage'
import type { SearchType }      from '@itrocks/storage'

function parentIds(rows: readonly ProjectionRow[], index: number): Identifier[]
{
	return rows.map(row => {
		const cell = row.cells[index]
		return (cell?.kind === 'value') ? cell.value : undefined
	}).filter(isIdentifier)
}

function searchDirections(prefixes: readonly string[])
{
	const directions = { ancestors: 0, descendants: 0, siblingDescendants: 0, siblings: false }
	for (const prefix of prefixes) {
		for (const arrow of prefix.match(/↑↑|↓↓|[↑↓↔⇈⇊]/g) ?? []) {
			if (arrow === '↔') {
				directions.siblings = true
				continue
			}
			const depth = ((arrow === '↑') || (arrow === '↓')) ? 1 : Infinity
			if (arrow.startsWith('↑') || (arrow === '⇈')) {
				directions.ancestors = Math.max(directions.ancestors, depth)
				continue
			}
			directions.descendants = Math.max(directions.descendants, depth)
			if (directions.siblings) {
				directions.siblingDescendants = Math.max(directions.siblingDescendants, depth)
			}
		}
	}
	return directions
}

async function walk(
	first: readonly Identifier[], visited: Set<Identifier>, next: (ids: Identifier[]) => Promise<Identifier[]>
): Promise<Identifier[]>
{
	const related: Identifier[] = []
	let   frontier              = first
	while (frontier.length) {
		const ids: Identifier[] = []
		for (const id of frontier) {
			if (visited.has(id)) continue
			ids.push(id)
			related.push(id)
			visited.add(id)
		}
		if (!ids.length) break
		frontier = await next(ids)
	}
	return related
}

export function treeSearch(type: Type, parents: readonly string[]): NonNullable<ListColumnsView['searchModifiers']>
{
	return {
		characters: '↑↓↔⇈⇊',
		async expand(criteria, scopedCriteria, prefixes, access, scope)
		{
			const { ancestors, descendants, siblingDescendants, siblings } = searchDirections(prefixes)

			// A stored identity is available through the authorised parent relation.
			await Promise.all(parents.map(parent => access.authorise(parent)))
			const source   = dataSource()
			const paths    = (ancestors || siblings) ? parents.map(parent => `${parent}.id`) : []
			const { rows } = await source.select(type, paths, scopedCriteria)
			if (!rows.length) return criteria

			const branches: SearchType[] = [criteria]
			const roots                  = rows.map(row => row.rootId)
			const rootSet                = new Set(roots)
			const relatedIds             = new Set<Identifier>()

			const rootsOf = async function(branch: SearchType) {
				const result = await source.select(type, [], scoped(branch))
				return result.rows.map(row => row.rootId)
			}
			const scoped = function(branch: SearchType): SearchType {
				return (scope && Reflect.ownKeys(scope).length)
					? { [AND]: [branch, scope] }
					: branch
			}

			for (const [index, parent] of parents.entries()) {
				const directParents  = paths.length ? parentIds(rows, index) : []
				const parentMatches  = new Set((descendants === 1) ? roots : [])
				const recursiveRoots = new Set((descendants === Infinity) ? roots : [])
				if (siblings) {
					for (const id of directParents) {
						parentMatches.add(id)
					}
				}
				if (siblingDescendants && directParents.length) {
					const peerRoots = await rootsOf({ [parent]: [...new Set(directParents)] })
					const origins   = (siblingDescendants === 1)
						? parentMatches
						: recursiveRoots
					for (const id of peerRoots) {
						if (!rootSet.has(id)) {
							origins.add(id)
						}
					}
				}
				if (parentMatches.size) {
					branches.push({ [parent]: [...parentMatches] })
				}
				if (ancestors === Infinity) {
					const parentIdsOf = async function(ids: Identifier[]) {
						const result = await source.select(type, [paths[index]], scoped({ id: ids }))
						return parentIds(result.rows, 0)
					}
					const found = await walk(directParents, new Set(rootSet), parentIdsOf)
					for (const id of found) {
						relatedIds.add(id)
					}
				}
				else if (ancestors === 1) {
					for (const id of directParents) {
						relatedIds.add(id)
					}
				}
				if (recursiveRoots.size) {
					const childrenOf = (ids: Identifier[]) => rootsOf({ [parent]: ids })
					const found      = await walk(await childrenOf([...recursiveRoots]), recursiveRoots, childrenOf)
					for (const id of found) {
						relatedIds.add(id)
					}
				}
			}
			if (relatedIds.size) {
				branches.push({ id: [...relatedIds] })
			}
			return (branches.length > 1)
				? { [OR]: branches }
				: criteria
		}
	}
}
