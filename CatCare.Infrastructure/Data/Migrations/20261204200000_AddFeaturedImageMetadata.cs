using CatCare.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CatCare.Infrastructure.Data.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20261204200000_AddFeaturedImageMetadata")]
public partial class AddFeaturedImageMetadata : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "FeaturedImageAlt", table: "ArticleRevisions", type: "nvarchar(300)", maxLength: 300, nullable: true);
        migrationBuilder.AddColumn<string>(name: "FeaturedImageCaption", table: "ArticleRevisions", type: "nvarchar(300)", maxLength: 300, nullable: true);
        migrationBuilder.AddColumn<string>(name: "FeaturedImageCredit", table: "ArticleRevisions", type: "nvarchar(300)", maxLength: 300, nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "FeaturedImageAlt", table: "ArticleRevisions");
        migrationBuilder.DropColumn(name: "FeaturedImageCaption", table: "ArticleRevisions");
        migrationBuilder.DropColumn(name: "FeaturedImageCredit", table: "ArticleRevisions");
    }
}
