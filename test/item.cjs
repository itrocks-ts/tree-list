const { File }           = require('@itrocks/class-file')
const { Representative } = require('@itrocks/class-view')
const { List }           = require('@itrocks/list-properties')
const { Tree }           = require('@itrocks/tree-property')

class Item
{
	boldPath
	callbackPath
	classPath
	family
	organization
	stylePath
}

File(__filename)(Item)
List('title')(Item)
Representative('code', 'title')(Item)
Tree('parent')(Item.prototype, 'family')
Tree('otherParent')(Item.prototype, 'organization')
Tree('parent', 'featured')(Item.prototype, 'boldPath')
Tree('parent', 'featured', 'featured-item')(Item.prototype, 'classPath')
Tree('parent', 'featured', 'font-family: "A Font"')(Item.prototype, 'stylePath')
Tree('parent', 'outlineRole', role => `color: ${role.color}`)(Item.prototype, 'callbackPath')

module.exports = { Item }
