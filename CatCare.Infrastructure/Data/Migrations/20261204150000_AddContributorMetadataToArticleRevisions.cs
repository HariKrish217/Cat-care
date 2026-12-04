using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CatCare.Infrastructure.Data.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20261204150000_AddContributorMetadataToArticleRevisions")]
public partial class AddContributorMetadataToArticleRevisions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "ContributorName", table: "ArticleRevisions", type: "nvarchar(160)", maxLength: 160, nullable: true);
        migrationBuilder.AddColumn<string>(
            name: "ContributorBackground", table: "ArticleRevisions", type: "nvarchar(300)", maxLength: 300, nullable: true);
        migrationBuilder.AddColumn<string>(
            name: "ContributorEmail", table: "ArticleRevisions", type: "nvarchar(320)", maxLength: 320, nullable: true);
        migrationBuilder.AddColumn<string>(
            name: "ContributorBio", table: "ArticleRevisions", type: "nvarchar(1000)", maxLength: 1000, nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "ContributorName", table: "ArticleRevisions");
        migrationBuilder.DropColumn(name: "ContributorBackground", table: "ArticleRevisions");
        migrationBuilder.DropColumn(name: "ContributorEmail", table: "ArticleRevisions");
        migrationBuilder.DropColumn(name: "ContributorBio", table: "ArticleRevisions");
    }
}
