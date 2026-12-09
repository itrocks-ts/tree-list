const { File }      = require('@itrocks/class-file')
const { Invisible } = require('@itrocks/property-view')

class OutlineRole
{

	color
	internalName

}

File(__filename)(OutlineRole)
Invisible()(OutlineRole.prototype, 'internalName')

module.exports = { OutlineRole }
