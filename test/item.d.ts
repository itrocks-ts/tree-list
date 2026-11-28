import type { Binary } from '@itrocks/property-type'

export declare class Item
{

	code:          string
	family?:       Binary
	organization?: Binary
	otherParent?:  Item
	parent?:       Item
	title:         string

}
