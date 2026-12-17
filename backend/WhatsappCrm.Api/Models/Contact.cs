namespace WhatsappCrm.Api.Models;

/// <summary>
/// Pessoa que conversou pelo WhatsApp. O telefone (só dígitos) identifica o contato:
/// é o que o WhatsApp de verdade nos daria como chave.
/// </summary>
public class Contact
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public ContactStatus Status { get; set; } = ContactStatus.New;
    public DateTime CreatedAt { get; set; }

    // Guardado no contato (e não calculado a cada consulta) para ordenar a lista
    // do CRM por conversa mais recente com um índice simples.
    public DateTime LastMessageAt { get; set; }

    public List<Message> Messages { get; set; } = new();
}
