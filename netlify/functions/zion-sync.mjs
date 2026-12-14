import {archive, settings} from '../lib/stories.mjs';
import {synchronize} from '../lib/instagram.mjs';

export const config = {schedule:'*/15 * * * *'};
export default async () => {
    const options = settings();
    if (!options) return;
    try {
        await synchronize(archive(), options);
    } catch {
        // Never log Graph URLs, response bodies or fetch exceptions.
        throw new Error('Life at Zion sync failed. Check account, token and Netlify Blobs.');
    }
};
