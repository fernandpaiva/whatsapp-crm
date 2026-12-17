using Microsoft.EntityFrameworkCore;
using WhatsappCrm.Api.Models;

namespace WhatsappCrm.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Contact> Contacts => Set<Contact>();
    public DbSet<Message> Messages => Set<Message>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Contact>(e =>
        {
            e.Property(c => c.Name).HasMaxLength(120).IsRequired();
            e.Property(c => c.Phone).HasMaxLength(20).IsRequired();
            e.HasIndex(c => c.Phone).IsUnique();          // um contato por telefone
            e.HasIndex(c => c.LastMessageAt);             // lista do CRM ordenada
            e.Property(c => c.Status).HasConversion<string>().HasMaxLength(20); // legível no banco
        });

        modelBuilder.Entity<Message>(e =>
        {
            e.Property(m => m.Text).HasMaxLength(4096).IsRequired(); // limite de texto do WhatsApp
            e.Property(m => m.Direction).HasConversion<string>().HasMaxLength(10);
            e.HasOne(m => m.Contact)
                .WithMany(c => c.Messages)
                .HasForeignKey(m => m.ContactId)
                .OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(m => new { m.ContactId, m.CreatedAt }); // histórico de um contato
        });
    }
}
