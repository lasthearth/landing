import { renderWikiMarkdown } from './render-wiki-markdown.function';

describe('renderWikiMarkdown player links', () => {
    it('uses the display name as text and user id as href', () => {
        const result = renderWikiMarkdown('[[player:user_1]]', {
            resolvePlayer: () => ({ userId: 'user_1', name: 'Ивар' }),
        });

        expect(result.html).toContain('href="/player/user_1"');
        expect(result.html).toContain('>Ивар</a>');
        expect(result.playerIds).toEqual(['user_1']);
    });

    it('does not link or show a nickname without a user id', () => {
        const result = renderWikiMarkdown('[[player:ivar_56]]', {
            resolvePlayer: () => 'ivar_56',
        });

        expect(result.html).not.toContain('href="/player/');
        expect(result.html).not.toContain('ivar_56</a>');
        expect(result.html).toContain('<span class="wiki-link--player">');
    });

    it('renders text without a link while the player is unknown', () => {
        const result = renderWikiMarkdown('[[player:user_1]]', { resolvePlayer: () => null });

        expect(result.html).toContain('<span class="wiki-link--player">');
        expect(result.html).not.toContain('href="/player/');
    });
});
