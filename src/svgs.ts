import { graphStyle } from './styles/graphStyle';
import { pointAnimation, lineAnimation } from './styles/graphAnimation';
import { GraphArgs, ReleaseMarker } from './interfaces/interface';
import { escapeXml, sanitizeHexColor } from './validation';

const DEFAULT_COLORS = {
    areaColor: '9e4c98',
    bgColor: 'ffcfe9',
    borderColor: 'ffffff',
    color: '9e4c98',
    titleColor: '9e4c98',
    lineColor: '9e4c98',
    pointColor: '403d3d',
};

const renderReleaseMarkers = (
    markers: ReleaseMarker[],
    width: number,
    height: number,
    color: string,
): string => {
    // Chart area bounds matching Chartist's layout
    const chartLeft = 90; // axisY offset (70) + left padding (20)
    const chartRight = width - 50; // right padding
    const chartTop = 80; // top padding
    const chartBottom = height - 100; // axisX offset (80) + bottom padding (20)
    const chartWidth = chartRight - chartLeft;

    const markerSize = 3;
    const safeColor = sanitizeHexColor(color, DEFAULT_COLORS.color);

    return markers
        .map((m) => {
            const x = chartLeft + m.xPercent * chartWidth;
            const diamondY = chartTop;
            const labelY = diamondY - markerSize - 6;
            return `
            <line x1="${x}" y1="${chartTop}" x2="${x}" y2="${chartBottom}"
                stroke="#${safeColor}" stroke-width="1" stroke-opacity="0.1" stroke-dasharray="4,3"/>
            <polygon points="${x},${diamondY - markerSize} ${x + markerSize},${diamondY} ${x},${
                diamondY + markerSize
            } ${x - markerSize},${diamondY}"
                fill="#${safeColor}" fill-opacity="0.6"/>
            <text x="${x}" y="${labelY}" fill="#${safeColor}"
                font-size="8" font-family="'Segoe UI', Ubuntu, Sans-Serif"
                text-anchor="start" opacity="0.6"
                transform="rotate(-45, ${x}, ${labelY})">${escapeXml(m.tag_name)}</text>`;
        })
        .join('');
};

export const graphSvg = (props: GraphArgs) => {
    const bgColor = sanitizeHexColor(props.colors.bgColor, DEFAULT_COLORS.bgColor);
    const borderColor = sanitizeHexColor(props.colors.borderColor, DEFAULT_COLORS.borderColor);
    const color = sanitizeHexColor(props.colors.color, DEFAULT_COLORS.color);
    const titleColor = sanitizeHexColor(props.colors.titleColor, color);
    const lineColor = sanitizeHexColor(props.colors.lineColor, DEFAULT_COLORS.lineColor);
    const pointColor = sanitizeHexColor(props.colors.pointColor, DEFAULT_COLORS.pointColor);
    const areaColor = sanitizeHexColor(props.colors.areaColor, DEFAULT_COLORS.areaColor);

    return `
    <svg
        width="100%"
        height="100%"
        viewBox="0 0 ${props.width} ${props.height}"
        preserveAspectRatio="xMidYMin meet"
        fill="none"
        xmlns="http://www.w3.org/2000/svg">
            <rect xmlns="http://www.w3.org/2000/svg" data-testid="card_bg" id="cardBg"
            x="0" y="0" rx="${props.radius}" height="100%" stroke="#E4E2E2" fill-opacity="1"
            width="100%" fill="#${bgColor}" stroke-opacity="1" style="stroke:#${borderColor}; stroke-width:1;"/>

            <style>
                body {
                    font: 600 18px 'Segoe UI', Ubuntu, Sans-Serif;
                }
                .header {
                    font: 600 20px 'Segoe UI', Ubuntu, Sans-Serif;
                    text-align: center;
                    color: #${titleColor};
                    margin-top: 20px;
                }
                svg {
                    font: 600 18px 'Segoe UI', Ubuntu, Sans-Serif;
                    user-select: none;
                }
                ${graphStyle(color, lineColor, pointColor, areaColor)}
                ${pointAnimation()}
                ${lineAnimation()}
            </style>

            <foreignObject x="0" y="0" width="${props.width}" height="50">
                <h1 xmlns="http://www.w3.org/1999/xhtml" class="header">
                    ${escapeXml(props.title)}
                </h1>
            </foreignObject>
            <g class="legend" transform="translate(${(props.width - 240) / 2}, ${
                props.height - 18
            })">
                <rect x="0" y="0" width="12" height="12" fill="#5bcdec"/>
                <text x="18" y="11" fill="#${color}" font-size="12" font-family="'Segoe UI', Ubuntu, Sans-Serif">macOS</text>
                <rect x="80" y="0" width="12" height="12" fill="#f9a825"/>
                <text x="98" y="11" fill="#${color}" font-size="12" font-family="'Segoe UI', Ubuntu, Sans-Serif">Linux</text>
                <rect x="150" y="0" width="12" height="12" fill="#4caf50"/>
                <text x="168" y="11" fill="#${color}" font-size="12" font-family="'Segoe UI', Ubuntu, Sans-Serif">Windows</text>
            </g>
            ${props.line}
            ${renderReleaseMarkers(props.releaseMarkers || [], props.width, props.height, color)}
    </svg>
`;
};

export const invalidUserSvg = (data: string) => `
    <svg
        width="400"
        height="200"
        viewBox="0 0 420 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg">
        <style>
                svg {
                    font: 600 14px 'Segoe UI', Ubuntu, Sans-Serif;
                }
        </style>
        <rect xmlns="http://www.w3.org/2000/svg" data-testid="card_bg" id="cardBg" x="0.5"
        y="0.5" rx="4.5" height="100%" stroke="#E4E2E2" fill-opacity="1" width="100%"
        fill="#44475a" stroke-opacity="1"/>
        <text x="20" y="100" fill="#bd93f9">${escapeXml(data)}</text>
    </svg>
`;
