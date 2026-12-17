using WhatsappCrm.Api.Models;

namespace WhatsappCrm.Api.Data;

/// <summary>
/// Conversas de exemplo para quem abre o projeto pela primeira vez não encontrar o CRM vazio.
/// Só roda com Seed:Demo=true (ligado no docker compose) e só se o banco não tiver contatos,
/// então nunca mexe em dados reais.
/// </summary>
public static class DemoSeeder
{
    public static void Seed(AppDbContext db)
    {
        if (db.Contacts.Any()) return;

        var now = DateTime.UtcNow;

        db.Contacts.AddRange(
            Contact("Ana Paula Ribeiro", "19991234567", ContactStatus.New,
                (MessageDirection.Inbound, now.AddMinutes(-12), "Oi, boa tarde! Vocês fazem entrega em Campinas?")),

            Contact("Ricardo Almeida", "11987654321", ContactStatus.InProgress,
                (MessageDirection.Inbound, now.AddHours(-2), "Olá, gostaria de saber o valor do plano anual."),
                (MessageDirection.Outbound, now.AddHours(-2).AddMinutes(4), "Oi, Ricardo! O plano anual sai por R$ 1.188, com 2 meses de desconto. Quer que eu envie a proposta?"),
                (MessageDirection.Inbound, now.AddHours(-1).AddMinutes(-50), "Quero sim, pode mandar no meu e-mail?")),

            Contact("Juliana Costa", "21998877665", ContactStatus.Closed,
                (MessageDirection.Inbound, now.AddDays(-1), "Meu pedido chegou com a caixa amassada."),
                (MessageDirection.Outbound, now.AddDays(-1).AddMinutes(6), "Sinto muito, Juliana! Já abri a troca, o código de postagem chega em até 24h."),
                (MessageDirection.Inbound, now.AddDays(-1).AddHours(3), "Recebi o código, obrigada pela agilidade!"),
                (MessageDirection.Outbound, now.AddDays(-1).AddHours(3).AddMinutes(2), "Por nada! Qualquer coisa, é só chamar.")));

        db.SaveChanges();
    }

    private static Contact Contact(string name, string phone, ContactStatus status,
        params (MessageDirection Direction, DateTime At, string Text)[] messages)
    {
        var contact = new Contact
        {
            Name = name,
            Phone = phone,
            Status = status,
            CreatedAt = messages[0].At,
            LastMessageAt = messages[^1].At,
        };
        foreach (var (direction, at, text) in messages)
            contact.Messages.Add(new Message { Direction = direction, CreatedAt = at, Text = text });
        return contact;
    }
}
