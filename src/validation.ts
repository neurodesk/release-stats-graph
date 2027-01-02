import { Response } from 'express';

const OWNER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPO_REGEX = /^[A-Za-z0-9._-]{1,100}$/;
const HEX_COLOR_REGEX = /^(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export const SVG_CONTENT_TYPE = 'image/svg+xml; charset=utf-8';
export const JSON_CONTENT_TYPE = 'application/json; charset=utf-8';
export const SVG_CONTENT_SECURITY_POLICY = "default-src 'none'; style-src 'unsafe-inline'";

export function isValidOwner(value: unknown): value is string {
    return typeof value === 'string' && OWNER_REGEX.test(value);
}

export function isValidRepo(value: unknown): value is string {
    return typeof value === 'string' && REPO_REGEX.test(value) && value !== '.' && value !== '..';
}

export function parseHexColor(value: unknown): string | undefined {
    if (typeof value !== 'string') {
        return undefined;
    }
    const trimmed = value.trim();
    const normalized = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
    return HEX_COLOR_REGEX.test(normalized) ? normalized : undefined;
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
    return parseHexColor(value) ?? fallback;
}

export function escapeXml(value: string): string {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function setSvgHeaders(res: Response, cacheControl: string): void {
    res.setHeader('Cache-Control', cacheControl);
    res.set('Content-Type', SVG_CONTENT_TYPE);
    res.setHeader('Content-Security-Policy', SVG_CONTENT_SECURITY_POLICY);
    res.setHeader('X-Content-Type-Options', 'nosniff');
}

export function setJsonHeaders(res: Response, cacheControl?: string): void {
    if (cacheControl) {
        res.setHeader('Cache-Control', cacheControl);
    }
    res.set('Content-Type', JSON_CONTENT_TYPE);
    res.setHeader('X-Content-Type-Options', 'nosniff');
}
