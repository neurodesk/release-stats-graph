import express from 'express';
import request from 'supertest';
import { Fetcher } from '../src/fetcher';
import { Handlers } from '../src/handlers';
import { graphSvg, invalidUserSvg } from '../src/svgs';
import { Utilities } from '../src/utils';
import {
    escapeXml,
    isValidOwner,
    isValidRepo,
    parseHexColor,
    SVG_CONTENT_SECURITY_POLICY,
} from '../src/validation';
import { fakeGraphArgs } from './fakeInputs';

describe('Input validation and XML escaping', () => {
    describe('isValidOwner', () => {
        it('accepts valid GitHub owner names', () => {
            expect(isValidOwner('neurodesk')).toBe(true);
            expect(isValidOwner('cli')).toBe(true);
            expect(isValidOwner('a')).toBe(true);
            expect(isValidOwner('my-org-123')).toBe(true);
            expect(isValidOwner('a'.repeat(39))).toBe(true);
        });

        it('rejects invalid owner names', () => {
            expect(isValidOwner('')).toBe(false);
            expect(isValidOwner(undefined)).toBe(false);
            expect(isValidOwner(['neurodesk'])).toBe(false);
            expect(isValidOwner('-leading')).toBe(false);
            expect(isValidOwner('trailing-')).toBe(false);
            expect(isValidOwner('a'.repeat(40))).toBe(false);
            expect(isValidOwner('owner/repo')).toBe(false);
            expect(isValidOwner('owner.name')).toBe(false);
            expect(isValidOwner('owner<tag>')).toBe(false);
        });
    });

    describe('isValidRepo', () => {
        it('accepts valid GitHub repository names including dots and underscores', () => {
            expect(isValidRepo('release-stats-graph')).toBe(true);
            expect(isValidRepo('neurodesk.github.io')).toBe(true);
            expect(isValidRepo('my_repo_1')).toBe(true);
            expect(isValidRepo('.github')).toBe(true);
            expect(isValidRepo('a'.repeat(100))).toBe(true);
        });

        it('rejects invalid repository names', () => {
            expect(isValidRepo('')).toBe(false);
            expect(isValidRepo(undefined)).toBe(false);
            expect(isValidRepo(['repo'])).toBe(false);
            expect(isValidRepo('.')).toBe(false);
            expect(isValidRepo('..')).toBe(false);
            expect(isValidRepo('a'.repeat(101))).toBe(false);
            expect(isValidRepo('owner/repo')).toBe(false);
            expect(isValidRepo('repo name')).toBe(false);
            expect(isValidRepo('repo<tag>')).toBe(false);
        });
    });

    describe('parseHexColor and Utilities color handling', () => {
        it('accepts 3, 4, 6, and 8 hex digit colors with or without #', () => {
            expect(parseHexColor('fff')).toBe('fff');
            expect(parseHexColor('#fff')).toBe('fff');
            expect(parseHexColor('0000')).toBe('0000');
            expect(parseHexColor('#0000')).toBe('0000');
            expect(parseHexColor('44475a')).toBe('44475a');
            expect(parseHexColor('#44475a')).toBe('44475a');
            expect(parseHexColor('00000000')).toBe('00000000');
            expect(parseHexColor('#1A2b3C4d')).toBe('1A2b3C4d');
        });

        it('rejects non-hex color values and falls back to theme defaults', () => {
            expect(parseHexColor('12345')).toBeUndefined();
            expect(parseHexColor('1234567')).toBeUndefined();
            expect(parseHexColor('gggggg')).toBeUndefined();
            expect(parseHexColor('fff; color: red')).toBeUndefined();
            expect(parseHexColor('fff" fill="red')).toBeUndefined();
            expect(parseHexColor(undefined)).toBeUndefined();

            const utils = new Utilities({
                owner: 'neurodesk',
                repo: 'release-stats-graph',
                bg_color: '#123abc',
                color: 'fff; font-size: 99px',
                border_color: 'not-a-color',
                title_color: '#abc',
                line: 'bad"value',
                point: '00ff0080',
                area_color: '12345',
                radius: 'invalid' as unknown as number,
                height: 'invalid' as unknown as number,
            });
            const opts = utils.queryOptions();

            expect(opts.colors).toEqual({
                areaColor: '9e4c98',
                bgColor: '123abc',
                borderColor: 'ffffff',
                color: '9e4c98',
                titleColor: 'abc',
                lineColor: '9e4c98',
                pointColor: '00ff0080',
            });
            expect(opts.radius).toBe(0);
            expect(opts.height).toBe(420);
        });
    });

    describe('XML escaping in SVG templates', () => {
        it('escapes XML special characters', () => {
            expect(escapeXml(`A & B <tag> "quoted" 'single'`)).toBe(
                'A &amp; B &lt;tag&gt; &quot;quoted&quot; &#39;single&#39;',
            );
        });

        it('escapes title, release marker tags, and invalid colors in graphSvg', () => {
            const svg = graphSvg({
                ...fakeGraphArgs,
                title: `Title <b attr="1"> & '2'`,
                colors: {
                    ...fakeGraphArgs.colors,
                    bgColor: 'fff" stroke="red',
                    color: '000; color: red',
                },
                releaseMarkers: [{ xPercent: 0.5, tag_name: `v1.0<beta>&"1"'a'` }],
            });

            expect(svg).toContain('Title &lt;b attr=&quot;1&quot;&gt; &amp; &#39;2&#39;');
            expect(svg).toContain('v1.0&lt;beta&gt;&amp;&quot;1&quot;&#39;a&#39;');
            expect(svg).not.toContain('<b attr="1">');
            expect(svg).not.toContain('<beta>');
            expect(svg).not.toContain('stroke="red');
            expect(svg).not.toContain('color: red');
            expect(svg).toContain('fill="#ffcfe9"');
        });

        it('escapes error messages in invalidUserSvg', () => {
            const svg = invalidUserSvg(`Missing <owner> & "repo" 'x'`);
            expect(svg).toContain('Missing &lt;owner&gt; &amp; &quot;repo&quot; &#39;x&#39;');
            expect(svg).not.toContain('<owner>');
        });
    });

    describe('Handler validation and response headers', () => {
        const handlers = new Handlers();
        const createApp = () => {
            const app = express();
            app.use(express.urlencoded({ extended: false }));
            app.get('/graph', handlers.getGraph);
            app.get('/data', handlers.getData);
            return app;
        };

        const getResponseText = (res: request.Response): string =>
            typeof res.text === 'string' ? res.text : res.body.toString('utf8');

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('rejects invalid owner or repo on GET /graph with 400 and SVG headers', async () => {
            const fetchSpy = jest.spyOn(Fetcher.prototype, 'fetchReleases');
            const app = createApp();

            const res = await request(app).get('/graph?owner=bad<owner>&repo=..');

            expect(res.status).toBe(400);
            expect(res.headers['content-type']).toBe('image/svg+xml; charset=utf-8');
            expect(res.headers['cache-control']).toBe('no-store, max-age=0');
            expect(res.headers['content-security-policy']).toBe(SVG_CONTENT_SECURITY_POLICY);
            expect(res.headers['x-content-type-options']).toBe('nosniff');
            expect(getResponseText(res)).toContain('Invalid owner or repo parameter');
            expect(fetchSpy).not.toHaveBeenCalled();
        });

        it('escapes custom_title and release tags and sets SVG headers on GET /graph', async () => {
            jest.spyOn(Fetcher.prototype, 'fetchReleases').mockResolvedValue({
                releases: [
                    {
                        tag_name: 'v1.0<tag>&"1"',
                        published_at: '2024-01-15T00:00:00Z',
                        platforms: { macos: 100, linux: 200, windows: 300 },
                    },
                ],
            });
            const app = createApp();

            const res = await request(app).get(
                '/graph?owner=neurodesk&repo=my_repo.v1&custom_title=Stats%20%3Cb%3E%26%221%22&bg_color=invalid%22%3E&from=2024-01-01&to=2024-03-31',
            );

            expect(res.status).toBe(200);
            expect(res.headers['content-type']).toBe('image/svg+xml; charset=utf-8');
            expect(res.headers['content-security-policy']).toBe(SVG_CONTENT_SECURITY_POLICY);
            expect(res.headers['x-content-type-options']).toBe('nosniff');
            expect(getResponseText(res)).toContain('Stats &lt;b&gt;&amp;&quot;1&quot;');
            expect(getResponseText(res)).toContain('v1.0&lt;tag&gt;&amp;&quot;1&quot;');
            expect(getResponseText(res)).not.toContain('<b>');
            expect(getResponseText(res)).not.toContain('invalid">');
        });

        it('escapes fetcher error text and sets SVG headers on GET /graph', async () => {
            jest.spyOn(Fetcher.prototype, 'fetchReleases').mockResolvedValue(
                'No releases found for <test> & "repo"',
            );
            const app = createApp();

            const res = await request(app).get('/graph?owner=neurodesk&repo=test-repo');

            expect(res.status).toBe(200);
            expect(res.headers['content-type']).toBe('image/svg+xml; charset=utf-8');
            expect(res.headers['cache-control']).toBe('no-store, max-age=0');
            expect(res.headers['content-security-policy']).toBe(SVG_CONTENT_SECURITY_POLICY);
            expect(res.headers['x-content-type-options']).toBe('nosniff');
            expect(getResponseText(res)).toContain(
                'No releases found for &lt;test&gt; &amp; &quot;repo&quot;',
            );
        });

        it('rejects invalid owner or repo on GET /data with 400 and JSON headers', async () => {
            const fetchSpy = jest.spyOn(Fetcher.prototype, 'fetchReleases');
            const app = createApp();

            const res = await request(app).get('/data?owner=bad/owner&repo=valid_repo');

            expect(res.status).toBe(400);
            expect(res.headers['content-type']).toBe('application/json; charset=utf-8');
            expect(res.headers['cache-control']).toBe('no-store, max-age=0');
            expect(res.headers['x-content-type-options']).toBe('nosniff');
            expect(res.body).toEqual({ error: 'Invalid owner or repo parameter' });
            expect(fetchSpy).not.toHaveBeenCalled();
        });

        it('returns JSON with explicit headers on GET /data success and error responses', async () => {
            const mockData = {
                releases: [
                    {
                        tag_name: 'v1.0.0',
                        published_at: '2024-01-15T00:00:00Z',
                        platforms: { macos: 10, linux: 20, windows: 30 },
                    },
                ],
            };
            const fetchSpy = jest
                .spyOn(Fetcher.prototype, 'fetchReleases')
                .mockResolvedValueOnce(mockData)
                .mockResolvedValueOnce('No releases found for neurodesk/my_repo.v1')
                .mockRejectedValueOnce(new Error('network error'));
            const app = createApp();

            const okRes = await request(app).get('/data?owner=neurodesk&repo=my_repo.v1');
            expect(okRes.status).toBe(200);
            expect(okRes.headers['content-type']).toBe('application/json; charset=utf-8');
            expect(okRes.headers['x-content-type-options']).toBe('nosniff');
            expect(okRes.body).toEqual(mockData);

            const notFoundRes = await request(app).get('/data?owner=neurodesk&repo=my_repo.v1');
            expect(notFoundRes.status).toBe(404);
            expect(notFoundRes.headers['content-type']).toBe('application/json; charset=utf-8');
            expect(notFoundRes.headers['cache-control']).toBe('no-store, max-age=0');
            expect(notFoundRes.headers['x-content-type-options']).toBe('nosniff');
            expect(notFoundRes.body).toEqual({
                error: 'No releases found for neurodesk/my_repo.v1',
            });

            const errRes = await request(app).get('/data?owner=neurodesk&repo=my_repo.v1');
            expect(errRes.status).toBe(500);
            expect(errRes.headers['content-type']).toBe('application/json; charset=utf-8');
            expect(errRes.headers['cache-control']).toBe('no-store, max-age=0');
            expect(errRes.headers['x-content-type-options']).toBe('nosniff');
            expect(errRes.body).toEqual({ error: 'Something unexpected happened' });

            expect(fetchSpy).toHaveBeenCalledTimes(3);
        });
    });
});
