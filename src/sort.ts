import { Reverse } from '@itrocks/sort'
import { Sort }    from '@itrocks/storage'

export class TreeListSort
{

	apply(_requested: () => Sort | undefined, path: string, reverse?: boolean): Sort | undefined
	{
		return new Sort(reverse ? [new Reverse(path), new Reverse('id')] : [path, 'id'])
	}

}
