import type { Binary }      from '@itrocks/property-type'
import type { OutlineRole } from './outline-role.js'

export declare class Item
{
	boldPath?:     Binary
	callbackPath?: Binary
	classPath?:    Binary
	code:          string
	family?:       Binary
	featured:      boolean
	organization?: Binary
	otherParent?:  Item
	outlineRole?:  OutlineRole
	parent?:       Item
	stylePath?:    Binary
	title:         string
}
