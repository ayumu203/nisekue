using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using server.infrastructure;

#nullable disable

namespace server.infrastructure.migrations
{
    /// <summary>
    /// ステージ「天界の楽団」と解放アイテム「天界への招待状」（item_id 3075）の削除に伴うデータの後始末。
    /// スキーマは変えない。補填はせず、所持アイテムの削除と解放フラグ（Map1 = 0x1）のクリアのみ行う。
    /// この操作は不可逆である。
    /// </summary>
    [DbContext(typeof(AppDbContext))]
    [Migration("20261209000000_RemoveTenkaiGakudan")]
    public partial class RemoveTenkaiGakudan : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 所持中の招待状。マスタから消えると一覧に出ないまま枠だけ使うため削除する。
            migrationBuilder.Sql("DELETE FROM internal.player_item_stacks WHERE item_id = 3075;");

            // マーケットに出品中の招待状。
            migrationBuilder.Sql("DELETE FROM internal.market_listings WHERE item_id = 3075;");

            // 解放済みのプレイヤーの「天界の楽団」解放フラグ（ビット 0x1）を落とす。
            migrationBuilder.Sql("UPDATE internal.players SET map_unlock_flags = map_unlock_flags & ~1 WHERE (map_unlock_flags & 1) <> 0;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // 削除したデータは戻せない。
        }
    }
}
