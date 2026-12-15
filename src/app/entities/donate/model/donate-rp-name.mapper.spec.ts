import { mapDtoToPendingPurchase } from './pending-purchase.mapper';
import { mapDtoToPurchase } from './donate.mapper';

describe('donate RP name mapping', () => {
    it('shows the RP name and keeps the nickname for admin purchases', () => {
        const purchase = mapDtoToPurchase({
            id: 'purchase-1',
            player_id: 'user-1',
            player_name: 'ivar_56',
            user_rp_name: 'Ивар',
        });

        expect(purchase.playerName).toBe('Ивар');
        expect(purchase.playerNickname).toBe('ivar_56');
    });

    it('falls back to the nickname when the RP name is empty', () => {
        const purchase = mapDtoToPurchase({
            id: 'purchase-2',
            player_id: 'user-2',
            player_name: 'skadi',
            user_rp_name: '   ',
        });

        expect(purchase.playerName).toBe('skadi');
        expect(purchase.playerNickname).toBe('skadi');
    });

    it('maps the RP name for a pending purchase', () => {
        const purchase = mapDtoToPendingPurchase({
            id: 'purchase-3',
            player_id: 'user-3',
            player_name: 'yarl',
            user_rp_name: 'Ярл',
        });

        expect(purchase.playerName).toBe('Ярл');
        expect(purchase.playerNickname).toBe('yarl');
    });
});
