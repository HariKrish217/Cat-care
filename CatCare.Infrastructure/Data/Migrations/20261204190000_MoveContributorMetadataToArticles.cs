using CatCare.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CatCare.Infrastructure.Data.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20261204190000_MoveContributorMetadataToArticles")]
public partial class MoveContributorMetadataToArticles : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "ContributorName", table: "Articles", type: "nvarchar(160)", maxLength: 160, nullable: true);
        migrationBuilder.AddColumn<string>(name: "ContributorBackground", table: "Articles", type: "nvarchar(300)", maxLength: 300, nullable: true);
        migrationBuilder.AddColumn<string>(name: "ContributorEmail", table: "Articles", type: "nvarchar(320)", maxLength: 320, nullable: true);
        migrationBuilder.AddColumn<string>(name: "ContributorBio", table: "Articles", type: "nvarchar(1000)", maxLength: 1000, nullable: true);

        migrationBuilder.Sql("""
            UPDATE article
            SET ContributorName = (
                    SELECT TOP (1) revision.ContributorName
                    FROM ArticleRevisions AS revision
                    WHERE revision.ArticleId = article.ArticleId
                      AND NULLIF(LTRIM(RTRIM(revision.ContributorName)), N'') IS NOT NULL
                    ORDER BY CASE WHEN revision.RevisionId = article.PublishedRevisionId THEN 0 ELSE 1 END,
                             revision.RevisionNumber DESC, revision.RevisionId DESC),
                ContributorBackground = (
                    SELECT TOP (1) revision.ContributorBackground
                    FROM ArticleRevisions AS revision
                    WHERE revision.ArticleId = article.ArticleId
                      AND NULLIF(LTRIM(RTRIM(revision.ContributorBackground)), N'') IS NOT NULL
                    ORDER BY CASE WHEN revision.RevisionId = article.PublishedRevisionId THEN 0 ELSE 1 END,
                             revision.RevisionNumber DESC, revision.RevisionId DESC),
                ContributorEmail = (
                    SELECT TOP (1) revision.ContributorEmail
                    FROM ArticleRevisions AS revision
                    WHERE revision.ArticleId = article.ArticleId
                      AND NULLIF(LTRIM(RTRIM(revision.ContributorEmail)), N'') IS NOT NULL
                    ORDER BY CASE WHEN revision.RevisionId = article.PublishedRevisionId THEN 0 ELSE 1 END,
                             revision.RevisionNumber DESC, revision.RevisionId DESC),
                ContributorBio = (
                    SELECT TOP (1) revision.ContributorBio
                    FROM ArticleRevisions AS revision
                    WHERE revision.ArticleId = article.ArticleId
                      AND NULLIF(LTRIM(RTRIM(revision.ContributorBio)), N'') IS NOT NULL
                    ORDER BY CASE WHEN revision.RevisionId = article.PublishedRevisionId THEN 0 ELSE 1 END,
                             revision.RevisionNumber DESC, revision.RevisionId DESC)
            FROM Articles AS article;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            UPDATE revision
            SET ContributorName = COALESCE(article.ContributorName, revision.ContributorName),
                ContributorBackground = COALESCE(article.ContributorBackground, revision.ContributorBackground),
                ContributorEmail = COALESCE(article.ContributorEmail, revision.ContributorEmail),
                ContributorBio = COALESCE(article.ContributorBio, revision.ContributorBio)
            FROM ArticleRevisions AS revision
            INNER JOIN Articles AS article ON article.ArticleId = revision.ArticleId;
            """);

        migrationBuilder.DropColumn(name: "ContributorName", table: "Articles");
        migrationBuilder.DropColumn(name: "ContributorBackground", table: "Articles");
        migrationBuilder.DropColumn(name: "ContributorEmail", table: "Articles");
        migrationBuilder.DropColumn(name: "ContributorBio", table: "Articles");
    }
}
