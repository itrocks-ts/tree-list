const { File }           = require('@itrocks/class-file')
const { Representative } = require('@itrocks/class-view')
const { List }           = require('@itrocks/list-properties')
const { Tree }           = require('@itrocks/tree-property')

class Item
{

	family
	organization

}

File(__filename)(Item)
List('title')(Item)
Representative('code', 'title')(Item)
Tree('parent')(Item.prototype, 'family')
Tree('otherParent')(Item.prototype, 'organization')

module.exports = { Item }
