import { Utilities } from './utils';
import { Request, Response } from 'express';
import { Fetcher } from './fetcher';
import { invalidUserSvg } from './svgs';
import { ReleaseDetails } from './interfaces/interface';
import { isValidOwner, isValidRepo, setJsonHeaders, setSvgHeaders } from './validation';

export class Handlers {
    public getRoot(_req: Request, res: Response) {
        res.set('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.send(`<h1>GitHub Readme Activity Graph 📈</h1>`);
    }

    public async getGraph(req: Request, res: Response) {
        try {
            if (!isValidOwner(req.query.owner) || !isValidRepo(req.query.repo)) {
                setSvgHeaders(res, 'no-store, max-age=0');
                res.status(400).send(invalidUserSvg('Invalid owner or repo parameter'));
                return;
            }

            const utils = new Utilities(req.query);

            const fetcher = new Fetcher(utils.owner, utils.repo);
            const fetchReleaseData = await fetcher.fetchReleases();

            const { finalGraph, header } = await utils.buildGraph(fetchReleaseData);
            utils.setHttpHeader(res, header.maxAge);

            res.status(200).send(finalGraph);
        } catch (error) {
            setSvgHeaders(res, 'no-store, max-age=0');
            res.status(500).send(invalidUserSvg('Something unexpected happened 💥'));
        }
    }

    public async getData(req: Request, res: Response) {
        try {
            if (!isValidOwner(req.query.owner) || !isValidRepo(req.query.repo)) {
                setJsonHeaders(res, 'no-store, max-age=0');
                res.status(400).json({ error: 'Invalid owner or repo parameter' });
                return;
            }

            const utils = new Utilities(req.query);

            const fetcher = new Fetcher(utils.owner, utils.repo);
            const fetchReleaseData: ReleaseDetails | string = await fetcher.fetchReleases();

            if (typeof fetchReleaseData === 'object') {
                setJsonHeaders(res);
                res.status(200).json(fetchReleaseData);
            } else {
                const statusCode = fetchReleaseData.startsWith('Failed to fetch') ? 502 : 404;
                setJsonHeaders(res, 'no-store, max-age=0');
                res.status(statusCode).json({ error: fetchReleaseData });
            }
        } catch (error) {
            setJsonHeaders(res, 'no-store, max-age=0');
            res.status(500).json({ error: 'Something unexpected happened' });
        }
    }
}
