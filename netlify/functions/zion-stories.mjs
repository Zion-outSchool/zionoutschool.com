import {archive, serve, settings} from '../lib/stories.mjs';

export default async req => {
    const config = settings();
    return serve(req, config, config && archive());
};
