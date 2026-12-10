namespace server.domain.player;

public interface IMarketListingRepository
{
    Task<MarketListing?> GetAsync(MarketListingId id);
    Task<IReadOnlyList<MarketListing>> GetActiveAsync(PlayerId? excludeSellerId = null);
    Task<IReadOnlyList<MarketListing>> GetBySellerAsync(PlayerId sellerId);
    Task SaveAsync(MarketListing listing);
}
