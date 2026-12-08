namespace server.application.player;

/// <summary>
/// PlayerPresenceHub への接続をもとに、プレイ中のプレイヤーをメモリ上で数える。
/// 今つながっているプレイヤーに加えて、直近 <see cref="RecentWindow"/> 以内につながっていたプレイヤーも数える。
/// サーバーが1台構成である前提（複数台にする場合は Redis などで共有する必要がある）。
/// 再起動すると記録が消えるが、クライアントが自動で再接続する。
/// </summary>
public sealed class PlayerPresenceTracker
{
    /// <summary>切断してからもプレイ中として数え続ける時間。</summary>
    public static readonly TimeSpan RecentWindow = TimeSpan.FromMinutes(5);

    private readonly TimeProvider _timeProvider;
    private readonly object _lock = new();
    private readonly Dictionary<string, Guid> _playerIdsByConnectionId = new();
    private readonly Dictionary<Guid, DateTimeOffset> _lastSeenAtByPlayerId = new();

    public PlayerPresenceTracker(TimeProvider timeProvider)
    {
        _timeProvider = timeProvider;
    }

    public void Connect(string connectionId, Guid playerId)
    {
        lock (_lock)
        {
            _playerIdsByConnectionId[connectionId] = playerId;
            _lastSeenAtByPlayerId[playerId] = _timeProvider.GetUtcNow();
        }
    }

    public void Disconnect(string connectionId)
    {
        lock (_lock)
        {
            if (_playerIdsByConnectionId.Remove(connectionId, out var playerId))
            {
                _lastSeenAtByPlayerId[playerId] = _timeProvider.GetUtcNow();
            }
        }
    }

    /// <summary>
    /// 今つながっている、または直近 <see cref="RecentWindow"/> 以内につながっていたプレイヤー数。
    /// 同じプレイヤーが複数タブで接続していても1人と数える。古くなった記録はこのとき削除する。
    /// </summary>
    public int CountActivePlayers()
    {
        lock (_lock)
        {
            var now = _timeProvider.GetUtcNow();
            foreach (var playerId in _playerIdsByConnectionId.Values)
            {
                _lastSeenAtByPlayerId[playerId] = now;
            }

            var threshold = now - RecentWindow;
            var stalePlayerIds = _lastSeenAtByPlayerId
                .Where(pair => pair.Value < threshold)
                .Select(pair => pair.Key)
                .ToList();
            foreach (var playerId in stalePlayerIds)
            {
                _lastSeenAtByPlayerId.Remove(playerId);
            }

            return _lastSeenAtByPlayerId.Count;
        }
    }
}
