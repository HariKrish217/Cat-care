using CatCare.Core.Entities;
using CatCare.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Reflection.Emit;

namespace CatCare.Infrastructure.Data;

public class ApplicationDbContext
    : IdentityDbContext<ApplicationUser>
{
    public ApplicationDbContext(
        DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<Article> Articles => Set<Article>();

    public DbSet<ArticleCategory> ArticleCategories
        => Set<ArticleCategory>();

    public DbSet<ArticleRevision> ArticleRevisions
        => Set<ArticleRevision>();

    public DbSet<ArticleReview> ArticleReviews
        => Set<ArticleReview>();

    public DbSet<ArticleReference> ArticleReferences
        => Set<ArticleReference>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Article configuration
        modelBuilder.Entity<Article>(entity =>
        {
            entity.HasKey(a => a.ArticleId);

            entity.HasIndex(a => a.Slug)
                .IsUnique();

            entity.Property(a => a.Slug)
                .HasMaxLength(200)
                .IsRequired();

            entity.Property(a => a.ContributorName).HasMaxLength(160);
            entity.Property(a => a.ContributorBackground).HasMaxLength(300);
            entity.Property(a => a.ContributorEmail).HasMaxLength(320);
            entity.Property(a => a.ContributorBio).HasMaxLength(1000);

            entity.Property(a => a.Status)
                .HasConversion<string>();

            entity.HasOne(a => a.Category)
                .WithMany(c => c.Articles)
                .HasForeignKey(a => a.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne<ApplicationUser>()
                .WithMany(u => u.Articles)
                .HasForeignKey(a => a.AuthorId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne<ArticleRevision>()
                .WithMany()
                .HasForeignKey(a => a.PublishedRevisionId)
                .OnDelete(DeleteBehavior.NoAction);
        });

        // ArticleCategory configuration
        modelBuilder.Entity<ArticleCategory>(entity =>
        {
            entity.HasKey(c => c.CategoryId);

            entity.HasIndex(c => c.Slug)
                .IsUnique();

            entity.Property(c => c.Name)
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(c => c.Slug)
                .HasMaxLength(120)
                .IsRequired();
        });

        // ArticleRevision configuration
        modelBuilder.Entity<ArticleRevision>(entity =>
        {
            entity.HasKey(r => r.RevisionId);

            entity.HasIndex(r => new
            {
                r.ArticleId,
                r.RevisionNumber
            }).IsUnique();

            entity.Property(r => r.Title)
                .HasMaxLength(200)
                .IsRequired();

            entity.Property(r => r.FeaturedImageAlt).HasMaxLength(300);
            entity.Property(r => r.FeaturedImageCaption).HasMaxLength(300);
            entity.Property(r => r.FeaturedImageCredit).HasMaxLength(300);

            entity.Property(r => r.ContributorName).HasMaxLength(160);
            entity.Property(r => r.ContributorBackground).HasMaxLength(300);
            entity.Property(r => r.ContributorEmail).HasMaxLength(320);
            entity.Property(r => r.ContributorBio).HasMaxLength(1000);

            entity.Property(r => r.Summary)
                .HasMaxLength(500)
                .IsRequired();

            var contentJson = entity.Property(r => r.ContentJson).IsRequired(false);
            if (Database.IsSqlServer())
                contentJson.HasColumnType("nvarchar(max)");

            entity.Property(r => r.Status)
                .HasConversion<string>();

            entity.HasOne(r => r.Article)
                .WithMany(a => a.Revisions)
                .HasForeignKey(r => r.ArticleId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // ArticleReview configuration
        modelBuilder.Entity<ArticleReview>(entity =>
        {
            entity.HasKey(r => r.ReviewId);

            entity.Property(r => r.Decision)
                .HasConversion<string>();

            entity.HasOne(r => r.Revision)
                .WithMany(r => r.Reviews)
                .HasForeignKey(r => r.RevisionId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<ApplicationUser>()
                .WithMany(u => u.Reviews)
                .HasForeignKey(r => r.ReviewerId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ArticleReference configuration
        modelBuilder.Entity<ArticleReference>(entity =>
        {
            entity.HasKey(r => r.ReferenceId);

            entity.Property(r => r.Title)
                .HasMaxLength(200)
                .IsRequired();

            entity.Property(r => r.SourceName)
                .HasMaxLength(150);

            entity.Property(r => r.SourceUrl)
                .HasMaxLength(2048)
                .IsRequired();

            entity.HasOne(r => r.Revision)
                .WithMany(v => v.References)
                .HasForeignKey(r => r.RevisionId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
