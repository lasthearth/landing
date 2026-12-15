import { adminPlayerName } from './admin-player-name.function';

describe('adminPlayerName', () => {
    it('shows the RP name and the nickname together', () => {
        expect(adminPlayerName('Ивар', 'ivar_56')).toBe('Ивар · ivar_56');
    });

    it('falls back to the nickname without an RP name', () => {
        expect(adminPlayerName('', 'ivar_56')).toBe('ivar_56');
        expect(adminPlayerName('   ', 'ivar_56')).toBe('ivar_56');
    });

    it('does not repeat an equal RP name and nickname', () => {
        expect(adminPlayerName('Ивар', 'Ивар')).toBe('Ивар');
    });
});
