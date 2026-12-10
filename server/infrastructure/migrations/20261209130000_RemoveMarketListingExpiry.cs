using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace server.infrastructure.migrations
{
    /// <inheritdoc />
    public partial class RemoveMarketListingExpiry : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 出品の期限を廃止する。期限切れで一覧から消えていた出品は復活させる。
            // ただし装備の出品のうち、期限切れのあとに装備が出品者の持ち物（未装備）でなくなったもの、
            // または同じ装備がより新しい出品に出ているものは、復活させると矛盾するため行を削除する（装備はそのまま）。
            migrationBuilder.Sql(@"
DELETE FROM internal.market_listings l
WHERE l.remaining_quantity > 0
  AND l.expires_at <= now()
  AND l.player_equipment_id IS NOT NULL
  AND (
    NOT EXISTS (
      SELECT 1 FROM internal.player_equipments e
      WHERE e.id = l.player_equipment_id
        AND e.player_id = l.seller_id
        AND e.equipment_status = 1
    )
    OR EXISTS (
      SELECT 1 FROM internal.market_listings l2
      WHERE l2.player_equipment_id = l.player_equipment_id
        AND l2.id <> l.id
        AND l2.remaining_quantity > 0
        AND l2.listed_at > l.listed_at
    )
  );");

            migrationBuilder.DropIndex(
                name: "IX_market_listings_expires_at",
                schema: "internal",
                table: "market_listings");

            migrationBuilder.DropColumn(
                name: "expires_at",
                schema: "internal",
                table: "market_listings");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Up で削除した出品は戻らない。期限は出品日時 + 15 日で埋め直す。
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "expires_at",
                schema: "internal",
                table: "market_listings",
                type: "timestamp with time zone",
                nullable: false,
                defaultValueSql: "now()");

            migrationBuilder.Sql("UPDATE internal.market_listings SET expires_at = listed_at + interval '15 days';");

            migrationBuilder.CreateIndex(
                name: "IX_market_listings_expires_at",
                schema: "internal",
                table: "market_listings",
                column: "expires_at");
        }
    }
}
