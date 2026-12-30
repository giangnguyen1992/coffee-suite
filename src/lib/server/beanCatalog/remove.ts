import { database } from '../database';
import { packungenLoeschen } from '../rezeptbuch';

export function remove({ beanId }: { beanId: number }): 'deleted' | 'has-shots' {
	return database()
		.transaction(() => {
			if (packungenLoeschen({ bohneId: beanId }) === 'hat-shots') return 'has-shots';
			for (const statement of [
				'DELETE FROM bohne_land WHERE bohne_id = ?',
				'DELETE FROM bohne_bild WHERE bohne_id = ?',
				'DELETE FROM startvorschlag WHERE bohne_id = ?',
				'DELETE FROM bohne WHERE id = ?'
			]) {
				database().prepare(statement).run(beanId);
			}
			return 'deleted';
		})
		.immediate();
}
