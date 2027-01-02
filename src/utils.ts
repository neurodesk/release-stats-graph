import { Response } from 'express';
import { Card } from './GraphCards';
import { invalidUserSvg } from './svgs';
import { selectColors } from './styles/themes';
import { QueryOption, ParsedQs, ReleaseDetails } from './interfaces/interface';
import { estimateQuarterlyDownloads } from './quarterlyEstimator';
import { parseHexColor, setSvgHeaders } from './validation';

const parseClampedNumber = (value: unknown, min: number, max: number, fallback: number): number => {
    if (value === undefined || value === null || String(value).trim() === '') {
        return fallback;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.min(Math.max(parsed, min), max) : fallback;
};

export class Utilities {
    public owner: string;
    public repo: string;
    constructor(private readonly queryString: ParsedQs) {
        this.owner = String(this.queryString.owner);
        this.repo = String(this.queryString.repo);
    }

    private getColors() {
        const theme =
            typeof this.queryString.theme === 'string' && this.queryString.theme.length > 0
                ? this.queryString.theme
                : 'default';
        const themeColors = selectColors(theme);
        const validColor = parseHexColor(this.queryString.color);
        const validTitleColor = parseHexColor(this.queryString.title_color);
        const validBorderColor = parseHexColor(this.queryString.border_color);

        return {
            areaColor: parseHexColor(this.queryString.area_color) ?? themeColors.areaColor,
            bgColor: parseHexColor(this.queryString.bg_color) ?? themeColors.bgColor,
            borderColor:
                validBorderColor ??
                (String(this.queryString.hide_border) === 'true'
                    ? '0000' // transparent
                    : themeColors.borderColor),
            color: validColor ?? themeColors.color,
            titleColor: validTitleColor ?? validColor ?? themeColors.titleColor,
            lineColor: parseHexColor(this.queryString.line) ?? themeColors.lineColor,
            pointColor: parseHexColor(this.queryString.point) ?? themeColors.pointColor,
        };
    }

    public queryOptions() {
        let area = false;
        if (String(this.queryString.area) === 'true') {
            area = true;
        }

        // Custom options for user
        const colors = this.getColors();

        const options: QueryOption = {
            owner: this.owner,
            repo: this.repo,
            hide_title: String(this.queryString.hide_title) === 'true',
            radius: parseClampedNumber(this.queryString.radius, 0, 16, 0), // Border radius in range [0, 16]
            colors: colors,
            area: area,
            height: parseClampedNumber(this.queryString.height, 200, 600, 420), // Custom height implementation from range [200, 600], if not specified use default value - 420
            grid: this.queryString.grid === 'false' ? false : true,
        };

        if (this.queryString.custom_title)
            options['custom_title'] = String(this.queryString.custom_title);

        return options;
    }

    public async buildGraph(fetchReleaseData: string | ReleaseDetails) {
        if (typeof fetchReleaseData === 'object') {
            const options = this.queryOptions();
            let title = '';

            if (!options.hide_title) {
                if (options.custom_title) {
                    title = options.custom_title;
                } else {
                    title = `${options.owner}/${options.repo} Quarterly Downloads`;
                }
            }

            const graph = new Card(
                options.height,
                1200,
                options.radius,
                options.colors,
                title,
                options.area,
                options.grid,
            );
            const from = this.queryString.from ? String(this.queryString.from) : undefined;
            const to = this.queryString.to ? String(this.queryString.to) : undefined;
            const quarterlyData = estimateQuarterlyDownloads(
                fetchReleaseData.releases,
                undefined,
                from,
                to,
            );
            const getChart = await graph.buildGraph(quarterlyData, fetchReleaseData.releases);
            return {
                finalGraph: getChart,
                header: {
                    maxAge: 'public, max-age=86400', // 1 day
                },
            };
        } else {
            return {
                finalGraph: invalidUserSvg(fetchReleaseData),
                header: { maxAge: 'no-store, max-age=0' },
            };
        }
    }

    public setHttpHeader(res: Response, directivesAndAge: string): void {
        setSvgHeaders(res, directivesAndAge);
    }
}
