using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace server.infrastructure.migrations
{
    /// <summary>
    /// internal スキーマの全テーブルで Row Level Security (RLS) を有効化する。
    /// ポリシーは作成しないため、anon / authenticated ロールからの直接アクセスはデフォルトで拒否される。
    /// バックエンド（EF Core）はテーブルオーナー（BYPASSRLS）で接続するため影響はない。
    /// </summary>
    public partial class EnableRlsOnInternalTables : Migration
    {
        private static readonly string[] TargetTables =
        [
            "__EFMigrationsHistory",
            "announcements",
            "chat_message_alerts",
            "chat_messages",
            "chat_rooms",
            "global_chat_messages",
            "global_chat_rooms",
            "item_delete_logs",
            "market_listings",
            "market_trade_histories",
            "pet_battle_rooms",
            "pet_battle_runs",
            "pet_battle_turn_commands",
            "player_equipments",
            "player_item_stacks",
            "player_master_jobs",
            "player_moves",
            "player_pet_battle_stats",
            "player_pets",
            "player_rebirth_status_histories",
            "quest_floor_traps",
            "quest_reward_summaries",
            "quest_room_allowed_players",
            "quest_room_participants",
            "quest_rooms",
            "quest_run_enemies",
            "quest_run_party_members",
            "quest_run_party_snapshots",
            "quest_runs",
            "quest_turn_commands",
            "ranking_entries",
            "ranking_snapshots",
            "thread_replies",
            "threads",
            "treasure_map_claim_histories",
            "treasure_map_expeditions",
        ];

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 既存環境では players のみ手動有効化済みだが、新規環境でも揃うよう冪等に有効化する。
            migrationBuilder.Sql("""ALTER TABLE "internal"."players" ENABLE ROW LEVEL SECURITY;""");

            foreach (var table in TargetTables)
            {
                migrationBuilder.Sql($"""ALTER TABLE "internal"."{table}" ENABLE ROW LEVEL SECURITY;""");
            }
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // players はこのマイグレーション以前から有効のため維持する。
            foreach (var table in TargetTables)
            {
                migrationBuilder.Sql($"""ALTER TABLE "internal"."{table}" DISABLE ROW LEVEL SECURITY;""");
            }
        }
    }
}
